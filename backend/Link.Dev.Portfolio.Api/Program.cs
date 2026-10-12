
using Link.Dev.Portfolio.BLL.Helpers;
using Link.Dev.Portfolio.BLL.interfaces;
using Link.Dev.Portfolio.BLL.Services;
using Link.Dev.Portfolio.Api.Seeding;
using Link.Dev.Profolie.Api.ExMethod;
using Link.Dev.Profolie.Api.Middleware;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

var builder = WebApplication.CreateBuilder(args);

// The verification API is an opt-in, isolated instance. Validate its actual
// configured SQL database and listener before any startup migration can run.
var e2eTestMode = string.Equals(
    Environment.GetEnvironmentVariable("E2E_TEST_MODE"), "true", StringComparison.OrdinalIgnoreCase);
if (e2eTestMode)
{
    var expectedDatabase = Environment.GetEnvironmentVariable("E2E_TEST_DB_NAME");
    var expectedPort = Environment.GetEnvironmentVariable("E2E_API_PORT");
    var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
    if (string.IsNullOrWhiteSpace(expectedDatabase) ||
        !expectedDatabase.EndsWith("_cvtest", StringComparison.OrdinalIgnoreCase) ||
        string.IsNullOrWhiteSpace(connectionString))
        throw new InvalidOperationException("E2E mode requires an explicit *_cvtest database and connection string.");

    var sql = new SqlConnectionStringBuilder(connectionString);
    if (!string.Equals(sql.InitialCatalog, expectedDatabase, StringComparison.OrdinalIgnoreCase))
        throw new InvalidOperationException("E2E connection database does not match E2E_TEST_DB_NAME.");

    if (!int.TryParse(expectedPort, out var port) || port is < 1024 or > 65535 ||
        !Uri.TryCreate(Environment.GetEnvironmentVariable("ASPNETCORE_URLS"), UriKind.Absolute, out var e2eUrl) ||
        e2eUrl.Port != port || !IsLoopbackHost(e2eUrl.Host))
        throw new InvalidOperationException("E2E API must bind the configured E2E_API_PORT on loopback only.");
}

//  Secrets live outside appsettings.json.
//
//  Every credential this API needs (JWT signing key, Google OAuth secret, Twilio
//  token, SMTP app password, AI provider keys) used to be committed to the repo,
//  which meant anyone with read access could mint valid admin tokens. The committed
//  files now hold empty placeholders and the real values are loaded from
//  appsettings.Secrets.json (gitignored) or from environment variables.
//
//  This MUST run before any service registration, because registration reads
//  configuration eagerly — AddIdentityServices validates the signing key at that
//  moment and throws if it is missing.
//
//  Production is excluded deliberately: there the values must come from the
//  environment or a secret store, never from a file that ships in the output folder.
if (!builder.Environment.IsProduction())
{
    var secretsFile = Path.Combine(builder.Environment.ContentRootPath, "appsettings.Secrets.json");

    if (File.Exists(secretsFile))
    {
        builder.Configuration.AddJsonFile(secretsFile, optional: true, reloadOnChange: false);
    }
}

//  Demo content seeder (off unless PORTFOLIO_ENABLE_DEMO_DATA=true is explicitly set).
builder.Services.Configure<DemoDataOptions>(builder.Configuration.GetSection(DemoDataOptions.SectionName));
var demoDataOptIn = DemoDataOptions.IsExplicitlyEnabled(
    Environment.GetEnvironmentVariable(DemoDataOptions.EnableEnvironmentVariable));
builder.Services.PostConfigure<DemoDataOptions>(options => options.Enabled = demoDataOptIn);
builder.Services.AddScoped<DemoDataSeeder>();

//  All Services
builder.Services.AddApplicationServices(builder.Configuration);
builder.Services.AddIdentityServices(builder.Configuration);
builder.Services.AddSwagerServices();
builder.Services.AddTransient<ISMSService,SMSService>();
builder.Services.Configure<TwilioSettings>(builder.Configuration.GetSection("Twilio"));
builder.Services.Configure<GoogleSettings>(builder.Configuration.GetSection("Google"));
builder.Services.Configure<FacebookSettings>(builder.Configuration.GetSection("Facebook"));

var app = builder.Build();

if (e2eTestMode)
{
    app.MapGet("/api/e2e/safety", (IConfiguration configuration) =>
    {
        var connection = new SqlConnectionStringBuilder(configuration.GetConnectionString("DefaultConnection"));
        return Results.Json(new
        {
            testMode = true,
            database = connection.InitialCatalog,
            apiPort = int.Parse(Environment.GetEnvironmentVariable("E2E_API_PORT")!),
            demoDataEnabled = DemoDataOptions.IsExplicitlyEnabled(
                Environment.GetEnvironmentVariable(DemoDataOptions.EnableEnvironmentVariable))
        });
    }).AllowAnonymous();

    app.MapPost("/api/e2e/provision-user", async (
        E2eUserInput input,
        UserManager<ApplicationUser> users,
        RoleManager<IdentityRole> roles) =>
    {
        if (input.Email is null ||
            !System.Text.RegularExpressions.Regex.IsMatch(
                input.Email, @"^e2e\+[A-Za-z0-9-]+@example\.test$", System.Text.RegularExpressions.RegexOptions.IgnoreCase) ||
            string.IsNullOrWhiteSpace(input.Password) || input.Password.Length is < 8 or > 128)
            return Results.BadRequest(new { message = "A unique E2E test email and valid password are required." });

        var user = new ApplicationUser
        {
            UserName = "e2e-" + Guid.NewGuid().ToString("N")[..16],
            Email = input.Email.ToLowerInvariant(),
            EmailConfirmed = true,
            IsActive = true
        };
        var created = await users.CreateAsync(user, input.Password);
        if (!created.Succeeded)
            return Results.BadRequest(new { errors = created.Errors.Select(error => error.Description) });

        if (!await roles.RoleExistsAsync("User"))
            await roles.CreateAsync(new IdentityRole("User"));
        var assigned = await users.AddToRoleAsync(user, "User");
        if (!assigned.Succeeded)
            return Results.Problem("Could not provision the isolated test user's role.");

        return Results.Ok(new { userId = user.Id });
    }).AllowAnonymous();
}

// Apply pending EF Core migrations on startup (idempotent). Wrapped so a
// transient database outage at boot degrades to a log line, not a crash.
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    try
    {
        db.Database.Migrate();
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Database migration failed: {ex.Message}");
    }
}

// Populate sample content for every public and CV section when opted in, so the
// site can be reviewed without hand-entering data. Failures are logged, never fatal.
using (var scope = app.Services.CreateScope())
{
    var seeder = scope.ServiceProvider.GetRequiredService<DemoDataSeeder>();
    await seeder.SeedAsync();
}


#region Middleware

//  Trust the reverse proxy's forwarding headers.
//
//  MUST come first. Without this, HttpContext.Connection.RemoteIpAddress is the
//  proxy's address for every request, so all three rate-limit policies collapsed
//  into a single global bucket shared by every visitor — a self-inflicted DoS on
//  the login endpoint. KnownProxies/KnownNetworks are left empty, which restricts
//  the honoured hops to the loopback interface so a direct client cannot spoof
//  X-Forwarded-For to evade the limiter.
//
app.UseForwardedHeaders(new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});

//  Global Exception
app.UseMiddleware<ExceptionMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "Link.Dev Portfolio API v1");
    });
}

app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        //  This handler used to append Access-Control-Allow-Origin: * to EVERY file in
        //  wwwroot, which silently bypassed the restrictive Cors:Origins allow-list for
        //  exactly the content most likely to hold personal data — every uploaded image
        //  and every user's résumé. Cross-origin reads now go through the CORS policy
        //  like every other response.
        ctx.Context.Response.Headers.Append("X-Content-Type-Options", "nosniff");

        if ((ctx.Context.Request.Path.StartsWithSegments("/resumes") ||
             ctx.Context.Request.Path.StartsWithSegments("/uploads")) &&
            ctx.Context.Request.Query.ContainsKey("download"))
        {
            ctx.Context.Response.Headers.Append("Content-Disposition", "attachment");
        }
    }
});

app.UseCors("AllowConfigured");

app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
//app.MapFallbackToFile("index.html");

app.Run();
#endregion

static bool IsLoopbackHost(string host) =>
    string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase) ||
    System.Net.IPAddress.TryParse(host, out var address) && System.Net.IPAddress.IsLoopback(address);

sealed record E2eUserInput(string Email, string Password);




//using (var scope = app.Services.CreateScope())
//{
//    //try
//    //{
//    //    var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
//    //    await dbContext.Database.MigrateAsync();

//    //    var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
//    //    foreach (var role in new[] { "Admin", "User" })
//    //    {
//    //        if (!await roleManager.RoleExistsAsync(role))
//    //            await roleManager.CreateAsync(new IdentityRole(role));
//    //    }
//    //}
//    //catch (Exception ex)
//    //{
//    //    Console.WriteLine($"Error during database initialization: {ex.Message}");
//    //}
//}
