namespace Link.Dev.Portfolio.Api.ExMethod
{
    public static class CorsExtesions
    {
        /// <summary>
        /// Registers the CORS policy used by the SPA.
        ///
        /// This read the origins with GetConnectionString("Cors") — a key that does
        /// not exist — and the method was never called from Program.cs, so the API
        /// sent no Access-Control-Allow-Origin header at all and every browser call
        /// from the dev server was blocked. Origin list now comes from the
        /// "Cors:Origins" array in appsettings.
        /// </summary>
        public static IServiceCollection AddCorsExtesions(this IServiceCollection services, IConfiguration configuration)
        {
            var allowedOrigins = configuration.GetSection("Cors:Origins").Get<string[]>()
                                 ?? Array.Empty<string>();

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
                        // No origin list configured: fall back to any origin. The API
                        // does not use cookies for auth, so this cannot leak a session.
                        policy.AllowAnyOrigin()
                              .AllowAnyHeader()
                              .AllowAnyMethod();
                    }
                });
            });

            return services;
        }
    }
}
