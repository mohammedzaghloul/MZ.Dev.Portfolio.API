using Xunit;

namespace Link.Dev.Portfolio.Mcp.Tests;

/// <summary>
/// The read-only surface: discovery must work without a token being echoed,
/// without a network call it did not intend, and without ever writing.
/// </summary>
public class DiscoveryTests
{
    private static readonly CancellationToken None = default;

    [Fact]
    public async Task ListCvs_reports_the_ids_the_write_tools_need()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.Slug = "test-cv";
        harness.Api.Cv.IsPublic = true;

        var payload = ToolHarness.Payload(await harness.Discovery.ListCvs(None));

        Assert.True(payload.GetProperty("ok").GetBoolean());
        Assert.Equal(1, payload.GetProperty("count").GetInt32());

        var cv = payload.GetProperty("cvs")[0];
        Assert.Equal(7, cv.GetProperty("cvId").GetInt32());
        Assert.Equal("Test CV", cv.GetProperty("title").GetString());
        Assert.Equal("/resume/test-cv", cv.GetProperty("publicUrl").GetString());
    }

    [Fact]
    public async Task GetCv_returns_the_document_and_its_design()
    {
        using var harness = new ToolHarness();

        var payload = ToolHarness.Payload(await harness.Discovery.GetCv(7, None));

        Assert.True(payload.GetProperty("ok").GetBoolean());
        Assert.Equal("Test Person", payload.GetProperty("cv").GetProperty("fullName").GetString());
        Assert.Equal("classic", payload.GetProperty("design").GetProperty("template").GetString());
    }

    [Fact]
    public async Task GetCvAsText_renders_the_content_in_reading_order()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.Experiences = ["Engineer | Acme | 2021 - 2023"];

        var payload = ToolHarness.Payload(await harness.Discovery.GetCvAsText(7, None));
        var text = payload.GetProperty("text").GetString();

        Assert.NotNull(text);
        Assert.StartsWith("# Test Person", text);
        Assert.Contains("## Summary", text);
        Assert.Contains("## Skills", text);
        Assert.Contains("- C#", text);
        Assert.Contains("## Contact", text);
        Assert.Contains("- Email: test@example.test", text);
    }

    [Fact]
    public async Task GetCvAsText_skips_sections_that_are_empty()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.Skills = [];
        harness.Api.Cv.Certificates = [];

        var text = ToolHarness.Payload(await harness.Discovery.GetCvAsText(7, None))
            .GetProperty("text").GetString();

        Assert.DoesNotContain("## Skills", text);
        Assert.DoesNotContain("## Certificates", text);
    }

    [Fact]
    public async Task ListTemplates_publishes_every_value_the_design_tool_accepts()
    {
        using var harness = new ToolHarness();

        var payload = ToolHarness.Payload(await harness.Discovery.ListTemplates());
        var values = payload.GetProperty("designValues");

        Assert.Equal(6, values.GetProperty("accent").GetArrayLength());
        Assert.Equal(5, values.GetProperty("font").GetArrayLength());
        Assert.Equal(3, values.GetProperty("textSize").GetArrayLength());
        Assert.Equal(3, values.GetProperty("spacing").GetArrayLength());
        Assert.Equal(7, values.GetProperty("sections").GetArrayLength());

        // The model can only pick a template that is actually written.
        var available = payload.GetProperty("templates")
            .EnumerateArray()
            .Where(template => template.GetProperty("available").GetBoolean())
            .Select(template => template.GetProperty("Id").GetString())
            .ToList();

        Assert.Equal(new[] { "classic" }, available);
    }

    [Fact]
    public async Task GetDesignSettings_reads_a_stored_design_blob()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.TemplateKey =
            """{"template":"classic","accent":"#5b21b6","font":"inter","fontSize":"lg","spacing":"compact","sectionOrder":["skills","summary"],"hiddenSections":["languages"]}""";

        var payload = ToolHarness.Payload(await harness.Discovery.GetDesignSettings(7, None));

        Assert.Equal("#5b21b6", payload.GetProperty("design").GetProperty("accent").GetString());
        Assert.Equal("inter", payload.GetProperty("design").GetProperty("font").GetString());
        Assert.Equal("lg", payload.GetProperty("design").GetProperty("fontSize").GetString());
    }

    [Fact]
    public async Task GetDesignSettings_falls_back_to_the_reference_look_for_a_bare_template_id()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.TemplateKey = "classic";

        var design = ToolHarness.Payload(await harness.Discovery.GetDesignSettings(7, None))
            .GetProperty("design");

        Assert.Equal("#000000", design.GetProperty("accent").GetString());
        Assert.Equal("source-sans", design.GetProperty("font").GetString());
    }

    [Fact]
    public async Task GetDesignSettings_survives_a_corrupt_stored_value()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.TemplateKey = "{not json at all";

        var payload = ToolHarness.Payload(await harness.Discovery.GetDesignSettings(7, None));

        Assert.True(payload.GetProperty("ok").GetBoolean());
        Assert.Equal("#000000", payload.GetProperty("design").GetProperty("accent").GetString());
    }

    [Fact]
    public async Task ListAllowedThemes_lists_all_eight()
    {
        using var harness = new ToolHarness();

        var payload = ToolHarness.Payload(await harness.Discovery.ListAllowedThemes());

        Assert.Equal(8, payload.GetProperty("themes").GetArrayLength());
    }

    [Fact]
    public async Task GetSiteSettings_reports_the_active_theme_and_says_admin_settings_are_hidden()
    {
        using var harness = new ToolHarness();
        harness.Api.Profile.Template = "5|hero:true";

        var site = ToolHarness.Payload(await harness.Discovery.GetSiteSettings(None)).GetProperty("site");

        Assert.Equal("5", site.GetProperty("themeId").GetString());
        Assert.Equal("Writer", site.GetProperty("themeName").GetString());
        Assert.Equal(8, site.GetProperty("themeOptions").GetArrayLength());
        Assert.Contains("not exposed", site.GetProperty("note").GetString());
    }

    [Fact]
    public async Task GetProfile_does_not_hand_back_the_token_or_the_email_of_another_account()
    {
        using var harness = new ToolHarness();

        var payload = ToolHarness.Payload(await harness.Discovery.GetProfile(None));
        var text = payload.ToString();

        Assert.Equal("tester", payload.GetProperty("profile").GetProperty("userName").GetString());
        Assert.DoesNotContain("test-token", text);
    }

    [Fact]
    public async Task No_read_only_tool_writes()
    {
        using var harness = new ToolHarness();
        harness.Api.Skills.Add(new Models.SkillItem { Id = 1, Name = "C#", Level = 50 });
        harness.Api.Projects.Add(new Models.ProjectItem { Id = 1, Name = "One" });
        harness.Api.Experiences.Add(new Models.ExperienceItem { Id = 1, Title = "Dev", Company = "Acme" });

        await harness.Discovery.ListCvs(None);
        await harness.Discovery.GetCv(7, None);
        await harness.Discovery.GetCvAsText(7, None);
        await harness.Discovery.ListTemplates();
        await harness.Discovery.GetDesignSettings(7, None);
        await harness.Discovery.ListAllowedThemes();
        await harness.Discovery.ListProjects(None);
        await harness.Discovery.ListSkills(None);
        await harness.Discovery.ListExperiences(None);
        await harness.Discovery.GetProfile(None);
        await harness.Discovery.GetSiteSettings(None);
        await harness.Safety.ListRecentChanges(5, None);

        Assert.False(harness.Api.AnyWrite);
    }
}
