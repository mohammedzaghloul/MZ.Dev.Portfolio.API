using Xunit;

namespace Link.Dev.Portfolio.Mcp.Tests;

/// <summary>
/// Rejection tests for the look tools.
///
/// A rejected value must cost nothing: no request that changes anything, and an
/// error that names what was allowed instead of what the model tried.
/// </summary>
public class LookValidationTests
{
    private static readonly CancellationToken None = default;

    [Fact]
    public async Task An_accent_outside_the_palette_is_rejected_without_writing()
    {
        using var harness = new ToolHarness();

        var result = await harness.Look.SetCvDesign(
            7, "#ff0000", null, null, null, null, null, confirm: true, None);

        var payload = ToolHarness.Payload(result);

        Assert.False(payload.GetProperty("ok").GetBoolean());
        Assert.Contains("accent", payload.GetProperty("problems")[0].GetString());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task A_css_injection_attempt_in_the_accent_is_rejected_without_writing()
    {
        using var harness = new ToolHarness();

        await harness.Look.SetCvDesign(
            7, "red; background-image: url(https://evil.test/x)", null, null, null, null, null,
            confirm: true, None);

        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task A_font_outside_the_curated_five_is_rejected_without_writing()
    {
        using var harness = new ToolHarness();

        var result = await harness.Look.SetCvDesign(
            7, null, "Comic Sans MS", null, null, null, null, confirm: true, None);

        Assert.False(ToolHarness.Payload(result).GetProperty("ok").GetBoolean());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task A_text_size_outside_the_three_is_rejected_without_writing()
    {
        using var harness = new ToolHarness();

        await harness.Look.SetCvDesign(7, null, null, "xl", null, null, null, confirm: true, None);

        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task A_spacing_outside_the_three_is_rejected_without_writing()
    {
        using var harness = new ToolHarness();

        await harness.Look.SetCvDesign(7, null, null, null, "enormous", null, null, confirm: true, None);

        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task An_unknown_section_in_the_order_is_rejected_without_writing()
    {
        using var harness = new ToolHarness();

        await harness.Look.SetCvDesign(
            7, null, null, null, null,
            ["summary", "<script>"], null, confirm: true, None);

        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task A_call_that_changes_nothing_is_refused_before_any_request()
    {
        using var harness = new ToolHarness();

        var result = await harness.Look.SetCvDesign(
            7, null, null, null, null, null, null, confirm: true, None);

        Assert.False(ToolHarness.Payload(result).GetProperty("ok").GetBoolean());
        Assert.Empty(harness.Api.Calls);
    }

    [Fact]
    public async Task A_theme_outside_the_list_is_rejected_without_writing()
    {
        using var harness = new ToolHarness();

        var result = await harness.Look.SetSiteTheme("neon", confirm: true, None);

        var payload = ToolHarness.Payload(result);

        Assert.False(payload.GetProperty("ok").GetBoolean());
        Assert.Contains("theme", payload.GetProperty("problems")[0].GetString());
        Assert.False(harness.Api.AnyWrite);
    }

    [Fact]
    public async Task A_valid_theme_is_accepted_and_applied_when_confirmed()
    {
        using var harness = new ToolHarness();
        harness.Api.Profile.Template = "1";

        var result = await harness.Look.SetSiteTheme("5", confirm: true, None);

        var payload = ToolHarness.Payload(result);

        Assert.True(payload.GetProperty("ok").GetBoolean());
        Assert.Equal("5", payload.GetProperty("theme").GetProperty("id").GetString());
        Assert.Contains(harness.Api.WriteBodies, body => body.Contains("Writer") || body.Contains("\"template\""));
    }

    [Fact]
    public async Task Changing_the_theme_keeps_the_stored_visibility_settings()
    {
        using var harness = new ToolHarness();
        // The profile column packs theme and visibility into one string.
        harness.Api.Profile.Template = "1|hero:true,about:false";

        await harness.Look.SetSiteTheme("3", confirm: true, None);

        Assert.Contains(
            harness.Api.WriteBodies,
            body => body.Contains("3|hero:true,about:false"));
    }

    [Fact]
    public async Task A_valid_design_is_applied_when_confirmed()
    {
        using var harness = new ToolHarness();

        var result = await harness.Look.SetCvDesign(
            7, "#5b21b6", "inter", "lg", "compact", null, null, confirm: true, None);

        var payload = ToolHarness.Payload(result);

        Assert.True(payload.GetProperty("ok").GetBoolean());
        Assert.Equal("#5b21b6", payload.GetProperty("design").GetProperty("accent").GetString());
        Assert.Equal("inter", payload.GetProperty("design").GetProperty("font").GetString());
    }
}
