using System;
using System.Collections.Generic;
using System.IO;
using System.Net.Http;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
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
                throw new InvalidOperationException(
                    "This file has no readable text. If it is a scan or a photo, export a text-based PDF and try again.");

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
                    // Rebuild the page as visual lines. page.Text glues words that
                    // sit on different lines ("Developer" running into the email
                    // address below it), which then defeats every line-based rule
                    // in the parser. Grouping words by their baseline and sorting
                    // them left to right restores the document's own line breaks.
                    var words = page.GetWords().ToList();
                    if (words.Count == 0)
                    {
                        sb.AppendLine(page.Text);
                        continue;
                    }

                    var lines = words
                        .GroupBy(word => Math.Round(word.BoundingBox.Bottom, 0))
                        .OrderByDescending(group => group.Key)
                        .Select(group => string.Join(" ", group
                            .OrderBy(word => word.BoundingBox.Left)
                            .Select(word => word.Text)));

                    foreach (var line in lines)
                    {
                        sb.AppendLine(line);
                    }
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
                // No AI provider configured: read the file with the deterministic
                // parser instead. It only copies what the document actually says,
                // so import keeps working without a key and without inventing data.
                return Sanitize(ParseLocally(cvText));
            }

            if (!string.IsNullOrEmpty(groqApiKey))
            {
                try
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
                if (extractedData == null) throw new Exception("Failed to deserialize structured CV data from Groq API.");
                return Sanitize(extractedData);
                }
                catch (Exception)
                {
                    // A rejected key, an outage or a malformed model answer must not
                    // take the importer down. Fall back to reading the file itself.
                    return Sanitize(ParseLocally(cvText));
                }
            }
            else if (!string.IsNullOrEmpty(geminiApiKey))
            {
                try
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

                if (extractedData == null) throw new Exception("Failed to deserialize structured CV data from Gemini API.");
                return Sanitize(extractedData);
                }
                catch (Exception)
                {
                    return Sanitize(ParseLocally(cvText));
                }
            }
            else
            {
                return Sanitize(ParseLocally(cvText));
            }
        }

        private static readonly Regex EmailRegex =
            new Regex(@"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}", RegexOptions.Compiled);

        private static readonly Regex PhoneRegex =
            new Regex(@"(\+?\d[\d\s\-().]{7,}\d)", RegexOptions.Compiled);

        private static readonly Regex NameShapeRegex =
            new Regex(@"^[\p{L}][\p{L}\.\-' ]*$", RegexOptions.Compiled);

        private static readonly Regex BulletPrefixRegex =
            new Regex(@"^[\s•▪◦·\-–—*]+|^\d{1,2}[.)]\s+", RegexOptions.Compiled);

        private static readonly Dictionary<string, string> SectionHeadings =
            new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
            {
                ["summary"] = "summary|professional summary|profile|about me|about|objective|career objective|نبذة|نبذة عني|الملخص|ملخص",
                ["skills"] = "skills|technical skills|core skills|key skills|technologies|tech stack|tools|المهارات|المهارات التقنية|مهارات",
                ["education"] = "education|academic background|qualifications|التعليم|المؤهل العلمي|المؤهلات|الدراسة",
                ["experience"] = "experience|work experience|professional experience|employment history|employment|الخبرة|الخبرات|الخبرة العملية|الخبره",
                ["projects"] = "projects|selected projects|personal projects|selected work|المشاريع|مشاريع"
            };

        /// <summary>
        /// Reads a CV straight from its own text, with no external service.
        ///
        /// Every value here is copied from the document: the name is the first
        /// line that looks like a person's name, the email and phone come from
        /// the first address and number in the text, and the lists come from the
        /// lines that sit under a recognised heading. Nothing is inferred, and a
        /// field the document does not contain stays empty.
        /// </summary>
        private static CvExtractedDataDto ParseLocally(string cvText)
        {
            var raw = cvText ?? string.Empty;

            var lines = raw
                .Replace("\r", "\n")
                .Split('\n')
                .Select(line => Regex.Replace(line, @"[ \t]+", " ").Trim())
                .Where(line => line.Length > 0)
                .ToList();

            var data = new CvExtractedDataDto();

            var email = EmailRegex.Match(raw);
            if (email.Success) data.Email = email.Value.Trim();

            var phone = PhoneRegex.Match(raw);
            if (phone.Success) data.Phone = phone.Value.Trim();

            data.FullName = GuessName(lines);

            var buckets = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase)
            {
                ["summary"] = new List<string>(),
                ["skills"] = new List<string>(),
                ["education"] = new List<string>(),
                ["experience"] = new List<string>(),
                ["projects"] = new List<string>()
            };

            var current = string.Empty;
            foreach (var line in lines)
            {
                var heading = MatchHeading(line);
                if (heading != null)
                {
                    current = heading.Value.Key;
                    var remainder = line.Substring(heading.Value.Value).TrimStart(':', '-', '–', '—', '|', ' ').Trim();
                    if (remainder.Length > 2) buckets[current].Add(remainder);
                    continue;
                }

                if (current.Length > 0) buckets[current].Add(line);
            }

            var about = string.Join(" ", buckets["summary"]).Trim();
            if (about.Length > 1500) about = about.Substring(0, 1500).Trim();
            data.About = about.Length > 0 ? about : null;

            data.Skills = SplitSkills(buckets["skills"]);
            data.Education = TakeItems(buckets["education"]);
            data.Experience = TakeItems(buckets["experience"]);
            data.Projects = TakeItems(buckets["projects"]);

            return data;
        }

        private static KeyValuePair<string, int>? MatchHeading(string line)
        {
            var candidate = line.TrimEnd(':', ' ').Trim();
            if (candidate.Length == 0 || candidate.Length > 40) return null;
            if (candidate.Split(' ').Length > 4) return null;

            var bare = BulletPrefixRegex.Replace(candidate, string.Empty).Trim();
            if (bare.Length == 0) return null;

            foreach (var pair in SectionHeadings)
            {
                foreach (var word in pair.Value.Split('|'))
                {
                    if (string.Equals(bare, word, StringComparison.OrdinalIgnoreCase))
                        return new KeyValuePair<string, int>(pair.Key, line.Length);

                    // "Experience: Acme" or "Skills: C#, SQL" — heading plus content on one line.
                    if (bare.StartsWith(word + ":", StringComparison.OrdinalIgnoreCase) ||
                        bare.StartsWith(word + " -", StringComparison.OrdinalIgnoreCase))
                    {
                        var at = line.IndexOf(word, StringComparison.OrdinalIgnoreCase);
                        var end = at < 0 ? line.Length : Math.Min(line.Length, at + word.Length);
                        return new KeyValuePair<string, int>(pair.Key, end);
                    }
                }
            }

            return null;
        }

        private static string? GuessName(List<string> lines)
        {
            foreach (var line in lines.Take(10))
            {
                var candidate = BulletPrefixRegex.Replace(line, string.Empty).Trim();
                if (candidate.Length < 3 || candidate.Length > 60) continue;
                if (candidate.Contains('@') || candidate.Contains("http", StringComparison.OrdinalIgnoreCase)) continue;
                if (candidate.Any(char.IsDigit)) continue;
                if (candidate.Contains('|') || candidate.Contains(':')) continue;
                if (MatchHeading(candidate) != null) continue;
                if (!NameShapeRegex.IsMatch(candidate)) continue;

                var words = candidate.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (words.Length < 2 || words.Length > 4) continue;

                return candidate;
            }

            return null;
        }

        private static List<string> SplitSkills(List<string> lines)
        {
            var separators = new[] { ',', ';', '|', '•', '·', '▪', '◦' };
            var result = new List<string>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var line in lines)
            {
                foreach (var piece in line.Split(separators, StringSplitOptions.RemoveEmptyEntries))
                {
                    var skill = BulletPrefixRegex.Replace(piece, string.Empty).Trim();
                    if (skill.Length < 1 || skill.Length > 45) continue;
                    if (skill.Split(' ').Length > 5) continue;
                    if (seen.Add(skill)) result.Add(skill);
                }
            }

            return result.Take(40).ToList();
        }

        private static List<string> TakeItems(List<string> lines)
        {
            var result = new List<string>();

            foreach (var line in lines)
            {
                var item = BulletPrefixRegex.Replace(line, string.Empty).Trim();
                if (item.Length < 3) continue;
                if (result.Count > 0 && item.Length <= 2) continue;
                result.Add(item.Length > 400 ? item.Substring(0, 400).Trim() : item);
            }

            return result.Take(25).ToList();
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
