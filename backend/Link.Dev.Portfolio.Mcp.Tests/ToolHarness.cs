using System.Text.Json;
using Link.Dev.Portfolio.Mcp.Configuration;
using Link.Dev.Portfolio.Mcp.History;
using Link.Dev.Portfolio.Mcp.Infrastructure;
using Link.Dev.Portfolio.Mcp.Services;
using Link.Dev.Portfolio.Mcp.Tools;
using Link.Dev.Portfolio.Mcp.Tests.Fakes;
using Link.Dev.Portfolio.Mcp.Validation;
using Microsoft.Extensions.Logging.Abstractions;

namespace Link.Dev.Portfolio.Mcp.Tests;

/// <summary>
/// Builds a working set of tools against a fake API.
///
/// Each test gets its own history database file, so undo state never leaks
/// between tests and no test can read or write a real database.
/// </summary>
public sealed class ToolHarness : IDisposable
{
    private readonly string _historyPath;

    public FakeSiteApiHandler Api { get; } = new();

    public ToolHarness()
    {
        // A unique file per harness: the history store is a real SQLite file and
        // must not be shared across tests.
        _historyPath = Path.Combine(
            Path.GetTempPath(),
            $"mcp-tests-{Guid.NewGuid():N}.db");

        var options = new McpOptionsForTests(
            "http://localhost:5275",
            "test-token-not-a-real-credential",
            _historyPath);

        History = new ChangeHistoryStore(options.Value, new McpLog(NullLogger<McpLog>.Instance));
        History.InitialiseAsync().GetAwaiter().GetResult();

        var http = new HttpClient(Api) { BaseAddress = options.Value.ApiBaseAddress };
        Client = new SiteApiClient(http, options.Value, new McpLog(NullLogger<McpLog>.Instance));

        Guard = new WriteGuard(new WriteRateLimiter(options.Value), History);

        Discovery = new DiscoveryTools(Client);
        CvContent = new CvContentTools(Client, Guard);
        Portfolio = new PortfolioContentTools(Client, Guard);
        Look = new LookTools(Client, Guard);
        Safety = new SafetyTools(Client, History, Guard);
    }

    public ChangeHistoryStore History { get; }
    public SiteApiClient Client { get; }
    public WriteGuard Guard { get; }
    public DiscoveryTools Discovery { get; }
    public CvContentTools CvContent { get; }
    public PortfolioContentTools Portfolio { get; }
    public LookTools Look { get; }
    public SafetyTools Safety { get; }

    /// <summary>Reads a tool result back into a JSON document.</summary>
    public static JsonElement Payload(ModelContextProtocol.Protocol.TextContentBlock block)
    {
        using var document = JsonDocument.Parse(block.Text);
        return document.RootElement.Clone();
    }

    public void Dispose()
    {
        try
        {
            if (File.Exists(_historyPath)) File.Delete(_historyPath);
        }
        catch (IOException)
        {
            // A locked file is not worth failing a test over.
        }
    }

    /// <summary>
    /// Builds options without the environment, so a test never depends on the
    /// developer's own SITE_API_* variables.
    /// </summary>
    private sealed class McpOptionsForTests
    {
        public McpOptionsForTests(string url, string token, string historyPath)
        {
            var environment = new Dictionary<string, string?>
            {
                ["SITE_API_URL"] = url,
                ["SITE_API_TOKEN"] = token,
                ["MCP_HISTORY_DB"] = historyPath,
                // High enough that the limiter is never the thing under test
                // unless a test is specifically testing the limiter.
                ["MCP_WRITE_RATE_LIMIT"] = "1000"
            };

            Value = McpOptions.FromEnvironment(environment)!;
        }

        public McpOptions Value { get; }
    }
}
