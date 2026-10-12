using System.Text.Json;
using ModelContextProtocol.Protocol;

namespace Link.Dev.Portfolio.Mcp.Infrastructure;

/// <summary>
/// Wraps a payload as MCP tool text.
///
/// The return type matters more than it looks. A tool method that returns a
/// bare <c>string</c> has its value JSON-serialised on the way out, so a JSON
/// document reaches the model as one long escaped string literal — readable by
/// a parser, unreadable by a person and wasteful of context. Returning the
/// content block directly is what puts the document on the wire as written.
/// </summary>
public static class ToolResult
{
    /// <summary>
    /// camelCase, like the API itself.
    ///
    /// The portfolio API serialises with <see cref="JsonSerializerDefaults.Web"/>, and a
    /// tool result that came back as <c>FullName</c> while the API says
    /// <c>fullName</c> reads as two different vocabularies to whoever reads it.
    /// </summary>
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true
    };

    public static TextContentBlock From(object payload) => new()
    {
        Text = JsonSerializer.Serialize(payload, Options)
    };

    /// <summary>An already-serialised JSON document, passed through untouched.</summary>
    public static TextContentBlock Raw(string json) => new() { Text = json };
}
