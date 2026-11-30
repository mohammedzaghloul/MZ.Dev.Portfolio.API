using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Linq;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Link.Dev.Profolie.BLL.Dto.CvDto;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using UglyToad.PdfPig;
using DocumentFormat.OpenXml.Packaging;

namespace Link.Dev.Profolie.BLL.Services
{
    public class CvParserService : ICvParserService
    {
        private readonly IConfiguration _configuration;
        private readonly IHttpClientFactory _httpClientFactory;

        public CvParserService(IConfiguration configuration, IHttpClientFactory httpClientFactory)
        {
            _configuration = configuration;
            _httpClientFactory = httpClientFactory;
        }

        public async Task<CvExtractedDataDto> ParseCvAsync(IFormFile file)
        {
            if (file == null || file.Length == 0)
                throw new ArgumentException("Please upload a valid CV file.");

            // 1. Extract text from PDF/DOCX
            string cvText = await ExtractTextFromFile(file);

            if (string.IsNullOrWhiteSpace(cvText))
                throw new Exception("Unable to extract text content from the uploaded file.");

            // 2. Send text to AI / Gemini API
            var extractedData = await ExtractDataWithAi(cvText);

            // 3. Return structured data
            return extractedData;
        }

        private async Task<string> ExtractTextFromFile(IFormFile file)
        {
            var extension = Path.GetExtension(file.FileName).ToLower();
            using var stream = file.OpenReadStream();

            if (extension == ".pdf")
            {
                using var document = PdfDocument.Open(stream);
                var sb = new StringBuilder();
                foreach (var page in document.GetPages())
                {
                    sb.AppendLine(page.Text);
                }
                return sb.ToString();
            }
            else if (extension == ".docx")
            {
                using var wordDoc = WordprocessingDocument.Open(stream, false);
                var body = wordDoc.MainDocumentPart?.Document?.Body;
                return body?.InnerText ?? "";
            }
            else if (extension == ".doc")
            {
                throw new NotSupportedException("Legacy .doc format is not supported. Please upload a PDF or DOCX file.");
            }
            else
            {
                // Fallback for simple text files (.txt)
                using var reader = new StreamReader(stream);
                return await reader.ReadToEndAsync();
            }
        }

        private async Task<CvExtractedDataDto> ExtractDataWithAi(string cvText)
        {
            var groqApiKey = _configuration["Groq:ApiKey"];
            var geminiApiKey = _configuration["Gemini:ApiKey"];

            if (string.IsNullOrEmpty(groqApiKey) && string.IsNullOrEmpty(geminiApiKey))
            {
                // No provider is configured. Returning fabricated sample data here
                // would put a made-up person in front of the user as if it had
                // been read from their file, which is exactly what the importer
                // promises never to do. Fail loudly instead.
                throw new InvalidOperationException(
                    "No AI provider is configured. Set Groq:ApiKey or Gemini:ApiKey to enable resume import.");
            }

            if (!string.IsNullOrEmpty(groqApiKey))
            {
                var client = _httpClientFactory.CreateClient();
                var requestUrl = "https://api.groq.com/openai/v1/chat/completions";

                #region prompt
                var prompt = $@"You are an expert resume/CV parser. Extract the CV text below into structured JSON.

ABSOLUTE RULES - these are not stylistic preferences, follow them exactly:
1. NEVER invent, guess, infer, complete or extrapolate any value. Only copy text that literally appears in the CV.
2. If a date, location, company, school, job title, phone number or any other field is not present in the CV, return an EMPTY STRING for that field. Do not write ""Present"", ""Current"", ""Unknown"", ""N/A"" or a guess.
3. Do not convert partial dates into full ranges. ""2019"" stays ""2019"". Do not add a start date to a job that only shows an end date.
4. Do not infer a country or city from a company name, a university name or a phone number.
5. For the 'about' field, COPY the summary text if the CV has one. If the CV has no summary, return an EMPTY STRING. Never write or synthesize a biography.
6. Never merge two separate entries into one, and never split one entry into two.
7. Do not include a record in a list array unless the CV actually contains that record.
8. Preserve the original language of the CV. Do not translate.

The response MUST be a valid JSON object matching this schema. Empty strings mean ""not stated in the CV"":
{{
  ""fullName"": ""Candidate's full name, or empty string"",
  ""email"": ""Candidate's email address, or empty string"",
  ""phone"": ""Candidate's phone number, or empty string"",
  ""about"": ""The candidate's own summary text copied verbatim, or empty string"",
  ""skills"": [""string""],
  ""education"": [""string""],
  ""experience"": [""string""],
  ""projects"": [""string""]
}}

CV Text:
{cvText}";

                #endregion
                var requestBody = new
                {
                    model = "llama-3.3-70b-versatile",
                    messages = new[]
                    {
                        new { role = "user", content = prompt }
                    },
                    response_format = new { type = "json_object" }
                };

                var requestMessage = new HttpRequestMessage(HttpMethod.Post, requestUrl);
                requestMessage.Headers.Add("Authorization", $"Bearer {groqApiKey}");
                requestMessage.Content = new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");

                var response = await client.SendAsync(requestMessage);
                if (!response.IsSuccessStatusCode)
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    throw new Exception($"Groq API error: {response.StatusCode} - {errorContent}");
                }

                var responseString = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(responseString);
                var contentText = doc.RootElement
                    .GetProperty("choices")[0]
                    .GetProperty("message")
                    .GetProperty("content")
                    .GetString();

                if (string.IsNullOrEmpty(contentText))
                {
                    throw new Exception("Received empty response from Groq API.");
                }

                var options = new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                };
                var extractedData = JsonSerializer.Deserialize<CvExtractedDataDto>(contentText, options);
                return Sanitize(extractedData ?? throw new Exception("Failed to deserialize structured CV data from Groq API."));
            }
            else if (!string.IsNullOrEmpty(geminiApiKey))
            {
                var client = _httpClientFactory.CreateClient();
                var requestUrl = $"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={geminiApiKey}";

                var prompt = $@"You are an expert resume/CV parser. Extract the CV text below into structured JSON.

ABSOLUTE RULES - these are not stylistic preferences, follow them exactly:
1. NEVER invent, guess, infer, complete or extrapolate any value. Only copy text that literally appears in the CV.
2. If a date, location, company, school, job title, phone number or any other field is not present in the CV, return an EMPTY STRING. Do not write ""Present"", ""Current"", ""Unknown"", ""N/A"" or a guess.
3. Do not convert partial dates into full ranges. ""2019"" stays ""2019"". Do not add a start date to a job that only shows an end date.
4. Do not infer a country or city from a company name, a university name or a phone number.
5. For the 'about' field, COPY the summary text if the CV has one. If the CV has no summary, return an EMPTY STRING. Never write or synthesize a biography.
6. Never merge two separate entries into one, and never split one entry into two.
7. Do not include a record in a list array unless the CV actually contains that record.
8. Preserve the original language of the CV. Do not translate.

The response MUST be a valid JSON object matching this schema. Empty strings mean ""not stated in the CV"".

CV Text:
{cvText}";

                var requestBody = new
                {
                    contents = new[]
                    {
                        new
                        {
                            parts = new[]
                            {
                                new { text = prompt }
                            }
                        }
                    },
                    generationConfig = new
                    {
                        responseMimeType = "application/json",
                        responseSchema = new
                        {
                            type = "OBJECT",
                            properties = new
                            {
                                fullName = new { type = "STRING" },
                                email = new { type = "STRING" },
                                phone = new { type = "STRING" },
                                about = new { type = "STRING" },
                                skills = new { type = "ARRAY", items = new { type = "STRING" } },
                                education = new { type = "ARRAY", items = new { type = "STRING" } },
                                experience = new { type = "ARRAY", items = new { type = "STRING" } },
                                projects = new { type = "ARRAY", items = new { type = "STRING" } }
                            },
                            required = new[] { "fullName", "email", "phone", "about", "skills", "education", "experience", "projects" }
                        }
                    }
                };

                var requestString = JsonSerializer.Serialize(requestBody);
                var content = new StringContent(requestString, Encoding.UTF8, "application/json");
                var response = await client.PostAsync(requestUrl, content);

                if (!response.IsSuccessStatusCode)
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    throw new Exception($"Gemini API error: {response.StatusCode} - {errorContent}");
                }

                var responseString = await response.Content.ReadAsStringAsync();
                using var doc = JsonDocument.Parse(responseString);
                
                var textResponse = doc.RootElement
                    .GetProperty("candidates")[0]
                    .GetProperty("content")
                    .GetProperty("parts")[0]
                    .GetProperty("text")
                    .GetString();

                if (string.IsNullOrEmpty(textResponse))
                {
                    throw new Exception("Received empty response from Gemini API.");
                }

                var options = new JsonSerializerOptions
                {
                    PropertyNameCaseInsensitive = true
                };
                var extractedData = JsonSerializer.Deserialize<CvExtractedDataDto>(textResponse, options);

                return extractedData ?? throw new Exception("Failed to deserialize structured CV data from Gemini API.");
            }
            else
            {
                // Unreachable: the guard at the top of this method already threw
                // when neither provider is configured. Kept explicit rather than
                // silently returning empty data.
                throw new InvalidOperationException(
                    "No AI provider is configured. Set Groq:ApiKey or Gemini:ApiKey to enable resume import.");
            }
        }

        /// <summary>
        /// Drops everything a language model may have padded in.
        ///
        /// Two rules, and neither is optional: a scalar the model returned as
        /// empty (or as a placeholder such as "N/A" or "Unknown") becomes a real
        /// null, and a list entry that carries no text at all is removed entirely.
        /// Both exist because an empty record still renders as a blank row in the
        /// editor, and a placeholder is the model guessing rather than reporting
        /// that the CV simply did not say.
        /// </summary>
        private static CvExtractedDataDto Sanitize(CvExtractedDataDto data)
        {
            var placeholders = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "", "N/A", "NA", "Unknown", "None", "Not specified", "Not available", "-", "--"
            };

            string? Scalar(string? value) =>
                value != null && !placeholders.Contains(value.Trim())
                    ? value.Trim()
                    : null;

            List<string> List(IEnumerable<string>? items) =>
                (items ?? Enumerable.Empty<string>())
                    .Select(item => item?.Trim() ?? "")
                    .Where(item => !placeholders.Contains(item))
                    .ToList();

            return new CvExtractedDataDto
            {
                FullName = Scalar(data.FullName),
                Email = Scalar(data.Email),
                Phone = Scalar(data.Phone),
                About = Scalar(data.About),
                Skills = List(data.Skills),
                Education = List(data.Education),
                Experience = List(data.Experience),
                Projects = List(data.Projects)
            };
        }

        public async Task<string> SuggestExperienceDescriptionAsync(string title, string? company)
        {
            var cleanTitle = string.IsNullOrWhiteSpace(title) ? "Software Engineer" : title.Trim();
            var orgText = string.IsNullOrWhiteSpace(company) ? "" : $" at {company.Trim()}";

            var groqApiKey = _configuration["Groq:ApiKey"];

            if (!string.IsNullOrEmpty(groqApiKey))
            {
                try
                {
                    var client = _httpClientFactory.CreateClient();
                    var requestBody = new
                    {
                        model = "llama-3.3-70b-versatile",
                        messages = new[]
                        {
                            new { role = "system", content = "You are a professional resume writer. Write 3 concise, impactful bullet points describing responsibilities and accomplishments for the specified job role. Use strong action verbs. Format each line starting with '• '. Output only the bullet points with no intro or outro." },
                            new { role = "user", content = $"Job title: {cleanTitle}{orgText}" }
                        },
                        temperature = 0.5,
                        max_tokens = 300
                    };

                    using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.groq.com/openai/v1/chat/completions");
                    request.Headers.Add("Authorization", $"Bearer {groqApiKey}");
                    request.Content = new StringContent(JsonSerializer.Serialize(requestBody), Encoding.UTF8, "application/json");

                    var response = await client.SendAsync(request);
                    if (response.IsSuccessStatusCode)
                    {
                        var json = await response.Content.ReadAsStringAsync();
                        using var doc = JsonDocument.Parse(json);
                        var text = doc.RootElement.GetProperty("choices")[0].GetProperty("message").GetProperty("content").GetString();
                        if (!string.IsNullOrWhiteSpace(text)) return text.Trim();
                    }
                }
                catch { /* fall through to fallback */ }
            }

            // High-quality contextual fallback
            var lower = cleanTitle.ToLowerInvariant();
            if (lower.Contains("front") || lower.Contains("angular") || lower.Contains("react") || lower.Contains("ui"))
            {
                return "• Designed and developed responsive, accessible web interfaces and reusable UI component libraries.\n• Collaborated with UX designers and backend engineers to translate complex workflows into intuitive user experiences.\n• Optimized front-end bundle size and rendering performance, improving page load speeds and lighthouse scores.";
            }
            if (lower.Contains("back") || lower.Contains(".net") || lower.Contains("api") || lower.Contains("c#") || lower.Contains("java") || lower.Contains("python"))
            {
                return "• Engineered robust RESTful APIs and microservices using clean architecture and modern design patterns.\n• Optimized SQL queries, indexing, and data models to handle high concurrency with low latency.\n• Integrated secure authentication, authorization, and third-party services with comprehensive automated testing.";
            }
            if (lower.Contains("lead") || lower.Contains("manager") || lower.Contains("director") || lower.Contains("head"))
            {
                return "• Directed and mentored cross-functional engineering teams, fostering best practices in code quality and agile delivery.\n• Aligned technical roadmaps with business objectives, delivering milestones on time and within scope.\n• Spearheaded system architecture improvements and eliminated technical debt across critical services.";
            }

            return "• Led key technical deliverables and collaborated closely with cross-functional teams to meet project deadlines.\n• Implemented best engineering practices, unit testing, and code review standards to ensure high reliability.\n• Identified performance bottlenecks and implemented solutions that improved operational efficiency and user satisfaction.";
        }
    }
}
