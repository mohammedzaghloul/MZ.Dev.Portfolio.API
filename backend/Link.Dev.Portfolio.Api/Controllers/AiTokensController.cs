using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;
using Link.Dev.Profolie.BLL.Helper;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Link.Dev.Portfolio.Api.Controllers
{
    public class GenerateAiTokenRequest
    {
        [StringLength(100)]
        public string? Name { get; set; } = "Claude AI Assistant";

        [Range(1, 365)]
        public int ExpiresInDays { get; set; } = 60;
    }

    public class AiTokenMetadata
    {
        public string Id { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Token { get; set; } = string.Empty;
        public DateTime CreatedOn { get; set; }
        public DateTime ExpiresOn { get; set; }
    }

    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class AiTokensController : ControllerBase
    {
        private const string ProviderName = "AiToken";
        private readonly ITokenService _tokenService;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly ApplicationDbContext _db;

        public AiTokensController(
            ITokenService tokenService,
            UserManager<ApplicationUser> userManager,
            ApplicationDbContext db)
        {
            _tokenService = tokenService;
            _userManager = userManager;
            _db = db;
        }

        [HttpPost("generate")]
        public async Task<IActionResult> Generate([FromBody] GenerateAiTokenRequest? request)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return NotFound("User not found.");

            var roles = await _userManager.GetRolesAsync(user);
            var role = roles.FirstOrDefault() ?? "User";

            var days = Math.Clamp(request?.ExpiresInDays ?? 60, 1, 365);
            var lifetime = TimeSpan.FromDays(days);

            var tokenRes = _tokenService.CreateToken(new CreateTokenFormate
            {
                userId = user.Id,
                email = user.Email ?? "",
                role = role,
                Name = user.UserName ?? ""
            }, lifetime);

            var tokenId = $"aitoken_{Guid.NewGuid():N}";
            var tokenName = string.IsNullOrWhiteSpace(request?.Name) ? "AI Assistant" : request.Name.Trim();

            var metadata = new AiTokenMetadata
            {
                Id = tokenId,
                Name = tokenName,
                Token = tokenRes.Token,
                CreatedOn = DateTime.UtcNow,
                ExpiresOn = tokenRes.Expiration
            };

            var json = JsonSerializer.Serialize(metadata);

            // Store in AspNetUserTokens
            _db.UserTokens.Add(new IdentityUserToken<string>
            {
                UserId = user.Id,
                LoginProvider = ProviderName,
                Name = tokenId,
                Value = json
            });

            await _db.SaveChangesAsync();

            var hostUrl = $"{Request.Scheme}://{Request.Host}";

            var promptArabic =
$@"You are an AI assistant helping to build and maintain my professional portfolio & CV.
You are authorized to use the following credentials:

Base URL: {hostUrl}
Header: Authorization: Bearer {tokenRes.Token}

Endpoints Reference:

1. Create a Complete CV:
   POST {hostUrl}/api/Cv
   Content-Type: application/json
   JSON payload:
   {{
     ""title"": ""Professional CV"",
     ""fullName"": ""John Doe"",
     ""jobTitle"": ""Senior Full Stack .NET Developer"",
     ""summary"": ""Passionate software engineer with 5+ years of experience..."",
     ""email"": ""john@example.com"",
     ""phone"": ""+201234567890"",
     ""location"": ""Cairo, Egypt"",
     ""linkedInUrl"": ""https://linkedin.com/in/username"",
     ""gitHubUrl"": ""https://github.com/username"",
     ""portfolioUrl"": ""https://myportfolio.com"",
     ""templateKey"": ""classic"",
     ""skills"": [""C#"", "".NET 8"", ""ASP.NET Core Web API"", ""Entity Framework Core"", ""SQL Server"", ""Angular"", ""Docker""],
     ""experiences"": [
       ""Senior Backend Engineer | Tech Solutions Inc. | 2022 - Present | Cairo, Egypt\n• Designed scalable REST microservices handling 1M+ daily requests\n• Optimized SQL Server stored procedures, reducing latency by 40%""
     ],
     ""educations"": [
       ""B.Sc. in Computer Science | Cairo University | 2017 - 2021 | Giza, Egypt\n• Graduated with Honours, Major in Software Engineering""
     ],
     ""projects"": [
       ""E-Commerce Platform | Lead Developer | 2023 | .NET 8, Angular, Stripe\n• Multi-vendor store with real-time order tracking and secure payments""
     ],
     ""languages"": [""English: Fluent"", ""Arabic: Native""],
     ""certificates"": [""Microsoft Certified: Azure Developer Associate"", ""AWS Solutions Architect""]
   }}

2. Add Individual Experience (Portfolio):
   POST {hostUrl}/api/Experience
   JSON: {{ ""title"": ""..."", ""company"": ""..."", ""startDate"": ""2023-01-01"", ""endDate"": null, ""description"": ""..."" }}
   (startDate: YYYY-MM-DD. Set endDate to null if current role, otherwise YYYY-MM-DD)

3. Add Individual Project (Portfolio):
   POST {hostUrl}/api/Project
   JSON: {{ ""name"": ""..."", ""description"": ""..."", ""techStack"": ""..."", ""link"": null, ""githubLink"": null }}

4. Add Individual Skill (Portfolio):
   POST {hostUrl}/api/Skill
   JSON: {{ ""name"": ""..."", ""level"": 85 }}

5. Update Public Profile:
   PUT {hostUrl}/api/UserProfile/me
   JSON: {{ ""fullName"": ""..."", ""title"": ""..."", ""bio"": ""..."" }}

Instructions:
- When asked to create a CV, populate ALL fields completely with rich and realistic details (contact info, summary, work experiences with bullet points, projects, educations, skills, and languages).
- Ensure requests are sent with the Authorization header: Bearer {tokenRes.Token}";

            return Ok(new
            {
                id = tokenId,
                name = tokenName,
                token = tokenRes.Token,
                createdOn = metadata.CreatedOn,
                expiresOn = metadata.ExpiresOn,
                expiresInDays = days,
                apiBaseUrl = hostUrl,
                promptTemplate = promptArabic
            });
        }

        [HttpGet]
        public async Task<IActionResult> List()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var tokens = await _db.UserTokens
                .Where(t => t.UserId == userId && t.LoginProvider == ProviderName)
                .AsNoTracking()
                .ToListAsync();

            var result = new List<object>();

            foreach (var t in tokens)
            {
                try
                {
                    var meta = JsonSerializer.Deserialize<AiTokenMetadata>(t.Value);
                    if (meta != null)
                    {
                        result.Add(new
                        {
                            id = meta.Id,
                            name = meta.Name,
                            tokenPreview = meta.Token.Length > 20 ? meta.Token.Substring(0, 10) + "..." + meta.Token.Substring(meta.Token.Length - 8) : meta.Token,
                            createdOn = meta.CreatedOn,
                            expiresOn = meta.ExpiresOn,
                            isExpired = DateTime.UtcNow > meta.ExpiresOn
                        });
                    }
                }
                catch
                {
                    // Ignore malformed legacy tokens
                }
            }

            return Ok(result.OrderByDescending(x => ((dynamic)x).createdOn));
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(string id)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var token = await _db.UserTokens
                .FirstOrDefaultAsync(t => t.UserId == userId && t.LoginProvider == ProviderName && t.Name == id);

            if (token == null)
            {
                return NotFound("Token not found.");
            }

            _db.UserTokens.Remove(token);
            await _db.SaveChangesAsync();

            return Ok(new { message = "تم إلغاء مفتاح الـ AI بنجاح." });
        }
    }
}
