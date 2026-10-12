#region Using
using Link.Dev.Profolie.BLL.AutoMapper;
using Link.Dev.Profolie.BLL.Helpers;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.BLL.interfaces.Upload;
using Link.Dev.Profolie.BLL.Services;
using Link.Dev.Profolie.BLL.Services.Upload;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.Repository;
using Link.Dev.Profolie.DAL.UnitOfWorks;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
//using Microsoft.OpenApi;
using System.Text; 
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;
#endregion

namespace Link.Dev.Profolie.Api.ExMethod
{
    public static class CollectionServices
    {
        public static IServiceCollection AddApplicationServices(this IServiceCollection services, IConfiguration configuration)
        {
            // Register HttpContextAccessor for dynamic URL resolution in AutoMapper
            services.AddHttpContextAccessor();

            //  In-Memory Cache (used for OTP storage)
            services.AddMemoryCache();

            //  Database 
           services.AddDbContext<ApplicationDbContext>(db =>
           {
                db.UseSqlServer(configuration.GetConnectionString("DefaultConnection"));
           });



            //  CORS — cross-origin API access is restricted to the origins listed
            //  in config (Cors:Origins). The deployed wwwroot frontend is
            //  same-origin and needs no CORS at all. If no origins are configured
            //  the policy falls back to open access instead of locking the
            //  Vercel deployment out.
            var allowedOrigins = configuration.GetSection("Cors:Origins").Get<string[]>() ?? [];
          services.AddCors(options =>
            {
                options.AddPolicy("AllowConfigured", policy =>
                {
                    if (allowedOrigins.Length > 0)
                    {
                        policy.WithOrigins(allowedOrigins)
                              .AllowAnyHeader()
                              .AllowAnyMethod();
                    }
                    else
                    {
                        policy.AllowAnyOrigin()
                              .AllowAnyHeader()
                              .AllowAnyMethod();
                    }
                });
            });
            //   AutoMapper   
            services.AddAutoMapper(a => a.AddProfile(new MappingAutoMapper()));
            services.AddTransient<ImageUrlResolver>();

            //   Repositories & Unit of Work     
            services.AddScoped<IUnitOfWork, UnitOfWork>();
            services.AddScoped(typeof(IGenericRepository<>), typeof(GenericRepository<>));

            //   Business Services          
            services.AddScoped<IAccountServices, AccountServicse>();
            services.AddScoped<IEmailSender, EmailSenderService>();
            services.AddScoped<ISiteSettingService, SiteSettingService>();
            services.AddScoped<ITokenService, TokenService>();
            services.AddScoped<IProjectServices, ProjectServices>();
            services.AddScoped<IContactService, ContactService>();
            services.AddScoped<ISkillService, SkillService>();
            services.AddScoped<IProjectSkillService, ProjectSkillService>();
            services.AddScoped<IUserProfileService, UserProfileService>();
            services.AddScoped<IExperienceService, ExperienceService>();
            services.AddScoped<ICvService, CvService>();

            //   PDF Export (server-side, one A4 page from the same template)
            // Registered as a singleton because it owns a long-lived headless
            // browser; a scoped one would relaunch Chrome per request.
            services.AddSingleton<IPdfService, PdfService>();

            //   PDF export configuration. Contains no secrets: an origin, an
            // optional Chrome path and two timeouts.
            services.Configure<PdfSettings>(configuration.GetSection("Pdf"));

            //   Visitor Messages (public contact form)
            services.AddScoped<IVisitorMessageService, VisitorMessageService>();

            //   Attachment (File Upload)       
            services.AddScoped<IAttachmentService, AttachmentService>();

            //   AI CV Parser Service
            services.AddHttpClient();
            services.AddScoped<ICvParserService, CvParserService>();

            //   Rate Limiting
            // The partition key is the client IP. Behind Vercel/Azure without
            // UseForwardedHeaders every request arrives carrying the *proxy's*
            // address, so every visitor on the internet shared one bucket — a
            // self-inflicted DoS on the login page. Program.cs now enables forwarded
            // headers, so this resolves to the real caller. The old "?? Host"
            // fallback is removed: the Host header is attacker-controlled, so it made
            // the limit trivially bypassable by varying it.
            static string ClientKey(HttpContext context) =>
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

            // The permit ceilings are read from configuration so the isolated
            // browser harness can widen them. Every request it makes arrives
            // from 127.0.0.1, so one synthetic visitor would drain a bucket
            // that in production is spread over many distinct callers — the
            // suite walks every test through a real form login, which the
            // shipped auth ceiling of 5 a minute cannot cover. The fallbacks
            // below are the values this app has always used, so nothing
            // changes unless a key is explicitly supplied.
            static int Permit(IConfiguration configuration, string key, int fallback) =>
                int.TryParse(configuration[key], out var configured) && configured > 0
                    ? configured
                    : fallback;

            var authPermits = Permit(configuration, "RateLimit:AuthPermitLimit", 5);
            var uploadPermits = Permit(configuration, "RateLimit:UploadPermitLimit", 3);
            var writePermits = Permit(configuration, "RateLimit:WritePermitLimit", 10);

            services.AddRateLimiter(options =>
            {
                // Auth Policy: IP-based partition
                options.AddPolicy("AuthPolicy", context =>
                    RateLimitPartition.GetFixedWindowLimiter(
                        partitionKey: ClientKey(context),
                        factory: partition => new FixedWindowRateLimiterOptions
                        {
                            PermitLimit = authPermits,
                            Window = TimeSpan.FromMinutes(1),
                            QueueLimit = 0,
                            QueueProcessingOrder = QueueProcessingOrder.OldestFirst
                        }));

                // Upload Policy: IP-based partition
                options.AddPolicy("UploadPolicy", context =>
                    RateLimitPartition.GetFixedWindowLimiter(
                        partitionKey: ClientKey(context),
                        factory: partition => new FixedWindowRateLimiterOptions
                        {
                            PermitLimit = uploadPermits,
                            Window = TimeSpan.FromMinutes(1),
                            QueueLimit = 0,
                            QueueProcessingOrder = QueueProcessingOrder.OldestFirst
                        }));

                // Write/Modification Policy (Contacts, Skills, etc.): IP-based partition
                options.AddPolicy("WritePolicy", context =>
                    RateLimitPartition.GetFixedWindowLimiter(
                        partitionKey: ClientKey(context),
                        factory: partition => new FixedWindowRateLimiterOptions
                        {
                            PermitLimit = writePermits,
                            Window = TimeSpan.FromMinutes(1),
                            QueueLimit = 0,
                            QueueProcessingOrder = QueueProcessingOrder.OldestFirst
                        }));

                // Customize response on Rate Limit Exceeded (429 Too Many Requests)
                options.OnRejected = async (context, token) =>
                {
                    context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                    context.HttpContext.Response.ContentType = "application/json";
                    await context.HttpContext.Response.WriteAsJsonAsync(new
                    {
                        message = "Too many requests. Please try again later.",
                        statusCode = 429
                    }, token);
                };
            });

         

          
            //   Controllers   
            services.AddControllers()
                .AddJsonOptions(options =>
                {
                    options.JsonSerializerOptions.ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles;
                    options.JsonSerializerOptions.WriteIndented     = true;
                });

            return services;
        }
    }
}
