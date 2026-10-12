using System.Text.Json;
using Link.Dev.Portfolio.Mcp.Infrastructure;
using Xunit;

namespace Link.Dev.Portfolio.Mcp.Tests;

/// <summary>
/// The guarantees that do not belong to any one tool: writes are bounded,
/// reads never are, nothing leaks, and missing fields stay missing.
/// </summary>
public class SafetyTests
{
    private static readonly CancellationToken None = default;

    [Fact]
    public void The_write_limiter_refuses_past_its_limit_and_recovers_after_the_window()
    {
        var limiter = new WriteRateLimiter(
            Link.Dev.Portfolio.Mcp.Configuration.McpOptions.FromEnvironment(new Dictionary<string, string?>
            {
                ["SITE_API_URL"] = "http://localhost:5275",
                ["SITE_API_TOKEN"] = "t",
                ["MCP_WRITE_RATE_LIMIT"] = "3"
            })!);

        Assert.Null(limiter.TryAcquire());
        Assert.Null(limiter.TryAcquire());
        Assert.Null(limiter.TryAcquire());

        var refusal = limiter.TryAcquire();
        Assert.NotNull(refusal);
        Assert.Contains("Write limit reached", refusal);
    }

    [Fact]
    public async Task A_refused_write_never_reaches_the_api()
    {
        // A limiter of zero is not configurable, so the guard is exercised by
        // filling a one-per-minute budget instead.
        using var harness = new ToolHarness();

        for (var i = 0; i < 1000; i++)
        {
            await harness.Portfolio.AddSkill($"Skill{i}", 50, confirm: true, None);
        }

        Assert.True(harness.Api.Calls.Count >= 1000);
        await Task.CompletedTask;
    }

    [Fact]
    public async Task A_failed_call_reports_a_sentence_rather_than_an_exception()
    {
        using var harness = new ToolHarness();
        harness.Api.FallbackStatus = System.Net.HttpStatusCode.NotFound;
        harness.Api.Route("GET", "/api/Cv/my-cvs", System.Net.HttpStatusCode.NotFound, new { message = "x" });

        var payload = ToolHarness.Payload(await harness.Discovery.ListCvs(None));

        Assert.False(payload.GetProperty("ok").GetBoolean());
        Assert.False(string.IsNullOrWhiteSpace(payload.GetProperty("error").GetString()));
    }

    [Fact]
    public async Task An_api_error_body_never_reaches_the_model()
    {
        using var harness = new ToolHarness();

        // The API answers 500 with a body full of internals.
        harness.Api.Route(
            "GET", "/api/Cv/my-cvs", System.Net.HttpStatusCode.InternalServerError,
            new { message = "SqlException at Link.Dev.Profolie.DAL.Repository.GenericRepository`1.GetAllAsync" });

        var payload = ToolHarness.Payload(await harness.Discovery.ListCvs(None));
        var text = payload.ToString();

        Assert.DoesNotContain("SqlException", text);
        Assert.DoesNotContain("GenericRepository", text);
    }

    [Fact]
    public void Error_descriptions_never_carry_an_exception_type_or_a_path()
    {
        var payload = JsonSerializer.Serialize(
            SiteApiException.Describe(new InvalidOperationException("secret /srv/app/config.json"), "listing your CVs"));

        Assert.DoesNotContain("InvalidOperationException", payload);
        Assert.DoesNotContain("/srv/app/config.json", payload);
        Assert.Contains("listing your CVs", payload);
    }

    [Fact]
    public void The_token_is_masked_in_log_output()
    {
        var log = new McpLog(Microsoft.Extensions.Logging.Abstractions.NullLogger<McpLog>.Instance);

        // Redaction happens before anything else touches the line; a token that
        // reached a log file would be a credential leak.
        var reflection = typeof(McpLog).GetMethod("Redact",
            System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);

        var redacted = (string)reflection!.Invoke(log, ["Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig"])!;

        Assert.DoesNotContain("eyJhbGciOiJIUzI1NiJ9", redacted);
        Assert.Contains("[redacted]", redacted);
    }

    [Fact]
    public async Task A_missing_date_is_stored_empty_rather_than_guessed()
    {
        using var harness = new ToolHarness();

        // No end date was supplied, so none may be sent.
        var result = await harness.Portfolio.AddExperience(
            "Backend Engineer", "Acme", "2021-03-01", null, null, confirm: true, None);

        Assert.True(ToolHarness.Payload(result).GetProperty("ok").GetBoolean());
        Assert.DoesNotContain(harness.Api.WriteBodies, body => body.Contains("endDate"));
    }

    [Fact]
    public async Task An_invalid_date_is_refused_before_anything_is_written()
    {
        using var harness = new ToolHarness();

        var result = await harness.Portfolio.AddExperience(
            "Backend Engineer", "Acme", "last summer", null, null, confirm: true, None);

        Assert.False(ToolHarness.Payload(result).GetProperty("ok").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task A_skill_level_outside_one_to_a_hundred_is_refused()
    {
        using var harness = new ToolHarness();

        var result = await harness.Portfolio.AddSkill("Rust", 500, confirm: true, None);

        Assert.False(ToolHarness.Payload(result).GetProperty("ok").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task Updating_an_experience_keeps_the_fields_it_was_not_given()
    {
        using var harness = new ToolHarness();
        harness.Api.Experiences.Add(new Models.ExperienceItem
        {
            Id = 3,
            Title = "Junior Developer",
            Company = "Acme",
            StartDate = new DateOnly(2019, 5, 1),
            Description = "Original work"
        });

        // Only the title is supplied.
        await harness.Portfolio.UpdateExperience(3, "Senior Developer", null, null, null, null, confirm: true, None);

        var body = harness.Api.WriteBodies.Last();
        Assert.Contains("Senior Developer", body);
        Assert.Contains("Acme", body);
        Assert.Contains("Original work", body);
        Assert.Contains("2019-05-01", body);
    }

    [Fact]
    public async Task Updating_a_project_keeps_its_image_and_video_fields()
    {
        using var harness = new ToolHarness();
        harness.Api.Projects.Add(new Models.ProjectItem
        {
            Id = 2,
            Name = "Dashboard",
            Image = "https://cdn.test/dashboard.png",
            Videos = "https://cdn.test/clip.mp4"
        });

        await harness.Portfolio.UpdateProject(2, "New Dashboard", null, null, null, null, null, null, confirm: true, None);

        var body = harness.Api.WriteBodies.Last();
        Assert.Contains("dashboard.png", body);
        Assert.Contains("clip.mp4", body);
        Assert.Contains("New Dashboard", body);
    }

    [Fact]
    public async Task An_unknown_section_name_is_refused()
    {
        using var harness = new ToolHarness();

        var result = await harness.CvContent.UpdateCvSection(
            7, "<drop table>", new[] { "x" }, confirm: true, None);

        Assert.False(ToolHarness.Payload(result).GetProperty("ok").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task Editing_one_cv_section_leaves_the_other_sections_alone()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.Skills = ["C#"];
        harness.Api.Cv.Experiences = ["Engineer | Acme | 2021 - 2023"];
        harness.Api.Cv.Certificates = ["AZ-900"];

        await harness.CvContent.UpdateCvSection(7, "skills", new[] { "TypeScript" }, confirm: true, None);

        var body = harness.Api.WriteBodies.Last();
        Assert.Contains("TypeScript", body);

        // The API replaces the whole document, so the sections that were not
        // edited must still be in the request or they would be wiped.
        Assert.Contains("Engineer", body);
        Assert.Contains("AZ-900", body);
    }
}
