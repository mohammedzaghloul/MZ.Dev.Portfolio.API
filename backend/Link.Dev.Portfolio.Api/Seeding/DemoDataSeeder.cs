using Link.Dev.Portfolio.Api.Seeding;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
//  The CV entities sit in the "Portfolio" namespace while every other model is in
//  "Profilie" — a pre-existing inconsistency in the DAL, not something introduced here.
using Link.Dev.Portfolio.DAL.Model.CV;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Link.Dev.Portfolio.Api.Seeding
{
    /// <summary>
    /// Fills a demo account with content for every public section and every CV
    /// section, including cover images, so the site can be reviewed without typing
    /// sample data by hand.
    ///
    /// Cover images are generated as local SVG/PNG files under wwwroot/demo rather
    /// than hot-linked, so the portfolio renders identically offline and no external
    /// request leaks the visitor's IP to a third-party host.
    /// </summary>
    public class DemoDataSeeder
    {
        private readonly ApplicationDbContext _db;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly RoleManager<IdentityRole> _roleManager;
        private readonly DemoDataOptions _options;
        private readonly IWebHostEnvironment _environment;
        private readonly ILogger<DemoDataSeeder> _logger;

        public DemoDataSeeder(
            ApplicationDbContext db,
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager,
            IOptions<DemoDataOptions> options,
            IWebHostEnvironment environment,
            ILogger<DemoDataSeeder> logger)
        {
            _db = db;
            _userManager = userManager;
            _roleManager = roleManager;
            _options = options.Value;
            _environment = environment;
            _logger = logger;
        }

        public async Task SeedAsync(CancellationToken cancellationToken = default)
        {
            if (!_options.Enabled)
            {
                _logger.LogInformation("Demo data seeding is disabled (DemoData:Enabled = false).");
                return;
            }

            try
            {
                var user = await GetOrCreateDemoUserAsync();
                if (user == null)
                {
                    _logger.LogWarning("Demo data skipped: the demo account could not be created.");
                    return;
                }

                var existingProjects = await _db.Projects.CountAsync(p => p.UserId == user.Id, cancellationToken);

                if (existingProjects > 0 && !_options.Overwrite)
                {
                    _logger.LogInformation(
                        "Demo account {Email} already has {Count} projects; skipping (set DemoData:Overwrite to reseed).",
                        user.Email, existingProjects);
                    return;
                }

                if (_options.Overwrite)
                    await ClearDemoContentAsync(user.Id, cancellationToken);

                WriteCoverImages();

                await SeedProfileAsync(user, cancellationToken);
                await SeedProjectsAsync(user, cancellationToken);
                await SeedExperiencesAsync(user, cancellationToken);
                await SeedSkillsAsync(user, cancellationToken);
                await SeedContactAsync(user, cancellationToken);
                await SeedCvAsync(user, cancellationToken);

                await _db.SaveChangesAsync(cancellationToken);

                _logger.LogInformation(
                    "Demo content seeded for {Email}. Sign in with the configured DemoData password to explore it.",
                    user.Email);
            }
            catch (Exception ex)
            {
                // Seeding is a convenience, never a reason to fail startup.
                _logger.LogError(ex, "Demo data seeding failed; the application will continue without it.");
            }
        }

        private async Task<ApplicationUser?> GetOrCreateDemoUserAsync()
        {
            var email = _options.Email.Trim().ToLowerInvariant();

            var user = await _userManager.FindByEmailAsync(email);

            if (user is null)
            {
                user = new ApplicationUser
                {
                    UserName = _options.UserName,
                    Email = email,
                    EmailConfirmed = true,
                    IsActive = true
                };

                var created = await _userManager.CreateAsync(user, _options.Password);

                if (!created.Succeeded)
                {
                    _logger.LogError(
                        "Could not create the demo account: {Errors}",
                        string.Join("; ", created.Errors.Select(e => e.Description)));
                    return null;
                }

                _logger.LogInformation("Created demo account {Email}.", email);
            }
            else if (!user.IsActive)
            {
                // Authentication now rejects inactive accounts, so a demo account that
                // was switched off could never be signed into.
                user.IsActive = true;
                await _userManager.UpdateAsync(user);
            }

            if (!await _roleManager.RoleExistsAsync("User"))
                await _roleManager.CreateAsync(new IdentityRole("User"));

            if (!await _userManager.IsInRoleAsync(user, "User"))
                await _userManager.AddToRoleAsync(user, "User");

            // Deactivated accounts are refused at token validation, which would make
            // the seeded profile unreachable on the public showcase route.
            user.IsActive = true;
            await _userManager.UpdateAsync(user);

            return user;
        }

        private async Task ClearDemoContentAsync(string userId, CancellationToken cancellationToken)
        {
            var projects = await _db.Projects.Where(p => p.UserId == userId).ToListAsync(cancellationToken);
            _db.Projects.RemoveRange(projects);

            var experiences = await _db.Experiences.Where(e => e.UserId == userId).ToListAsync(cancellationToken);
            _db.Experiences.RemoveRange(experiences);

            var skills = await _db.Skills.Where(s => s.UserId == userId).ToListAsync(cancellationToken);
            _db.Skills.RemoveRange(skills);

            var contact = await _db.Contacts.FirstOrDefaultAsync(c => c.UserId == userId, cancellationToken);
            if (contact is not null) _db.Contacts.Remove(contact);

            var cvProfile = await _db.CvProfiles.FirstOrDefaultAsync(c => c.UserId == userId, cancellationToken);
            if (cvProfile is not null) _db.CvProfiles.Remove(cvProfile);

            await _db.SaveChangesAsync(cancellationToken);
        }

        private async Task SeedProfileAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            if (string.IsNullOrWhiteSpace(user.Title))
            {
                user.Title = "Full Stack Developer · ASP.NET Core & Angular";
            }

            if (string.IsNullOrWhiteSpace(user.About))
            {
                user.About =
                    "I build secure, scalable web applications end to end — REST APIs and data layers in " +
                    "ASP.NET Core with Entity Framework Core, and responsive interfaces in Angular. " +
                    "I care about the parts users never see: clean architecture, indexed queries, JWT " +
                    "authentication done properly, and interfaces that stay fast on a phone.";
            }

            if (string.IsNullOrWhiteSpace(user.Image))
            {
                user.Image = "/demo/avatar.svg";
            }

            user.Template = "1";

            await _userManager.UpdateAsync(user);
        }

        private async Task SeedProjectsAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            var projects = new[]
            {
                new Project
                {
                    Name        = "E-Commerce Cloud Platform",
                    Description = "A production-shaped storefront: catalogue with faceted search, a cart that " +
                                  "survives a refresh, Stripe checkout, and real-time order tracking over SignalR. " +
                                  "SQL Server queries are indexed and the API is protected with JWT plus refresh tokens.",
                    TechStack   = "ASP.NET Core · EF Core · SQL Server · Angular · Redis · Stripe · SignalR",
                    Link        = "https://mz-dev-portfolio.vercel.app",
                    GithubLink  = "https://github.com/mohammedzaghloul",
                    StartDate   = new DateTime(2025, 1, 6),
                    EndDate     = new DateTime(2025, 4, 18),
                    Image       = "/demo/project-commerce.svg"
                },
                new Project
                {
                    Name        = "Collaborative Task Manager",
                    Description = "Kanban boards with live cursors, assignment and due-date notifications, and " +
                                  "role-based access. Presence and board updates travel over a SignalR hub so " +
                                  "every open tab stays in sync without polling.",
                    TechStack   = "Angular · TypeScript · ASP.NET Core · SignalR · SQL Server",
                    Link        = "https://mz-dev-portfolio.vercel.app",
                    GithubLink  = "https://github.com/mohammedzaghloul",
                    StartDate   = new DateTime(2025, 5, 4),
                    EndDate     = new DateTime(2025, 6, 20),
                    Image       = "/demo/project-kanban.svg"
                },
                new Project
                {
                    Name        = "AI CV Builder & Parser",
                    Description = "Upload a PDF or DOCX and the parser extracts a structured CV — profile, " +
                                  "roles, education, skills — then renders it into a selectable template and " +
                                  "exports a clean PDF. Multi-page CV workspace with per-section editing.",
                    TechStack   = "Angular · .NET 10 · PdfPig · Groq · DocumentFormat.OpenXml",
                    Link        = "https://mz-dev-portfolio.vercel.app",
                    GithubLink  = "https://github.com/mohammedzaghloul",
                    StartDate   = new DateTime(2025, 7, 1),
                    EndDate     = new DateTime(2025, 9, 12),
                    Image       = "/demo/project-cv.svg"
                },
                new Project
                {
                    Name        = "Realtime Chat & Support Inbox",
                    Description = "Shared inboxes with threaded conversations, typing indicators, read receipts " +
                                  "and optimistic UI. Message delivery survives a dropped connection by " +
                                  "replaying from the last acknowledged sequence number.",
                    TechStack   = "Angular · SignalR · Redis · ASP.NET Core · PostgreSQL",
                    GithubLink  = "https://github.com/mohammedzaghloul",
                    StartDate   = new DateTime(2024, 9, 2),
                    EndDate     = new DateTime(2024, 12, 13),
                    Image       = "/demo/project-chat.svg"
                },
                new Project
                {
                    Name        = "Portfolio Builder SaaS",
                    Description = "This site. Multi-tenant portfolios with nine themes, a public showcase page, " +
                                  "a CV studio, visitor messaging and an appearance editor. Deployed on Vercel " +
                                  "and Azure with EF Core migrations applied on startup.",
                    TechStack   = "Angular 21 · ASP.NET Core · EF Core · SQL Server · JWT",
                    Link        = "https://mz-dev-portfolio.vercel.app",
                    GithubLink  = "https://github.com/mohammedzaghloul",
                    StartDate   = new DateTime(2024, 6, 3),
                    EndDate     = null,
                    Image       = "/demo/project-portfolio.svg"
                }
            };

            foreach (var project in projects)
                project.UserId = user.Id;

            await _db.Projects.AddRangeAsync(projects, cancellationToken);
        }

        private async Task SeedExperiencesAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            var experiences = new[]
            {
                new Experience
                {
                    Title       = "Full Stack Developer",
                    Company     = "Link Development",
                    StartDate   = new DateOnly(2024, 6, 1),
                    EndDate     = null,
                    Description = "Building and maintaining enterprise web applications on .NET and Angular. " +
                                  "Own features from database schema through to the UI, review code across the " +
                                  "team, and keep the REST surface authenticated and documented."
                },
                new Experience
                {
                    Title       = "Junior .NET Developer",
                    Company     = "Tech Solutions Co.",
                    StartDate   = new DateOnly(2023, 1, 16),
                    EndDate     = new DateOnly(2024, 5, 30),
                    Description = "Developed RESTful APIs, tuned SQL Server queries and stored procedures, and " +
                                  "integrated third-party payment gateways. Front-end component styling and unit " +
                                  "tests were part of the role."
                },
                new Experience
                {
                    Title       = "Freelance Web Developer",
                    Company     = "Self-employed",
                    StartDate   = new DateOnly(2022, 6, 1),
                    EndDate     = new DateOnly(2022, 12, 20),
                    Description = "Delivered small business sites and dashboards for local clients, from a fixed " +
                                  "brief to deployment, including hosting setup and a short handover session."
                }
            };

            foreach (var experience in experiences)
                experience.UserId = user.Id;

            await _db.Experiences.AddRangeAsync(experiences, cancellationToken);
        }

        private async Task SeedSkillsAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            var skills = new[]
            {
                new Skill { Name = "C# / .NET Core",          Level = 95 },
                new Skill { Name = "ASP.NET Core Web API",    Level = 93 },
                new Skill { Name = "SQL Server & EF Core",    Level = 88 },
                new Skill { Name = "Angular / TypeScript",    Level = 90 },
                new Skill { Name = "JWT Auth & Security",     Level = 85 },
                new Skill { Name = "RESTful API Design",      Level = 90 },
                new Skill { Name = "Git & CI/CD",             Level = 82 },
                new Skill { Name = "Docker & Deployment",     Level = 75 },
                new Skill { Name = "SignalR (Realtime)",      Level = 80 },
                new Skill { Name = "HTML / CSS / Responsive", Level = 88 }
            };

            foreach (var skill in skills)
                skill.UserId = user.Id;

            await _db.Skills.AddRangeAsync(skills, cancellationToken);
        }

        private async Task SeedContactAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            var existing = await _db.Contacts.FirstOrDefaultAsync(c => c.UserId == user.Id, cancellationToken);
            if (existing is not null) return;

            await _db.Contacts.AddAsync(new Contact
            {
                UserId    = user.Id,
                Email     = "mohammed@example.com",
                Github    = "https://github.com/mohammedzaghloul",
                Linkedin  = "https://linkedin.com/in/mohammedzaghloul",
                Facebook  = "https://facebook.com/mohammedzaghloul",
                Instagram = "https://instagram.com/mohammedzaghloul",
                TikTok    = "https://tiktok.com/@mohammedzaghloul"
            }, cancellationToken);
        }

        private async Task SeedCvAsync(ApplicationUser user, CancellationToken cancellationToken)
        {
            var existing = await _db.CvProfiles.FirstOrDefaultAsync(c => c.UserId == user.Id, cancellationToken);
            if (existing is not null) return;

            var profile = new CvProfile
            {
                UserId          = user.Id,
                Title           = "Curriculum Vitae",
                Slug            = "mohammed-zaghloul",
                FullName        = "Mohamed Zaghloul",
                JobTitle        = "Full Stack Developer · ASP.NET Core & Angular",
                Summary         = "Full stack developer with three years building production web applications " +
                                  "in ASP.NET Core and Angular, from secure REST APIs to responsive interfaces.",
                Email           = "mohammed@example.com",
                Phone           = "+201009901702",
                Location        = "Cairo, Egypt",
                LinkedInUrl     = "https://linkedin.com/in/mohammedzaghloul",
                GitHubUrl       = "https://github.com/mohammedzaghloul",
                PortfolioUrl    = "https://mz-dev-portfolio.vercel.app",
                Website         = "https://mz-dev-portfolio.vercel.app",
                Nationality     = "Egyptian",
                Availability    = "Open to new roles and freelance projects",
                IsPublic        = true,
                TemplateKey     = "modern",
                About           = "I work across the whole stack. On the back end that means modelling data " +
                                  "properly, keeping queries indexed and shaping APIs that stay predictable as " +
                                  "the product grows. On the front end it means interfaces that load fast, " +
                                  "behave correctly on a phone, and do not need a rewrite to extend.",
                Profile         = "Backend: C#, .NET 10, ASP.NET Core, EF Core, SQL Server, Redis.\n" +
                                  "Frontend: Angular, TypeScript, RxJS, modern CSS.\n" +
                                  "Also: Docker, CI/CD, JWT authentication, SignalR.",
                Declaration     = "I confirm the details above are accurate and available on request."
            };

            profile.Experiences.Add(new CvExperience { Text = "Full Stack Developer — Link Development (Jun 2024 – Present)" });
            profile.Experiences.Add(new CvExperience { Text = "Junior .NET Developer — Tech Solutions Co. (Jan 2023 – May 2024)" });
            profile.Experiences.Add(new CvExperience { Text = "Freelance Web Developer — Self-employed (Jun 2022 – Dec 2022)" });

            profile.Educations.Add(new CvEducation { Text = "BSc Computer Science — Cairo University (2019 – 2023)" });
            profile.Educations.Add(new CvEducation { Text = "Microsoft Certified: Azure Fundamentals (AZ-900)" });

            profile.Skills.Add(new CvSkill { Text = "C# / .NET Core" });
            profile.Skills.Add(new CvSkill { Text = "ASP.NET Core Web API" });
            profile.Skills.Add(new CvSkill { Text = "Angular / TypeScript" });
            profile.Skills.Add(new CvSkill { Text = "SQL Server & Entity Framework Core" });
            profile.Skills.Add(new CvSkill { Text = "JWT authentication & security" });

            profile.SoftSkills.Add(new CvSoftSkill { Text = "Clear technical writing" });
            profile.SoftSkills.Add(new CvSoftSkill { Text = "Code review & mentoring" });
            profile.SoftSkills.Add(new CvSoftSkill { Text = "Cross-functional collaboration" });

            profile.Projects.Add(new CvProject { Text = "E-Commerce Cloud Platform — ASP.NET Core, EF Core, Angular, Redis, Stripe" });
            profile.Projects.Add(new CvProject { Text = "AI CV Builder & Parser — Angular, .NET 10, PdfPig, Groq" });
            profile.Projects.Add(new CvProject { Text = "Realtime Chat & Support Inbox — Angular, SignalR, Redis" });

            profile.Certificates.Add(new CvCertificate { Text = "Microsoft Certified: Azure Fundamentals (AZ-900)" });
            profile.Certificates.Add(new CvCertificate { Text = "Meta Backend Developer Certificate" });

            profile.Courses.Add(new CvCourse { Text = "Angular Signals & Component Design" });
            profile.Courses.Add(new CvCourse { Text = "Designing REST APIs that survive production" });

            profile.Languages.Add(new CvLanguage { Text = "Arabic — Native" });
            profile.Languages.Add(new CvLanguage { Text = "English — Professional working proficiency" });

            profile.Internships.Add(new CvInternship { Text = "Software Engineering Intern — Link Development (Summer 2022)" });

            profile.Organisations.Add(new CvOrganisation { Text = "IEEE Student Branch — technical committee member" });

            profile.Publications.Add(new CvPublication { Text = "\"Row-level security patterns for multi-tenant ASP.NET Core apps\" — internal tech blog" });

            profile.References.Add(new CvReference { Text = "Available on request" });

            profile.Custom.Add(new CvCustomItem { Text = "Open-source contributions and side projects on GitHub" });

            await _db.CvProfiles.AddAsync(profile, cancellationToken);
        }

        /// <summary>
        /// Generates the demo cover images as SVG files under wwwroot/demo.
        ///
        /// Vector art rather than bitmaps keeps the repository light, scales cleanly on
        /// any display, and — unlike a hot-linked placeholder service — renders with no
        /// network round trip and no third party learning who is viewing the page.
        /// </summary>
        private void WriteCoverImages()
        {
            var demoDir = Path.Combine(_environment.ContentRootPath, "wwwroot", "demo");
            Directory.CreateDirectory(demoDir);

            var covers = new (string File, string Title, string Subtitle, string Icon)[]
            {
                ("project-commerce.svg", "E-Commerce Cloud Platform", "Catalog · Cart · Checkout", "cart"),
                ("project-kanban.svg", "Collaborative Task Manager", "Boards · Presence · Deadlines", "kanban"),
                ("project-cv.svg", "AI CV Builder & Parser", "Parse · Compose · Export", "doc"),
                ("project-chat.svg", "Realtime Support Inbox", "Threads · Receipts · Replay", "chat"),
                ("project-portfolio.svg", "Portfolio Builder", "Themes · CV Studio · SEO", "layout")
            };

            foreach (var (file, title, subtitle, icon) in covers)
            {
                var path = Path.Combine(demoDir, file);
                if (File.Exists(path)) continue;

                File.WriteAllText(path, BuildCover(title, subtitle, icon));
            }

            var avatar = Path.Combine(demoDir, "avatar.svg");
            if (!File.Exists(avatar))
                File.WriteAllText(avatar, BuildAvatar());
        }

        /// <summary>
        /// Dark, warm gradient card with a soft radial highlight — matches the site's
        /// coffee palette so the seeded content looks designed rather than placeholder.
        /// </summary>
        private static string BuildCover(string title, string subtitle, string icon) => $"""
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450" role="img" aria-label="{Escape(title)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2B1D14"/>
      <stop offset="55%" stop-color="#3E2A1C"/>
      <stop offset="100%" stop-color="#1C120C"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.78" cy="0.18" r="0.7">
      <stop offset="0%" stop-color="#D9A066" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#D9A066" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M48 0H0V48" fill="none" stroke="#F5E7D8" stroke-opacity="0.05" stroke-width="1"/>
    </pattern>
  </defs>

  <rect width="800" height="450" fill="url(#bg)"/>
  <rect width="800" height="450" fill="url(#grid)"/>
  <rect width="800" height="450" fill="url(#glow)"/>

  <g transform="translate(64 66)">
    <rect x="0" y="0" width="64" height="64" rx="18" fill="#D9A066" fill-opacity="0.14" stroke="#D9A066" stroke-opacity="0.42"/>
    {Icon(icon, 16, 14)}
    <text x="0" y="118" font-family="'Plus Jakarta Sans',Segoe UI,system-ui,sans-serif" font-size="34" font-weight="800" fill="#FBF3EA">{Escape(title)}</text>
    <text x="0" y="154" font-family="'Plus Jakarta Sans',Segoe UI,system-ui,sans-serif" font-size="18" font-weight="500" fill="#D8C3AC">{Escape(subtitle)}</text>
    <rect x="0" y="184" width="132" height="6" rx="3" fill="#D9A066" fill-opacity="0.65"/>
    <rect x="146" y="184" width="86" height="6" rx="3" fill="#F5E7D8" fill-opacity="0.16"/>
  </g>

  <g opacity="0.5">
    <rect x="452" y="238" width="284" height="16" rx="8" fill="#F5E7D8" fill-opacity="0.10"/>
    <rect x="452" y="266" width="212" height="16" rx="8" fill="#F5E7D8" fill-opacity="0.08"/>
    <rect x="452" y="294" width="248" height="16" rx="8" fill="#F5E7D8" fill-opacity="0.06"/>
    <rect x="452" y="332" width="130" height="52" rx="14" fill="#D9A066" fill-opacity="0.16"/>
    <rect x="600" y="332" width="136" height="52" rx="14" fill="#F5E7D8" fill-opacity="0.07"/>
  </g>
</svg>
""";

        private static string BuildAvatar() => """
<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240" role="img" aria-label="Profile avatar">
  <defs>
    <linearGradient id="a" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#3E2A1C"/>
      <stop offset="100%" stop-color="#1C120C"/>
    </linearGradient>
    <linearGradient id="m" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#E8B980"/>
      <stop offset="100%" stop-color="#B97A3C"/>
    </linearGradient>
  </defs>
  <rect width="240" height="240" fill="url(#a)"/>
  <circle cx="120" cy="94" r="44" fill="url(#m)"/>
  <path d="M40 232c0-44 36-70 80-70s80 26 80 70z" fill="url(#m)" fill-opacity="0.85"/>
  <text x="120" y="106" text-anchor="middle" font-family="'Plus Jakarta Sans',Segoe UI,system-ui,sans-serif" font-size="40" font-weight="800" fill="#1C120C">MZ</text>
</svg>
""";

        private static string Icon(string kind, int x, int y) => kind switch
        {
            "cart" => $"""
    <g transform="translate({x} {y})" fill="none" stroke="#E8B980" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 6h4l3.2 18.4a2 2 0 0 0 2 1.6h14.4a2 2 0 0 0 2-1.6L32 12H9"/>
      <circle cx="14" cy="31" r="2"/><circle cx="27" cy="31" r="2"/>
    </g>
""",
            "kanban" => $"""
    <g transform="translate({x} {y})" fill="none" stroke="#E8B980" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="5" width="9" height="24" rx="2"/><rect x="15" y="5" width="9" height="16" rx="2"/><rect x="27" y="5" width="9" height="20" rx="2"/>
    </g>
""",
            "doc" => $"""
    <g transform="translate({x} {y})" fill="none" stroke="#E8B980" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M10 3h12l8 8v22a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>
      <path d="M22 3v8h8M13 20h12M13 26h8"/>
    </g>
""",
            "chat" => $"""
    <g transform="translate({x} {y})" fill="none" stroke="#E8B980" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <path d="M31 15a8 8 0 0 1-8 8H13l-7 6V23a8 8 0 0 1-2-8 8 8 0 0 1 8-8h11a8 8 0 0 1 8 8z"/>
    </g>
""",
            _ => $"""
    <g transform="translate({x} {y})" fill="none" stroke="#E8B980" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="4" width="34" height="27" rx="3"/><path d="M13 37h14M20 31v6M3 12h34"/>
    </g>
"""
        };

        private static string Escape(string value) =>
            System.Security.SecurityElement.Escape(value) ?? string.Empty;
    }
}
