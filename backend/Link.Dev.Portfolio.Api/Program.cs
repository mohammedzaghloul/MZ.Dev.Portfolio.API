
using Link.Dev.Portfolio.BLL.Helpers;
using Link.Dev.Portfolio.BLL.interfaces;
using Link.Dev.Portfolio.BLL.Services;
using Link.Dev.Portfolio.Api.ExMethod;
using Link.Dev.Profolie.Api.ExMethod;
using Link.Dev.Profolie.Api.Middleware;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

var builder = WebApplication.CreateBuilder(args);

if (!builder.Environment.IsProduction())
{
    var secretsFile = Path.Combine(builder.Environment.ContentRootPath, "appsettings.Secrets.json");

    if (File.Exists(secretsFile))
    {
        builder.Configuration.AddJsonFile(secretsFile, optional: true, reloadOnChange: false);
    }
}

//  All Services
builder.Services.AddApplicationServices(builder.Configuration);
builder.Services.AddCorsExtesions(builder.Configuration);
Link.Dev.Portfolio.Api.ExMethod.RateLimiter.AddRateLimiter(builder.Services, builder.Configuration);
builder.Services.AddIdentityServices(builder.Configuration);
builder.Services.AddSwagerServices();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    try
    {
        db.Database.Migrate();

        //  SiteSettings gained AllowRegistration after this database was first
        //  created and the repository ships no EF migrations, so the column is
        //  added idempotently instead of through a migration.
        db.Database.ExecuteSqlRaw(
            "IF COL_LENGTH('SiteSettings','AllowRegistration') IS NULL " +
            "ALTER TABLE SiteSettings ADD AllowRegistration bit NOT NULL " +
            "CONSTRAINT DF_SiteSettings_AllowRegistration DEFAULT 1;");

        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        foreach (var roleName in new[] { "Admin", "User" })
        {
            if (!await roleManager.RoleExistsAsync(roleName))
            {
                await roleManager.CreateAsync(new IdentityRole(roleName));
            }
        }
    }
    catch (Exception ex)
    {
        Console.WriteLine($"Database migration failed: {ex.Message}");
    }
}



#region Middleware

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
app.Run();
#endregion



