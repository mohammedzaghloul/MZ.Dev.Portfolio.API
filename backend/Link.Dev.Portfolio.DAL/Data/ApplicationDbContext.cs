using Link.Dev.Portfolio.DAL.Model.CV;
using Link.Dev.Profolie.DAL.Data.Configuration.ContactConfg;
using Link.Dev.Profolie.DAL.Data.Configuration.ProjectConfg;
using Link.Dev.Profolie.DAL.Data.Configuration.ProjectSkillConfg;
using Link.Dev.Profolie.DAL.Data.Configuration.SkillConfg;
using Link.Dev.Profolie.DAL.Data.Configuration.UserConfg;
using Link.Dev.Profolie.DAL.Data.Configuration.VisitorMessageConfg;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Link.Dev.Profolie.DAL.Data
{
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
    {
        public ApplicationDbContext()
        {
        }

        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> dbContext) : base(dbContext)
        { }

        public DbSet<Contact> Contacts { get; set; }
        public DbSet<Project> Projects { get; set; }
        public DbSet<ProjectSkill> ProjectSkills { get; set; }
        public DbSet<Skill> Skills { get; set; }
        public DbSet<Experience> Experiences { get; set; }
        public DbSet<VisitorMessage> VisitorMessages { get; set; }
        public DbSet<CvProfile> CvProfiles { get; set; }
        public DbSet<CvExperience> CvExperiences { get; set; }
        public DbSet<CvEducation> CvEducations { get; set; }
        public DbSet<CvSkill> CvSkills { get; set; }
        public DbSet<CvProject> CvProjects { get; set; }
        public DbSet<CvLanguage> CvLanguages { get; set; }
        public DbSet<CvCertificate> CvCertificates { get; set; }
        public DbSet<CvInternship> CvInternships { get; set; }
        public DbSet<CvCourse> CvCourses { get; set; }
        public DbSet<CvSoftSkill> CvSoftSkills { get; set; }
        public DbSet<CvOrganisation> CvOrganisations { get; set; }
        public DbSet<CvPublication> CvPublications { get; set; }
        public DbSet<CvReference> CvReferences { get; set; }
        public DbSet<CvCustomItem> CvCustomItems { get; set; }
        public DbSet<SiteSetting> SiteSettings { get; set; }

        protected override void OnModelCreating(ModelBuilder builder)
        {
            base.OnModelCreating(builder);

            // Apply all configurations
            builder.ApplyConfiguration(new ContactConfiguration());
            builder.ApplyConfiguration(new ProjectConfiguration());
            builder.ApplyConfiguration(new SkillConfiguration());
            builder.ApplyConfiguration(new ProjectSkillConfiguration());
            builder.ApplyConfiguration(new ApplicationUserConfiguration());
            builder.ApplyConfiguration(new Link.Dev.Profolie.DAL.Data.Configuration.ExperienceConfg.ExperienceConfiguration());
            builder.ApplyConfiguration(new VisitorMessageConfiguration());

            // Configure cascade deletes for CvProfile child collections
            builder.Entity<CvProfile>()
                .HasMany(c => c.Experiences)
                .WithOne(e => e.CvProfile)
                .HasForeignKey(e => e.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Educations)
                .WithOne(e => e.CvProfile)
                .HasForeignKey(e => e.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Skills)
                .WithOne(s => s.CvProfile)
                .HasForeignKey(s => s.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Projects)
                .WithOne(p => p.CvProfile)
                .HasForeignKey(p => p.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Languages)
                .WithOne(l => l.CvProfile)
                .HasForeignKey(l => l.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Certificates)
                .WithOne(ce => ce.CvProfile)
                .HasForeignKey(ce => ce.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Internships)
                .WithOne(i => i.CvProfile)
                .HasForeignKey(i => i.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Courses)
                .WithOne(co => co.CvProfile)
                .HasForeignKey(co => co.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.SoftSkills)
                .WithOne(ss => ss.CvProfile)
                .HasForeignKey(ss => ss.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Organisations)
                .WithOne(org => org.CvProfile)
                .HasForeignKey(org => org.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Publications)
                .WithOne(pub => pub.CvProfile)
                .HasForeignKey(pub => pub.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.References)
                .WithOne(r => r.CvProfile)
                .HasForeignKey(r => r.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.Entity<CvProfile>()
                .HasMany(c => c.Custom)
                .WithOne(cu => cu.CvProfile)
                .HasForeignKey(cu => cu.CvProfileId)
                .OnDelete(DeleteBehavior.Cascade);

            //  SiteSettings is a single-row table, so the service can read it without
            //  a lookup. Id stays an identity column: the service seeds the first row and
            //  reads whichever row is lowest.
            builder.Entity<SiteSetting>()
                .ToTable("SiteSettings")
                .HasKey(s => s.Id);

            builder.Entity<SiteSetting>()
                .Property(s => s.Id)
                .ValueGeneratedOnAdd();

            builder.Entity<SiteSetting>()
                .Property(s => s.VerificationMethod)
                .HasConversion<int>()
                .IsRequired();
        }
    }
}

