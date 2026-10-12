using Xunit;

namespace Link.Dev.Portfolio.Tests.Cv;

/// <summary>
/// A <see cref="FactAttribute"/> that skips itself when PuppeteerSharp has no
/// browser available.
///
/// Server-side PDF export depends on a headless Chrome that the library
/// downloads on first use. Requiring that download for every `dotnet test` run
/// would make the whole suite fail on a clean machine, so the one test that
/// genuinely needs a browser is skipped instead — and reports as skipped rather
/// than as a silent pass.
/// </summary>
public sealed class RequiresChromeFactAttribute : FactAttribute
{
    private const string Reason =
        "No headless browser available for PDF export. Run 'dotnet run' once, or " +
        "install PuppeteerSharp's browser, to exercise PDF rendering.";

    public RequiresChromeFactAttribute()
    {
        Skip = HasBrowser() ? null : Reason;
    }

    private static bool HasBrowser()
    {
        foreach (var candidate in CandidateExecutables())
        {
            if (!string.IsNullOrWhiteSpace(candidate) && File.Exists(candidate)) return true;
        }
        return false;
    }

    /// <summary>
    /// Every place a usable Chrome might already be, in priority order.
    ///
    /// A machine that has Chrome installed for its own use should not have to
    /// download a second copy just to run this suite. PuppeteerSharp's own
    /// cache is checked too, because that is where it puts its download.
    /// </summary>
    internal static IEnumerable<string> CandidateExecutables()
    {
        var root = Environment.GetEnvironmentVariable("PUPPETEER_CACHE_DIR")
            ?? Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "PuppeteerSharp");

        // The copy PuppeteerSharp downloads.
        if (Directory.Exists(root))
        {
            foreach (var file in Directory.EnumerateFiles(root, "chrome.exe", SearchOption.AllDirectories))
            {
                yield return file;
            }
            foreach (var file in Directory.EnumerateFiles(root, "chrome", SearchOption.AllDirectories))
            {
                yield return file;
            }
        }

        // A system Chrome, which is the common case on a developer machine.
        foreach (var root2 in new[]
        {
            Environment.GetEnvironmentVariable("ProgramFiles"),
            Environment.GetEnvironmentVariable("ProgramFiles_x86"),
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
        })
        {
            if (string.IsNullOrWhiteSpace(root2)) continue;

            yield return Path.Combine(root2, @"Google\Chrome\Application\chrome.exe");
            yield return Path.Combine(root2, @"Microsoft\Edge\Application\msedge.exe");
        }
    }
}