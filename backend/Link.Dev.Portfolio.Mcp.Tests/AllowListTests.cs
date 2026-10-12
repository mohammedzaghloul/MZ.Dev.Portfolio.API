using Link.Dev.Portfolio.Mcp.Validation;
using Xunit;

namespace Link.Dev.Portfolio.Mcp.Tests;

/// <summary>
/// The rules that decide what a model is allowed to change.
///
/// These are the tests that would catch a look tool being widened by accident,
/// so they test the allow-lists directly rather than only through a tool.
/// </summary>
public class AllowListTests
{
    [Theory]
    [InlineData("#000000")]
    [InlineData("#145d75")]
    [InlineData("#1f2937")]
    [InlineData("#7c2d12")]
    [InlineData("#14532d")]
    [InlineData("#5b21b6")]
    public void The_six_curated_accents_are_allowed(string accent)
        => Assert.Null(AllowLists.Validate(accent, AllowLists.Accents, "accent"));

    [Theory]
    [InlineData("red")]
    [InlineData("#ff0000")]
    [InlineData("rgb(255,0,0)")]
    [InlineData("var(--accent)")]
    [InlineData("expression(alert(1))")]
    [InlineData("")]
    [InlineData(null)]
    public void Anything_that_is_not_a_curated_accent_is_rejected(string? accent)
        => Assert.NotNull(AllowLists.Validate(accent, AllowLists.Accents, "accent"));

    [Theory]
    [InlineData("source-sans")]
    [InlineData("inter")]
    [InlineData("jakarta")]
    [InlineData("outfit")]
    [InlineData("space-grotesk")]
    public void The_five_curated_fonts_are_allowed(string font)
        => Assert.Null(AllowLists.Validate(font, AllowLists.Fonts, "font"));

    [Theory]
    [InlineData("Comic Sans")]
    [InlineData("url(https://evil.test/font.woff)")]
    [InlineData("system-ui")]
    public void A_font_outside_the_curated_five_is_rejected(string font)
        => Assert.NotNull(AllowLists.Validate(font, AllowLists.Fonts, "font"));

    [Theory]
    [InlineData("sm")]
    [InlineData("md")]
    [InlineData("lg")]
    public void The_three_text_sizes_are_allowed(string size)
        => Assert.Null(AllowLists.Validate(size, AllowLists.FontSizes, "textSize"));

    [Fact]
    public void A_text_size_outside_the_three_is_rejected()
    {
        Assert.NotNull(AllowLists.Validate("huge", AllowLists.FontSizes, "textSize"));
        Assert.NotNull(AllowLists.Validate("100px", AllowLists.FontSizes, "textSize"));
    }

    [Theory]
    [InlineData("compact")]
    [InlineData("normal")]
    [InlineData("relaxed")]
    public void The_three_spacing_levels_are_allowed(string spacing)
        => Assert.Null(AllowLists.Validate(spacing, AllowLists.Spacings, "spacing"));

    [Fact]
    public void A_spacing_outside_the_three_is_rejected()
        => Assert.NotNull(AllowLists.Validate("cramped", AllowLists.Spacings, "spacing"));

    [Fact]
    public void Only_the_eight_portfolio_themes_exist()
    {
        Assert.Equal(8, AllowLists.SiteThemes.Count);
        Assert.Equal(8, AllowLists.SiteThemeValues.Count);
        Assert.Equal(
            new[] { "1", "2", "3", "4", "5", "6", "7", "8" },
            AllowLists.SiteThemeValues.Select(value => value.Value));
    }

    [Theory]
    [InlineData("0")]
    [InlineData("9")]
    [InlineData("dark")]
    [InlineData("<script>")]
    public void A_theme_outside_the_list_is_rejected(string theme)
        => Assert.NotNull(AllowLists.Validate(theme, AllowLists.SiteThemeValues, "theme"));

    [Fact]
    public void Only_the_seven_cv_sections_can_be_reordered_or_hidden()
    {
        Assert.Equal(7, AllowLists.CvSections.Count);
        Assert.Contains(AllowLists.CvSections, section => section.Value == "summary");
        Assert.Contains(AllowLists.CvSections, section => section.Value == "certificates");
    }

    [Fact]
    public void Validation_is_case_insensitive_and_returns_the_canonical_casing()
    {
        Assert.Null(AllowLists.Validate("INTER", AllowLists.Fonts, "font"));
        Assert.Equal("inter", AllowLists.Canonicalise("INTER", AllowLists.Fonts));
    }
}
