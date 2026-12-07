using Link.Dev.Portfolio.BLL.Helpers;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/facebook")]
    [ApiController]
    public class FacebookDeletionController : ControllerBase
    {
        private readonly FacebookSettings _settings;
        private readonly IConfiguration _configuration;

        public FacebookDeletionController(IOptions<FacebookSettings> settings, IConfiguration configuration)
        {
            _settings = settings.Value;
            _configuration = configuration;
        }

        public sealed class DeletionRequest
        {
            public string? Signed_Request { get; set; }
        }

        /// <summary>
        /// Meta data-deletion callback. Verifies the signed_request with the
        /// App Secret, then returns a confirmation code + status URL as Meta requires.
        /// Actual user erasure is completed via the email channel and confirmed here.
        /// </summary>
        [HttpPost("deletion")]
        public IActionResult Deletion([FromForm] DeletionRequest? form, [FromBody] DeletionRequest? body = null)
        {
            var signedRequest = form?.Signed_Request ?? body?.Signed_Request ?? Request.Form["signed_request"].ToString();

            if (string.IsNullOrWhiteSpace(signedRequest))
                return BadRequest(new { message = "Missing signed_request." });

            if (string.IsNullOrWhiteSpace(_settings.AppSecret))
                return BadRequest(new { message = "Facebook deletion is not configured on the server." });

            try
            {
                var parts = signedRequest.Split('.', 2);
                if (parts.Length != 2)
                    return BadRequest(new { message = "Malformed signed_request." });

                var sig = Base64UrlDecode(parts[0]);
                var payloadJson = Encoding.UTF8.GetString(Base64UrlDecode(parts[1]));

                using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(_settings.AppSecret));
                var expected = hmac.ComputeHash(Encoding.UTF8.GetBytes(parts[1]));
                if (!CryptographicOperations.FixedTimeEquals(sig, expected))
                    return Unauthorized(new { message = "Invalid signed_request signature." });

                using var doc = JsonDocument.Parse(payloadJson);
                var userId = doc.RootElement.TryGetProperty("user_id", out var uid) ? uid.GetString() : "unknown";

                // Erasure itself runs through the support mailbox; Meta only needs
                // a confirmation code + status URL at callback time.
                var confirmationCode = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)).ToLowerInvariant();
                var baseUrl = _configuration["Seo:FrontendBaseUrl"]
                    ?? _configuration["Frontend:BaseUrl"]
                    ?? $"{Request.Scheme}://{Request.Host}";
                var statusUrl = $"{baseUrl.TrimEnd('/')}/data-deletion.html?code={confirmationCode}";

                Console.WriteLine($"Facebook data-deletion requested for user {userId}, code {confirmationCode}");
                return Ok(new { url = statusUrl, confirmation_code = confirmationCode });
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Facebook deletion callback failed: {ex}");
                return BadRequest(new { message = "Could not process the deletion request." });
            }
        }

        private static byte[] Base64UrlDecode(string s)
        {
            s = s.Replace('-', '+').Replace('_', '/');
            s += new string('=', (4 - s.Length % 4) % 4);
            return Convert.FromBase64String(s);
        }
    }
}
