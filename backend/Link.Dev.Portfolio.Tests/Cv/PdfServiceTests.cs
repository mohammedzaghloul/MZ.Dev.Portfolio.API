using System.Text;
using Link.Dev.Profolie.BLL.Dto.CvDto;
using Link.Dev.Portfolio.BLL.Helper;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.BLL.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Link.Dev.Portfolio.Tests.Cv;

/// <summary>
/// Checks that the exporter produces a real, single-page A4 PDF.
///
/// The browser is a heavy dependency, so the whole class opts out through
/// <see cref="RequiresChromeFactAttribute"/> when PuppeteerSharp has no browser
/// available. That keeps <c>dotnet test</c> green on a machine that has never
/// run an export, while still running the check wherever a browser exists.
/// </summary>
[Trait("category", "pdf")]
public class PdfServiceTests
{
    private sealed class StubCvService : ICvService
    {
        public Task<CvResponseDto?> GetByIdAsync(int id, string userId) =>
            Task.FromResult<CvResponseDto?>(null);
        public Task<IReadOnlyList<CvResponseDto>> GetMyCvsAsync(string userId) =>
            Task.FromResult<IReadOnlyList<CvResponseDto>>(Array.Empty<CvResponseDto>());
        public Task<CvResponseDto?> GetBySlugPublicAsync(string slug) =>
            Task.FromResult<CvResponseDto?>(null);
        public Task<CvResponseDto> CreateAsync(string userId, CreateCvDto dto) =>
            throw new NotSupportedException();
        public Task<CvResponseDto?> UpdateAsync(int id, string userId, CreateCvDto dto) =>
            throw new NotSupportedException();
        public Task<bool> DeleteAsync(int id, string userId) => Task.FromResult(false);
    }

    /// <summary>
    /// Builds the service with a scope factory that hands out a stub
    /// <see cref="ICvService"/>, matching how production resolves the scoped
    /// service per render.
    /// </summary>
    private static (PdfService Service, StubCvService Cv) BuildService()
    {
        var stub = new StubCvService();

        var provider = new ServiceCollection()
            .AddSingleton<ICvService>(stub)
            .BuildServiceProvider();

        var service = new PdfService(
            provider.GetRequiredService<IServiceScopeFactory>(),
            Options.Create(new PdfSettings
            {
                // Use whatever browser this machine already has, so the test does
                // not depend on PuppeteerSharp having downloaded its own copy.
                ExecutablePath = RequiresChromeFactAttribute.CandidateExecutables()
                    .FirstOrDefault(File.Exists) ?? string.Empty
            }),
            NullLogger<PdfService>.Instance);

        return (service, stub);
    }

    /// <summary>
    /// A CV the caller does not own must be refused before any browser starts,
    /// so this test never needs Chrome.
    /// </summary>
    [Fact]
    public async Task Refuses_a_cv_the_caller_does_not_own()
    {
        var (service, _) = BuildService();
        using var _ = service;

        await Assert.ThrowsAsync<PdfRenderException>(
            () => service.RenderCvPdfAsync("1", "someone-else"));
    }

    /// <summary>
    /// A non-numeric id must be refused the same way, not thrown as a
    /// FormatException that would surface as a 500.
    /// </summary>
    [Fact]
    public async Task Refuses_a_malformed_cv_id()
    {
        var (service, _) = BuildService();
        using var _ = service;

        await Assert.ThrowsAsync<PdfRenderException>(
            () => service.RenderCvPdfAsync("not-an-id", "someone-else"));
    }

/// <summary>
    /// Renders a real A4 sheet through the real exporter and checks it comes out
    /// as exactly one page at A4 size.
    ///
    /// The page under test uses the reference template's own layout rules,
    /// written to a local file, so this exercises the actual print path —
    /// launch, font wait, A4, zero margins, printBackground — without needing
    /// the SPA or a signed-in user. Skipped when no browser is installed.
    /// </summary>
    [RequiresChromeFact]
    public async Task Produces_exactly_one_A4_page()
    {
        var tempFile = Path.Combine(Path.GetTempPath(), $"cv-pdf-test-{Guid.NewGuid():N}.html");
        await File.WriteAllTextAsync(tempFile, BuildA4TemplateHtml());

        try
        {
            var (service, _) = BuildService();
            using var _ = service;

            var bytes = await service.RenderUrlAsPdfAsync(new Uri(tempFile).AbsoluteUri);

            // A real PDF starts with this header; anything else means the browser
            // returned an error page instead of the sheet.
            Assert.StartsWith("%PDF", Encoding.Latin1.GetString(bytes, 0, 4));

            Assert.Equal(1, PdfPageCountTests.CountPages(bytes));

            var box = PdfPageCountTests.ReadMediaBox(bytes);
            Assert.NotNull(box);

            // A4 is 210x297mm == 595.28x841.89pt exactly. Chrome defines it as
            // 8.27x11.7in, which lands about 0.6pt wider and taller than the
            // metric sheet, so the check is a range rather than an equality.
            // Anything outside this box would be Letter or some other size.
            Assert.InRange(box!.Value.Width, 594.0, 597.0);
            Assert.InRange(box.Value.Height, 840.0, 844.0);
        }
        finally
        {
            // This file is the test's own temp artefact; removing it touches
            // nothing the repository or the developer owns.
            File.Delete(tempFile);
        }
    }

    /// <summary>
    /// The reference template's layout rules, with a filled sample CV.
    /// The CSS is inline so the file is self-contained.
    /// </summary>
    private static string BuildA4TemplateHtml() => """
        <!doctype html>
        <html><head><meta charset="utf-8"><style>
          html,body{margin:0;padding:0;background:#fff}
          .page{width:794px;height:1123px;box-sizing:border-box;padding:36px 34px;
                display:grid;grid-template-columns:250px 1fr;column-gap:26px;
                background:#fff;color:#000;
                font-family:'Source Sans 3',Arial,sans-serif;font-size:11.5px;line-height:1.35}
          .page *{box-sizing:border-box;margin:0;padding:0}
          .name{font-size:29px;font-weight:700;line-height:1.1;color:#000}
          .job{font-size:21px;margin:4px 0 16px}
          .sec{font-size:15px;font-weight:700;padding-bottom:3px;margin:16px 0 8px;
               border-bottom:1.5px solid #000;color:#000}
          .item{margin-bottom:10px}
          .b{font-weight:700}
          .bullets{list-style:disc;padding-left:14px}
        </style></head>
        <body><div class="page">
          <aside>
            <h1 class="name">Jane Doe</h1>
            <div class="job">Software Engineer</div>
            <h2 class="sec">Summary</h2>
            <p>Engineer with experience building web applications end to end.</p>
            <h2 class="sec">Skills</h2>
            <ul class="bullets"><li>C#</li><li>TypeScript</li></ul>
          </aside>
          <main>
            <h2 class="sec">Professional Experience</h2>
            <div class="item">
              <div class="b">Software Engineer</div>
              <div>Example Corp</div>
              <div>2021 - 2023</div>
              <ul class="bullets"><li>Built and maintained a web application.</li></ul>
            </div>
          </main>
        </div></body></html>
        """;
}

/// <summary>
/// Minimal PDF page counting and A4 assertion.
///
/// Reads the page tree directly from the PDF bytes. It only has to be right
/// about the two things the export contract promises: how many pages there are,
/// and whether the sheet is A4 — both of which live in plain, uncompressed
/// MediaBox and /Count entries.
/// </summary>
public class PdfPageCountTests
{
    [Fact]
    public void Counts_pages_of_a_single_page_pdf()
    {
        // A minimal, valid one-page PDF built by hand.
        var pdf = MinimalPdf(pageCount: 1, mediaBox: "[0 0 595.28 841.89]");

        var count = CountPages(pdf);

        Assert.Equal(1, count);
    }

    [Fact]
    public void Counts_pages_of_a_multi_page_pdf()
    {
        var pdf = MinimalPdf(pageCount: 3, mediaBox: "[0 0 595.28 841.89]");

        Assert.Equal(3, CountPages(pdf));
    }

    [Fact]
    public void Detects_an_A4_media_box()
    {
        var pdf = MinimalPdf(pageCount: 1, mediaBox: "[0 0 595.28 841.89]");

        var box = ReadMediaBox(pdf);

        Assert.NotNull(box);
        // 595.28 x 841.89 pt is A4 at 72 dpi.
        Assert.Equal(595.28, box!.Value.Width, 2);
        Assert.Equal(841.89, box.Value.Height, 2);
    }

    [Fact]
    public void Detects_a_non_A4_media_box()
    {
        var pdf = MinimalPdf(pageCount: 1, mediaBox: "[0 0 612 792]");

        var box = ReadMediaBox(pdf);

        Assert.NotNull(box);
        Assert.False(Math.Abs(box!.Value.Width - 595.28) < 1 && Math.Abs(box.Value.Height - 841.89) < 1);
    }

    private static readonly System.Text.RegularExpressions.Regex PageCountPattern =
        new(@"/Type\s*/Pages[\s\S]{0,200}?/Count\s+(\d+)", System.Text.RegularExpressions.RegexOptions.Compiled);

    private static readonly System.Text.RegularExpressions.Regex MediaBoxPattern =
        new(@"/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]",
            System.Text.RegularExpressions.RegexOptions.Compiled);

    /// <summary>Page count from the /Pages node, falling back to counting /Type /Page.</summary>
    public static int CountPages(byte[] pdf)
    {
        var text = Encoding.Latin1.GetString(pdf);

        var match = PageCountPattern.Match(text);
        if (match.Success && int.TryParse(match.Groups[1].Value, out var count)) return count;

        // No /Count found: count the individual page objects instead.
        return System.Text.RegularExpressions.Regex.Matches(text, @"/Type\s*/Page[^s]").Count;
    }

    public static (double Width, double Height)? ReadMediaBox(byte[] pdf)
    {
        var text = Encoding.Latin1.GetString(pdf);
        var match = MediaBoxPattern.Match(text);
        if (!match.Success) return null;

        var left = double.Parse(match.Groups[1].Value, System.Globalization.CultureInfo.InvariantCulture);
        var bottom = double.Parse(match.Groups[2].Value, System.Globalization.CultureInfo.InvariantCulture);
        var right = double.Parse(match.Groups[3].Value, System.Globalization.CultureInfo.InvariantCulture);
        var top = double.Parse(match.Groups[4].Value, System.Globalization.CultureInfo.InvariantCulture);

        return (right - left, top - bottom);
    }

    /// <summary>
    /// Builds a structurally valid PDF with the requested page count and MediaBox.
    /// Only enough of the format is produced for the readers above to work.
    /// </summary>
    private static byte[] MinimalPdf(int pageCount, string mediaBox)
    {
        var sb = new StringBuilder();
        sb.Append("%PDF-1.4\n");

        var kids = new StringBuilder();
        for (var i = 0; i < pageCount; i++)
        {
            kids.Append($"{3 + (i * 2)} 0 R ");
        }

        var objects = new List<string>
        {
            "<< /Type /Catalog /Pages 2 0 R >>",
            $"<< /Type /Pages /Kids [{kids.ToString().Trim()}] /Count {pageCount} >>"
        };

        // Object 1 is the catalog, so page objects start at 3 and alternate
        // page/content, matching the kid references above.
        for (var i = 0; i < pageCount; i++)
        {
            var pageObj = 3 + (i * 2);
            var contentObj = pageObj + 1;
            objects.Add($"<< /Type /Page /Parent 2 0 R /MediaBox {mediaBox} /Contents {contentObj} 0 R >>");
            objects.Add($"<< /Length 44 >>\nstream\nBT /F1 24 Tf 72 700 Td (Sample CV) Tj ET\nendstream");
        }

        for (var i = 0; i < objects.Count; i++)
        {
            sb.Append($"{i + 1} 0 obj\n{objects[i]}\nendobj\n");
        }

        sb.Append("trailer\n<< /Root 1 0 R /Size ").Append(objects.Count + 1).Append(" >>\n%%EOF\n");

        return Encoding.Latin1.GetBytes(sb.ToString());
    }
}
