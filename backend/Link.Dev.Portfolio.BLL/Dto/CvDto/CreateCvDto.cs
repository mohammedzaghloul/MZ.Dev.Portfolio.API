using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using Link.Dev.Profolie.BLL.Dto.Validation;

namespace Link.Dev.Profolie.BLL.Dto.CvDto
{
    /// <summary>
    /// A CV is edited as a draft, not written once at the end.
    ///
    /// The identity fields are therefore optional here: the editor saves on a
    /// timer, so a document with a name but no summary — or a brand new one
    /// with nothing in it yet — is a normal, expected state to save. Marking
    /// them required made every autosave of an unfinished CV fail with a 400
    /// that the editor could only report as "saving failed".
    ///
    /// Values that are present are still validated: a malformed email is
    /// rejected, an empty one is not.
    /// </summary>
    public class CreateCvDto
    {
        // Defaulted rather than nullable: the columns behind them are NOT NULL,
        // so an omitted field has to arrive as an empty string rather than a
        // null the database would refuse.
        public string Title { get; set; } = string.Empty;

        public string? Slug { get; set; }

        public string FullName { get; set; } = string.Empty;

        public string JobTitle { get; set; } = string.Empty;

        public string Summary { get; set; } = string.Empty;

        [OptionalEmail]
        public string Email { get; set; } = string.Empty;

        public string? Phone { get; set; }
        public string? Location { get; set; }
        public string? LinkedInUrl { get; set; }
        public string? GitHubUrl { get; set; }
        public string? PortfolioUrl { get; set; }
        public string TemplateKey { get; set; } = "classic";
        public bool IsPublic { get; set; }

        // Extra details
        public string? Website { get; set; }
        public string? Nationality { get; set; }
        public string? BirthDate { get; set; }
        public string? Visa { get; set; }
        public string? PassportId { get; set; }
        public string? Availability { get; set; }

        // Extra sections
        public string? Profile { get; set; }
        public string? Declaration { get; set; }
        public string? About { get; set; }
        public string? CustomSectionText { get; set; }
        public string? CustomSectionTitle { get; set; }

        public List<string> Skills { get; set; } = new();
        public List<string> Experiences { get; set; } = new();
        public List<string> Educations { get; set; } = new();
        public List<string> Projects { get; set; } = new();
        public List<string> Languages { get; set; } = new();
        public List<string> Certificates { get; set; } = new();
        public List<string> Internships { get; set; } = new();
        public List<string> Courses { get; set; } = new();
        public List<string> SoftSkills { get; set; } = new();
        public List<string> Organisations { get; set; } = new();
        public List<string> Publications { get; set; } = new();
        public List<string> References { get; set; } = new();
        public List<string> Custom { get; set; } = new();
    }
}
