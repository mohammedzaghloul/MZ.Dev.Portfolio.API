using Microsoft.AspNetCore.Identity;
using System;
using System.Collections.Generic;
using System.Text;

namespace Link.Dev.Profolie.DAL.Model
{
    public class ApplicationUser : IdentityUser
    {
        
        public string? Title { get; set; }
        /// <summary>Legacy single-language bio, kept so older rows and clients keep working.</summary>
        public string? About { get; set; }
        /// <summary>English bio shown when the visitor reads the site in English.</summary>
        public string? AboutEn { get; set; }
        /// <summary>Arabic bio shown when the visitor reads the site in Arabic.</summary>
        public string? AboutAr { get; set; }
        public bool IsActive { get; set; }
        public string? Image { get; set; }
        public string? ResumeUrl { get; set; }
        public string? IntroVideoUrl { get; set; }
        /// <summary>
        /// Facebook user ID for accounts created via Facebook Login when no
        /// email was shared. Lets returning users sign in without re-typing email.
        /// </summary>
        public string? FacebookId { get; set; }
        public string Template { get; set; } = "1"; // 1=Nebula, 2=Ocean, 3=Minimal
        public int Views { get; set; }
        // Relations
        public virtual ICollection<Skill>? Skills { get; set; }
        public virtual ICollection<Project>? Projects { get; set; }
        public virtual ICollection<Experience>? Experiences { get; set; }

        public virtual Contact? Contact { get; set; }


    }
}
