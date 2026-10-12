using System;
using System.Collections.Generic;

namespace Link.Dev.Profolie.BLL.Dto.CvDto
{
    public class CvResponseDto
    {
        public string Id { get; set; } = null!;
        public string UserId { get; set; } = null!;
        public string Title { get; set; } = null!;
        public string Slug { get; set; } = null!;
        public string FullName { get; set; } = null!;
        public string JobTitle { get; set; } = null!;
        public string Summary { get; set; } = null!;
        public string Email { get; set; } = null!;
        public string? Phone { get; set; }
        public string? Location { get; set; }
        public string? LinkedInUrl { get; set; }
        public string? GitHubUrl { get; set; }
        public string? PortfolioUrl { get; set; }
        public string TemplateKey { get; set; } = "classic"; // classic, modern, minimal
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

        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
