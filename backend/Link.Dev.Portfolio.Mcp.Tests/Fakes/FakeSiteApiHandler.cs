using System.Net;
using System.Text;
using Link.Dev.Portfolio.Mcp.Models;

namespace Link.Dev.Portfolio.Mcp.Tests.Fakes;

/// <summary>
/// A stand-in for the portfolio API.
///
/// Every test drives the real tool code against this, so the assertions are
/// about what the tools do with a response rather than about the tools in
/// isolation. It records the requests it received, which is how the
/// "confirm=false must change nothing" tests are able to prove a negative.
/// </summary>
public sealed class FakeSiteApiHandler : HttpMessageHandler
{
    /// <summary>One captured request, with its body.</summary>
    public sealed record Call(string Method, string Path, string Body)
    {
        public string LowerMethod => Method.ToLowerInvariant();
    }

    private readonly Dictionary<string, Func<HttpRequestMessage, HttpResponseMessage>> _routes = new(StringComparer.OrdinalIgnoreCase);

    public List<Call> Calls { get; } = [];

    /// <summary>Answers every un-routed request with this status.</summary>
    public HttpStatusCode FallbackStatus { get; set; } = HttpStatusCode.NotFound;

    /// <summary>When set, returned as the body of an un-routed request.</summary>
    public string? FallbackBody { get; set; }

    /// <summary>The CV returned by GET api/Cv/{id}, and mutated by writes.</summary>
    public CvDocument Cv { get; set; } = SampleCv();

    public List<ExperienceItem> Experiences { get; } = [];

    public List<SkillItem> Skills { get; } = [];

    public List<ProjectItem> Projects { get; } = [];

    public UserProfile Profile { get; set; } = new()
    {
        Id = "owner-1",
        UserName = "tester",
        Email = "owner@example.test",
        Title = "Backend Engineer",
        About = "Writes things.",
        IsActive = true,
        Template = "1"
    };

    public static CvDocument SampleCv() => new()
    {
        Id = "7",
        UserId = "owner-1",
        Title = "Test CV",
        Slug = "test-cv",
        FullName = "Test Person",
        JobTitle = "Engineer",
        Summary = "Existing summary",
        Email = "test@example.test",
        Skills = ["C#"],
        Experiences = ["Engineer | Acme | 2021 - 2023"],
        TemplateKey = "classic",
        IsPublic = false
    };

    /// <summary>Registers a canned response for one route.</summary>
    public void Route(string method, string path, HttpStatusCode status, object? body = null)
    {
        _routes[$"{method.ToUpperInvariant()} {path}"] = _ =>
            Json(status, body);
    }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        var body = request.Content is null
            ? string.Empty
            : await request.Content.ReadAsStringAsync(cancellationToken);

        Calls.Add(new Call(request.Method.Method, request.RequestUri?.PathAndQuery ?? string.Empty, body));

        if (_routes.TryGetValue($"{request.Method.Method} {request.RequestUri?.AbsolutePath}", out var route))
        {
            return route(request);
        }

        // The default API shapes: writes reflect into the in-memory state so a
        // test can assert what the tool actually sent.
        var path = request.RequestUri?.AbsolutePath ?? string.Empty;

        if (request.Method == HttpMethod.Get && path.EndsWith("/api/Cv/my-cvs", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.OK, new[] { Cv });
        }

        if (request.Method == HttpMethod.Get && path.Contains("/api/Cv/", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.OK, Cv);
        }

        if (request.Method == HttpMethod.Put && path.Contains("/api/Cv/", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.OK, Cv);
        }

        if (request.Method == HttpMethod.Post && path.EndsWith("/api/Cv", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.Created, Cv);
        }

        if (request.Method == HttpMethod.Get && path.EndsWith("/api/Experience", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.OK, Experiences);
        }

        if (request.Method == HttpMethod.Post && path.EndsWith("/api/Experience", StringComparison.Ordinal))
        {
            // The create endpoint answers with a message and no id.
            return Json(HttpStatusCode.OK, new { message = "Experience created successfully" });
        }

        if (request.Method == HttpMethod.Put && path.Contains("/api/Experience/", StringComparison.Ordinal))
        {
            ApplyJsonUpdate(Experiences, body);
            return Json(HttpStatusCode.OK, new { message = "Experience updated successfully" });
        }

        if (request.Method == HttpMethod.Get && path.EndsWith("/api/Skill", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.OK, Skills);
        }

        if (request.Method == HttpMethod.Post && path.EndsWith("/api/Skill", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.Created, new SkillItem { Id = 99, Name = "C#", Level = 90 });
        }

        if (request.Method == HttpMethod.Put && path.Contains("/api/Skill/", StringComparison.Ordinal))
        {
            ApplyJsonUpdate(Skills, body);
            return Json(HttpStatusCode.NoContent, null: null);
        }

        if (request.Method == HttpMethod.Get && path.EndsWith("/api/Project", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.OK, Projects);
        }

        if (path.Contains("/api/Project/", StringComparison.Ordinal)
            || path.EndsWith("/api/Project", StringComparison.Ordinal))
        {
            // Projects arrive as a multipart form, so their fields are read back
            // out of the body rather than from a JSON document.
            ApplyProjectUpdate(body);
            return Json(HttpStatusCode.NoContent, null: null);
        }

        if (request.Method == HttpMethod.Get && path.EndsWith("/api/UserProfile/me", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.OK, Profile);
        }

        if (path.EndsWith("/api/UserProfile/me", StringComparison.Ordinal))
        {
            return Json(HttpStatusCode.OK, Profile);
        }

        return Json(FallbackStatus, FallbackBody is null ? null : new { message = FallbackBody });
    }

    /// <summary>The bodies of every captured write request.</summary>
    public IEnumerable<string> WriteBodies =>
        Calls.Where(call => call.LowerMethod is "post" or "put").Select(call => call.Body);

    public bool AnyWrite => Calls.Any(call => call.LowerMethod is "post" or "put");

    private static HttpResponseMessage Json(HttpStatusCode status, object? body)
    {
        var response = new HttpResponseMessage(status)
        {
            Content = new StringContent(
                body is null ? string.Empty : System.Text.Json.JsonSerializer.Serialize(body, JsonOpts),
                Encoding.UTF8,
                "application/json")
        };

        return response;
    }

    private static readonly System.Text.Json.JsonSerializerOptions JsonOpts =
        new(System.Text.Json.JsonSerializerDefaults.Web);
}
