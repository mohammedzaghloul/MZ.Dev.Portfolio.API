using System.Text;
using Link.Dev.Portfolio.Mcp.Models;

namespace Link.Dev.Portfolio.Mcp.Services;

/// <summary>
/// Renders a CV as plain text.
///
/// The stored CV is a set of fields plus thirteen lists of lines. Turning that
/// into something a person — or a language model — can read is a presentation
/// job with no rules in it, which is why it lives here rather than in the API.
/// Ordering follows the classic two-column template so the text reads in the
/// same sequence the rendered page does.
/// </summary>
public static class CvTextRenderer
{
    public static string Render(CvDocument cv)
    {
        var text = new StringBuilder();

        Append(text, cv.FullName, level: 1);
        Append(text, cv.JobTitle, level: 2);

        if (cv.Summary is { Length: > 0 }) AppendParagraph(text, "Summary", cv.Summary);
        if (cv.About is { Length: > 0 }) AppendParagraph(text, "About", cv.About);
        if (cv.Profile is { Length: > 0 }) AppendParagraph(text, "Profile", cv.Profile);

        AppendList(text, "Skills", cv.Skills);
        AppendList(text, "Soft skills", cv.SoftSkills);
        AppendList(text, "Languages", cv.Languages);
        AppendList(text, "Education", cv.Educations);
        AppendList(text, "Experience", cv.Experiences);
        AppendList(text, "Internships", cv.Internships);
        AppendList(text, "Projects", cv.Projects);
        AppendList(text, "Courses", cv.Courses);
        AppendList(text, "Certificates", cv.Certificates);
        AppendList(text, "Organisations", cv.Organisations);
        AppendList(text, "Publications", cv.Publications);
        AppendList(text, "References", cv.References);

        // The custom list carries its own title when one was set; otherwise it
        // reads as "Custom".
        AppendList(text, string.IsNullOrWhiteSpace(cv.CustomSectionTitle) ? "Custom" : cv.CustomSectionTitle, cv.Custom);

        if (cv.Declaration is { Length: > 0 }) AppendParagraph(text, "Declaration", cv.Declaration);

        AppendLine(text, "Contact");
        AppendDetail(text, "Email", cv.Email);
        AppendDetail(text, "Phone", cv.Phone);
        AppendDetail(text, "Location", cv.Location);
        AppendDetail(text, "LinkedIn", cv.LinkedInUrl);
        AppendDetail(text, "GitHub", cv.GitHubUrl);
        AppendDetail(text, "Website", cv.Website);
        AppendDetail(text, "Portfolio", cv.PortfolioUrl);

        return text.ToString().TrimEnd();
    }

    private static void Append(StringBuilder text, string? value, int level)
    {
        if (string.IsNullOrWhiteSpace(value)) return;

        // The heading and the value share a line: this output is pasted into
        // emails and chats, where a name alone on the next line reads as
        // broken rather than as a heading.
        text.AppendLine($"{new string('#', level)} {value.Trim()}");
        text.AppendLine();
    }

    private static void AppendParagraph(StringBuilder text, string heading, string body)
    {
        if (string.IsNullOrWhiteSpace(body)) return;

        text.AppendLine("## " + heading);
        text.AppendLine();
        text.AppendLine(body.Trim());
        text.AppendLine();
    }

    private static void AppendList(StringBuilder text, string heading, IReadOnlyList<string> items)
    {
        var present = items?.Where(item => !string.IsNullOrWhiteSpace(item)).ToList() ?? [];
        if (present.Count == 0) return;

        text.AppendLine("## " + heading);
        text.AppendLine();

        foreach (var item in present) text.AppendLine("- " + item.Trim());
        text.AppendLine();
    }

    private static void AppendDetail(StringBuilder text, string label, string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return;
        text.AppendLine($"- {label}: {value.Trim()}");
    }

    private static void AppendLine(StringBuilder text, string value)
    {
        text.AppendLine("## " + value);
        text.AppendLine();
    }
}
