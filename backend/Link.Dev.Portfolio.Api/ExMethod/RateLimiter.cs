using System.Threading.RateLimiting;

namespace Link.Dev.Portfolio.Api.ExMethod
{
    public static class RateLimiter
    {
        public static IServiceCollection  AddRateLimiter(IServiceCollection services,IConfiguration configuration)
        {
            static string ClientKey(HttpContext context) => context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

            static int Permit(IConfiguration configuration, string key, int fallback) => int.TryParse(configuration[key],
                out var configured) && configured > 0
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



            return services;
        }
    }
}
