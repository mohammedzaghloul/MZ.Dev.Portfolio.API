using Link.Dev.Profolie.DAL.Model;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations.Schema;

namespace Link.Dev.Portfolio.DAL.Model.CV
{
    public class CvProfile : ModelBase
    {
        [ForeignKey("ApplicationUser")]
        public string UserId { get; set; } = null!;
        public ApplicationUser User { get; set; } = null!;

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

        public virtual ICollection<CvExperience> Experiences { get; set; } = new List<CvExperience>();
        public virtual ICollection<CvEducation> Educations { get; set; } = new List<CvEducation>();
        public virtual ICollection<CvSkill> Skills { get; set; } = new List<CvSkill>();
        public virtual ICollection<CvProject> Projects { get; set; } = new List<CvProject>();

        // New child collections
        public virtual ICollection<CvLanguage> Languages { get; set; } = new List<CvLanguage>();
        public virtual ICollection<CvCertificate> Certificates { get; set; } = new List<CvCertificate>();
        public virtual ICollection<CvInternship> Internships { get; set; } = new List<CvInternship>();
        public virtual ICollection<CvCourse> Courses { get; set; } = new List<CvCourse>();
        public virtual ICollection<CvSoftSkill> SoftSkills { get; set; } = new List<CvSoftSkill>();
        public virtual ICollection<CvOrganisation> Organisations { get; set; } = new List<CvOrganisation>();
        public virtual ICollection<CvPublication> Publications { get; set; } = new List<CvPublication>();
        public virtual ICollection<CvReference> References { get; set; } = new List<CvReference>();
        public virtual ICollection<CvCustomItem> Custom { get; set; } = new List<CvCustomItem>();
    }
}
