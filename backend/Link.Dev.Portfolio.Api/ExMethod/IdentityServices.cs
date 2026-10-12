using Link.Dev.Profolie.BLL.Helper;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using System.Text;

namespace Link.Dev.Profolie.Api.ExMethod
{
    public static class IdentityServices
    {
        public static IServiceCollection AddIdentityServices(this IServiceCollection services
            ,IConfiguration configuration)
        {

            //    Identity
            services.AddIdentity<ApplicationUser, IdentityRole>(options =>
            {
                options.Password.RequireDigit = true;
                options.Password.RequiredLength = 8;
                options.Password.RequireNonAlphanumeric = true;
                options.Password.RequireUppercase = true;
                // Enforce unique emails to prevent duplicate-account login errors
                options.User.RequireUniqueEmail = true;

                // Account lockout. This was never configured, so Identity's default
                // MaxFailedAccessAttempts = 5 was never reached and the login call
                // passed lockoutOnFailure: false anyway — password guessing was
                // bounded only by the per-IP rate limit, which is shared by every
                // user behind the same reverse proxy.
                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddEntityFrameworkStores<ApplicationDbContext>()
            .AddDefaultTokenProviders();

            //   JWT Authentication
            // One bound options object feeds both the issuer and the validator.
            var jwtSection = configuration.GetSection(JwtOptions.SectionName);
            var jwt = jwtSection.Get<JwtOptions>() ?? new JwtOptions();

            // Fail fast when no signing key is configured — silently falling back
            // to a hardcoded secret would let anyone who reads the source mint
            // valid tokens.
            //
            // The floor is 64 characters, not 32. TokenService signs with
            // SecurityAlgorithms.HmacSha512, which requires a key of at least
            // 512 bits — 64 bytes of UTF-8. Checking 32 let a key half the
            // required size pass startup and then throw IDX10720 on the first
            // sign, from inside the JWT stack, on an authenticated request: so
            // every login failed with an opaque "We could not sign you in right
            // now" and the cause was nowhere near the message. Validate against
            // what the algorithm actually needs.
            if (string.IsNullOrWhiteSpace(jwt.Secret) || jwt.Secret.Length < 64)
                throw new InvalidOperationException(
                    "Jwt:Secret is missing or shorter than 64 characters, which HMAC-SHA512 requires " +
                    "(512 bits). Configure it with 'dotnet user-secrets' or the Jwt__Secret " +
                    "environment variable.");

            services.Configure<JwtOptions>(jwtSection);

            services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = jwt.ValidIssuer,
                    ValidAudience = jwt.ValidAudience,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Secret)),
                    ClockSkew = TimeSpan.Zero
                };

                // Signature and lifetime checks alone cannot tell that the account
                // behind the token still exists. A hidden portfolio remains a valid
                // account and must not invalidate its owner's session.
                options.Events = new JwtBearerEvents
                {
                    OnTokenValidated = async context =>
                    {
                        var userId = context.Principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
                        if (string.IsNullOrEmpty(userId))
                        {
                            context.Fail("Token is missing a subject identifier.");
                            return;
                        }

                        var userManager = context.HttpContext.RequestServices
                            .GetRequiredService<UserManager<ApplicationUser>>();

                        var user = await userManager.FindByIdAsync(userId);
                        if (user is null)
                        {
                            context.Fail("This account no longer exists.");
                        }
                    }
                };
            });

            services.AddAuthorization();
            return services;

        }
    }
}
