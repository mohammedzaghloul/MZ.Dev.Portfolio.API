using System.Net;
using System.Text;
using Link.Dev.Profolie.BLL.Dto.CvDto;
using Link.Dev.Profolie.BLL.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Link.Dev.Portfolio.Tests.Cv;

/// <summary>
/// Tests for resume import.
///
/// Every test here runs against a fake HTTP handler that returns a canned AI
/// response. No test contacts Groq or Gemini, and no API key is required or
/// read — the suite must pass on a machine that has no AI provider configured.
/// </summary>
public class CvParserServiceTests
{
    /// <summary>A handler that returns one fixed body and records the request.</summary>
    private sealed class StubAiHandler(HttpStatusCode status, string body) : HttpMessageHandler
    {
        public string? LastRequestBody { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(
            HttpRequestMessage request,
            CancellationToken cancellationToken)
        {
            LastRequestBody = request.Content is null
                ? null
                : await request.Content.ReadAsStringAsync(cancellationToken);

            return new HttpResponseMessage(status)
            {
                Content = new StringContent(body, Encoding.UTF8, "application/json")
            };
        }
    }

    private static IConfiguration ConfigWithGroqKey() =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                // A placeholder, not a credential. The handler never leaves the process.
                ["Groq:ApiKey"] = "test-key-not-a-real-credential"
            })
            .Build();

    private static IHttpClientFactory Factory(HttpMessageHandler handler)
    {
        return new SingleHandlerFactory(handler);
    }

    private sealed class SingleHandlerFactory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private static IFormFile TxtFile(string content, string name = "cv.txt") =>
        new FormFile(new MemoryStream(Encoding.UTF8.GetBytes(content)), 0, content.Length, "file", name);

    /// <summary>Wraps a Groq-shaped completion response around the given JSON.</summary>
    private static string GroqResponse(string innerJson) =>
        "{\"choices\":[{\"message\":{\"content\":" + JsonString(innerJson) + "}}]}";

    private static string JsonString(string value) =>
        System.Text.Json.JsonSerializer.Serialize(value);

    private static async Task<CvExtractedDataDto> Parse(string cvText, string aiJson)
    {
        var handler = new StubAiHandler(HttpStatusCode.OK, GroqResponse(aiJson));
        var service = new CvParserService(ConfigWithGroqKey(), Factory(handler));
        return await service.ParseCvAsync(TxtFile(cvText));
    }

    [Fact]
    public async Task Leaves_a_missing_date_empty_rather_than_filling_it_in()
    {
        // The model replied with a guess ("2020 - Present") for a job that never
        // stated an end date. Nothing in the source text says 2020.
        var result = await Parse(
            "Jane Doe\nSoftware Engineer",
            """
            {
              "fullName": "Jane Doe",
              "email": "jane@example.com",
              "phone": "",
              "about": "",
              "skills": ["C#"],
              "education": [],
              "experience": ["Software Engineer | Example Corp | 2020 - Present | N/A"],
              "projects": []
            }
            """);

        Assert.Equal("Jane Doe", result.FullName);
        Assert.Equal("jane@example.com", result.Email);

        // The placeholders the model used to stand in for "not stated" are
        // removed, so the editor shows an empty field rather than the literal "N/A".
        Assert.Null(result.Phone);
        Assert.Null(result.About);
    }

    [Fact]
    public async Task Removes_a_fully_blank_record()
    {
        var result = await Parse(
            "Jane Doe",
            """
            {
              "fullName": "Jane Doe",
              "email": "",
              "phone": "",
              "about": "",
              "skills": ["C#", "", "   ", "N/A"],
              "education": [""],
              "experience": ["Real Entry", "N/A", "  "],
              "projects": []
            }
            """);

        Assert.Equal(new[] { "C#" }, result.Skills);
        Assert.Empty(result.Education);
        Assert.Equal(new[] { "Real Entry" }, result.Experience);
    }

    [Fact]
    public async Task Keeps_text_the_model_actually_extracted()
    {
        var result = await Parse(
            "Jane Doe, Cambridge",
            """
            {
              "fullName": "Jane Doe",
              "email": "jane@example.com",
              "phone": "+44 20 7946 0000",
              "about": "Engineer focused on data tooling.",
              "skills": ["Python", "SQL"],
              "education": ["MSc Cambridge"],
              "experience": ["Engineer | Acme | 2021 | London"],
              "projects": []
            }
            """);

        Assert.Equal("Engineer focused on data tooling.", result.About);
        Assert.Equal("+44 20 7946 0000", result.Phone);
        Assert.Equal(new[] { "Python", "SQL" }, result.Skills);
        Assert.Equal(new[] { "Engineer | Acme | 2021 | London" }, result.Experience);
    }

    [Fact]
    public async Task Prompt_forbids_inventing_and_asking_for_empty_strings()
    {
        var handler = new StubAiHandler(HttpStatusCode.OK, GroqResponse("{}"));
        var service = new CvParserService(ConfigWithGroqKey(), Factory(handler));

        await service.ParseCvAsync(TxtFile("Jane Doe, engineer."));

        var sent = handler.LastRequestBody ?? string.Empty;

        // The prompt is the only thing standing between a language model and a
        // confident, wrong CV, so its wording is part of the contract.
        Assert.Contains("NEVER invent", sent);
        Assert.Contains("EMPTY STRING", sent);
        Assert.DoesNotContain("synthesize a compelling", sent);
    }
}