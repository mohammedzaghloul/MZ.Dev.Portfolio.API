using System.Xml.Linq;
using Link.Dev.Profolie.DAL.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Link.Dev.Profolie.Api.Controllers
{
    [ApiController]
    [AllowAnonymous]
    public class SitemapController : ControllerBase
    {
        private static readonly XNamespace SitemapNamespace = "http://www.sitemaps.org/schemas/sitemap/0.9";

        private readonly ApplicationDbContext _dbContext;
        private readonly IConfiguration _configuration;

        public SitemapController(ApplicationDbContext dbContext, IConfiguration configuration)
        {
            _dbContext = dbContext;
            _configuration = configuration;
        }

        [HttpGet("/sitemap.xml")]
        [Produces("application/xml")]
        public async Task<IActionResult> Get()
        {
            var baseUrl = GetFrontendBaseUrl();
            var activeUsers = await _dbContext.Users
                .AsNoTracking()
                .Where(user => user.IsActive)
                .Select(user => new
                {
                    user.Id,
                    user.UserName,
                    Projects = user.Projects == null
                        ? Array.Empty<int>()
                        : user.Projects.Select(project => project.Id).ToArray()
                })
                .ToListAsync();

            var urls = new List<XElement>
            {
                BuildUrl($"{baseUrl}/", "weekly", "0.7"),
                BuildUrl($"{baseUrl}/login", "monthly", "0.2"),
                BuildUrl($"{baseUrl}/register", "monthly", "0.3")
            };

            foreach (var user in activeUsers)
            {
                var profileSegment = CreateProfileSlug(user.UserName) ?? user.Id;
                urls.Add(BuildUrl($"{baseUrl}/portfolio/{profileSegment}", "weekly", "1.0"));
                urls.Add(BuildUrl($"{baseUrl}/profile/{profileSegment}", "weekly", "1.0"));

                foreach (var projectId in user.Projects)
                {
                    urls.Add(BuildUrl($"{baseUrl}/project/{profileSegment}/{projectId}", "weekly", "0.8"));
                }
            }

            var document = new XDocument(new XElement(SitemapNamespace + "urlset", urls));
            return Content(document.ToString(SaveOptions.DisableFormatting), "application/xml");
        }

        private string GetFrontendBaseUrl()
        {
            var configuredUrl = _configuration["Seo:FrontendBaseUrl"];
            if (!string.IsNullOrWhiteSpace(configuredUrl))
            {
                return configuredUrl.TrimEnd('/');
            }

            return $"{Request.Scheme}://{Request.Host}".TrimEnd('/');
        }

        private static XElement BuildUrl(string loc, string changeFrequency, string priority)
        {
            return new XElement(
                SitemapNamespace + "url",
                new XElement(SitemapNamespace + "loc", loc),
                new XElement(SitemapNamespace + "lastmod", DateTime.UtcNow.ToString("yyyy-MM-dd")),
                new XElement(SitemapNamespace + "changefreq", changeFrequency),
                new XElement(SitemapNamespace + "priority", priority));
        }

        private static string? CreateProfileSlug(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return null;

            var parts = new List<string>();
            var current = new List<char>();

            foreach (var character in value.Trim())
            {
                if (char.IsLetterOrDigit(character))
                {
                    current.Add(char.ToLowerInvariant(character));
                    continue;
                }

                if (current.Count > 0)
                {
                    parts.Add(new string(current.ToArray()));
                    current.Clear();
                }
            }

            if (current.Count > 0)
            {
                parts.Add(new string(current.ToArray()));
            }

            return parts.Count == 0 ? null : string.Join('-', parts);
        }
    }
}
