using System.Text.Json;
using Xunit;

namespace Link.Dev.Portfolio.Mcp.Tests;

/// <summary>
/// The promise every write tool makes: with <c>confirm=false</c> nothing
/// changes.
///
/// "Nothing changes" is asserted twice over — the tool result says it was a
/// preview, and the fake API recorded no write request at all — because a tool
/// that returns a preview and still writes is exactly the failure this rule
/// exists to prevent.
/// </summary>
public class ConfirmFalseTests
{
    private static readonly CancellationToken None = default;

    [Fact]
    public async Task CreateCv_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();

        var result = await harness.CvContent.CreateCv(
            "New CV", "Some Person", "Tester", null, null, null, null, null, false, None);

        var payload = ToolHarness.Payload(result);

        Assert.True(payload.GetProperty("preview").GetBoolean());
        Assert.False(payload.GetProperty("applied").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
        Assert.Empty(await harness.History.ListRecentAsync(10, None));
    }

    [Fact]
    public async Task UpdateCvSection_with_confirm_false_changes_nothing_and_reports_a_diff()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.Skills = ["C#"];

        var result = await harness.CvContent.UpdateCvSection(
            7, "skills", new[] { "C#", "TypeScript" }, confirm: false, None);

        var payload = ToolHarness.Payload(result);

        Assert.True(payload.GetProperty("preview").GetBoolean());
        Assert.False(harness.Api.AnyWrite);

        var changes = payload.GetProperty("changes");
        Assert.Equal(1, changes.GetArrayLength());
        Assert.Contains("TypeScript", changes[0].GetProperty("after").GetString());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task AddExperience_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();

        await harness.Portfolio.AddExperience(
            "Backend Engineer", "Acme", "2021-03-01", null, null, confirm: false, None);

        Assert.False(harness.Api.AnyWrite);
        Assert.Empty(await harness.History.ListRecentAsync(10, None));
    }

    [Fact]
    public async Task UpdateExperience_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();
        harness.Api.Experiences.Add(new Models.ExperienceItem
        {
            Id = 4,
            Title = "Old Role",
            Company = "Acme",
            StartDate = new DateOnly(2020, 1, 1)
        });

        var result = await harness.Portfolio.UpdateExperience(
            4, "New Role", null, null, null, null, confirm: false, None);

        Assert.True(ToolHarness.Payload(result).GetProperty("preview").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
        Assert.Equal("Old Role", harness.Api.Experiences[0].Title);
    }

    [Fact]
    public async Task AddProject_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();

        var result = await harness.Portfolio.AddProject(
            "New Project", null, null, null, null, null, null, confirm: false, None);

        Assert.True(ToolHarness.Payload(result).GetProperty("preview").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task UpdateProject_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();
        harness.Api.Projects.Add(new Models.ProjectItem { Id = 2, Name = "Old Name" });

        var result = await harness.Portfolio.UpdateProject(
            2, "New Name", null, null, null, null, null, null, confirm: false, None);

        Assert.True(ToolHarness.Payload(result).GetProperty("preview").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
        Assert.Equal("Old Name", harness.Api.Projects[0].Name);
    }

    [Fact]
    public async Task AddSkill_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();

        var result = await harness.Portfolio.AddSkill("Rust", 80, confirm: false, None);

        Assert.True(ToolHarness.Payload(result).GetProperty("preview").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task UpdateProfile_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();

        var result = await harness.Portfolio.UpdateProfile("new-name", null, null, confirm: false, None);

        Assert.True(ToolHarness.Payload(result).GetProperty("preview").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task SetCvDesign_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();

        var result = await harness.Look.SetCvDesign(
            7, "#145d75", null, null, null, null, null, confirm: false, None);

        var payload = ToolHarness.Payload(result);

        Assert.True(payload.GetProperty("preview").GetBoolean());
        Assert.False(harness.Api.AnyWrite);

        // Only the GET reached the API; the PUT that would save the design
        // was never sent.
        Assert.DoesNotContain(harness.Api.Calls, call => call.LowerMethod == "put");
    }

    [Fact]
    public async Task SetSiteTheme_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();

        var result = await harness.Look.SetSiteTheme("5", confirm: false, None);

        Assert.True(ToolHarness.Payload(result).GetProperty("preview").GetBoolean());
        Assert.DoesNotContain(harness.Api.Calls, call => call.LowerMethod == "put");
    }

    [Fact]
    public async Task UndoLastChange_with_confirm_false_changes_nothing()
    {
        using var harness = new ToolHarness();
        harness.Api.Skills.Add(new Models.SkillItem { Id = 1, Name = "C#", Level = 50 });

        await harness.Portfolio.UpdateSkill(1, "F#", 90, confirm: true, None);
        var writesBeforeUndoPreview = harness.Api.Calls.Count;

        var result = await harness.Safety.UndoLastChange("skill", "1", confirm: false, None);

        Assert.True(ToolHarness.Payload(result).GetProperty("preview").GetBoolean());
        Assert.Equal(writesBeforeUndoPreview, harness.Api.Calls.Count);
    }
}
