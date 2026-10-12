using Xunit;

namespace Link.Dev.Portfolio.Mcp.Tests;

/// <summary>
/// Undo is the whole reason a write is allowed to happen, so it gets its own
/// suite: a change is made, undone, and the stored value compared.
/// </summary>
public class UndoTests
{
    private static readonly CancellationToken None = default;

    [Fact]
    public async Task Undoing_a_skill_edit_puts_the_old_name_and_level_back()
    {
        using var harness = new ToolHarness();
        harness.Api.Skills.Add(new Models.SkillItem { Id = 1, Name = "C#", Level = 50 });

        await harness.Portfolio.UpdateSkill(1, "F#", 95, confirm: true, None);
        Assert.Contains(harness.Api.WriteBodies, body => body.Contains("F#"));

        var result = await harness.Safety.UndoLastChange("skill", "1", confirm: true, None);
        var payload = ToolHarness.Payload(result);

        Assert.True(payload.GetProperty("undone").GetBoolean());

        // The last write must be the original value coming back.
        var last = harness.Api.WriteBodies.Last();
        Assert.Contains("C#", last);
        Assert.Contains("50", last);
    }

    [Fact]
    public async Task Undoing_a_cv_section_edit_puts_the_old_lines_back()
    {
        using var harness = new ToolHarness();
        harness.Api.Cv.Skills = ["C#", "SQL"];

        await harness.CvContent.UpdateCvSection(7, "skills", new[] { "C#" }, confirm: true, None);
        await harness.Safety.UndoLastChange("cv", "7", confirm: true, None);

        var last = harness.Api.WriteBodies.Last();
        Assert.Contains("C#", last);
        Assert.Contains("SQL", last);
    }

    [Fact]
    public async Task Undoing_a_profile_edit_puts_the_old_text_back()
    {
        using var harness = new ToolHarness();
        harness.Api.Profile.Title = "Backend Engineer";
        harness.Api.Profile.About = "Writes things.";

        await harness.Portfolio.UpdateProfile("tester", "Staff Engineer", null, confirm: true, None);
        await harness.Safety.UndoLastChange("profile", "owner-1", confirm: true, None);

        var last = harness.Api.WriteBodies.Last();
        Assert.Contains("Backend Engineer", last);
    }

    [Fact]
    public async Task Undoing_a_theme_change_puts_the_old_theme_back()
    {
        using var harness = new ToolHarness();
        harness.Api.Profile.Template = "1";

        await harness.Look.SetSiteTheme("6", confirm: true, None);
        await harness.Safety.UndoLastChange("profile", "owner-1", confirm: true, None);

        var last = harness.Api.WriteBodies.Last();
        Assert.Contains("Developer", last);
    }

    [Fact]
    public async Task An_experience_entry_can_be_edited_and_reverted()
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

        await harness.Portfolio.UpdateExperience(3, null, null, null, null, "Changed", confirm: true, None);
        await harness.Safety.UndoLastChange("experience", "3", confirm: true, None);

        var last = harness.Api.WriteBodies.Last();
        Assert.Contains("Original work", last);
        Assert.Contains("Junior Developer", last);
    }

    [Fact]
    public async Task A_history_entry_can_only_be_spent_once()
    {
        using var harness = new ToolHarness();
        harness.Api.Skills.Add(new Models.SkillItem { Id = 1, Name = "C#", Level = 50 });

        await harness.Portfolio.UpdateSkill(1, "F#", 95, confirm: true, None);
        await harness.Safety.UndoLastChange("skill", "1", confirm: true, None);

        var second = await harness.Safety.UndoLastChange("skill", "1", confirm: true, None);

        Assert.False(ToolHarness.Payload(second).GetProperty("ok").GetBoolean());
    }

    [Fact]
    public async Task Two_edits_in_a_row_undo_one_at_a_time_newest_first()
    {
        using var harness = new ToolHarness();
        harness.Api.Skills.Add(new Models.SkillItem { Id = 1, Name = "A", Level = 10 });

        await harness.Portfolio.UpdateSkill(1, "B", null, confirm: true, None);
        await harness.Portfolio.UpdateSkill(1, "C", null, confirm: true, None);

        await harness.Safety.UndoLastChange("skill", "1", confirm: true, None);
        Assert.Contains("B", harness.Api.WriteBodies.Last());

        await harness.Safety.UndoLastChange("skill", "1", confirm: true, None);
        Assert.Contains("A", harness.Api.WriteBodies.Last());
    }

    [Fact]
    public async Task Recent_changes_lists_what_happened_with_the_tool_that_did_it()
    {
        using var harness = new ToolHarness();
        harness.Api.Skills.Add(new Models.SkillItem { Id = 1, Name = "C#", Level = 50 });

        await harness.Portfolio.UpdateSkill(1, "F#", null, confirm: true, None);

        var result = await harness.Safety.ListRecentChanges(10, None);
        var payload = ToolHarness.Payload(result);

        Assert.Equal(1, payload.GetProperty("count").GetInt32());

        var change = payload.GetProperty("changes")[0];
        Assert.Equal("skill", change.GetProperty("entity").GetString());
        Assert.Equal("1", change.GetProperty("entityId").GetString());
        Assert.Equal("update_skill", change.GetProperty("toolName").GetString());
        Assert.False(change.GetProperty("undone").GetBoolean());
    }

    [Fact]
    public async Task Recent_changes_does_not_record_anything_for_a_preview()
    {
        using var harness = new ToolHarness();

        await harness.Portfolio.AddSkill("Rust", 70, confirm: false, None);

        var payload = ToolHarness.Payload(await harness.Safety.ListRecentChanges(10, None));

        Assert.Equal(0, payload.GetProperty("count").GetInt32());
    }

    [Fact]
    public async Task An_unknown_entity_is_refused_by_undo()
    {
        using var harness = new ToolHarness();

        var result = await harness.Safety.UndoLastChange("database", "1", confirm: true, None);

        Assert.False(ToolHarness.Payload(result).GetProperty("ok").GetBoolean());
    }

    [Fact]
    public async Task Undoing_something_never_changed_reports_it_clearly()
    {
        using var harness = new ToolHarness();

        var result = await harness.Safety.UndoLastChange("skill", "404", confirm: true, None);
        var payload = ToolHarness.Payload(result);

        Assert.False(payload.GetProperty("ok").GetBoolean());
        Assert.Contains("nothing left to undo", payload.GetProperty("error").GetString());
    }
}
