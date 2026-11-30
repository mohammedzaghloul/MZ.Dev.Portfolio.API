using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Link.Dev.Portfolio.DAL.Model.CV;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Xunit.Abstractions;

namespace Link.Dev.Portfolio.Tests.Seeding
{
    public class SeedRealMohammedZaghloulDataTest
    {
        private readonly ITestOutputHelper _output;

        public SeedRealMohammedZaghloulDataTest(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public async Task PopulateMohammedZaghloulProfileAndData()
        {
            var connectionString = "Server=.;Database=MyDatabase;Trusted_Connection=True;TrustServerCertificate=True;Encrypt=False;MultipleActiveResultSets=True;";
            var optionsBuilder = new DbContextOptionsBuilder<ApplicationDbContext>();
            optionsBuilder.UseSqlServer(connectionString);

            using var db = new ApplicationDbContext(optionsBuilder.Options);

            var user = await db.Users.FirstOrDefaultAsync(u => u.UserName == "mohammedzaghlouldev" || u.Email == "mohammedzaghlouldev@gmail.com");
            if (user == null)
            {
                user = new ApplicationUser
                {
                    Id = "ccf97419-e4af-4a23-b0c8-4144fff634b5",
                    UserName = "mohammedzaghlouldev",
                    NormalizedUserName = "MOHAMMEDZAGHLOULDEV",
                    Email = "mohammedzaghlouldev@gmail.com",
                    NormalizedEmail = "MOHAMMEDZAGHLOULDEV@GMAIL.COM",
                    EmailConfirmed = true,
                    SecurityStamp = Guid.NewGuid().ToString()
                };
                await db.Users.AddAsync(user);
            }

            // Fix any other demo user slugs that conflict
            var otherCvs = await db.CvProfiles.Where(c => c.UserId != user.Id && (c.Slug == "mohammed-zaghloul" || c.Slug == "mohammedzaghlouldev")).ToListAsync();
            foreach (var oc in otherCvs)
            {
                oc.Slug = $"demo-resume-{oc.Id}";
            }
            await db.SaveChangesAsync();

            // Set known password <E2E_PASSWORD>
            var hasher = new PasswordHasher<ApplicationUser>();
            user.PasswordHash = hasher.HashPassword(user, process.env.E2E_PASSWORD ?? '');
            user.SecurityStamp = Guid.NewGuid().ToString();

            // Profile info
            user.PhoneNumber = "+201009901702";
            user.PhoneNumberConfirmed = true;
            user.Title = "Backend Developer (.Net) | ASP.NET Core & Modern Architectures";
            user.About = "An accomplished and meticulous .NET developer, I have over a year of experience in designing, developing and deploying dynamic web applications and services. I am proficient in ASP.NET, C#, MVC and SQL Server technologies, and have a passion for delivering efficient and scalable software solutions. I am seeking to join an innovative organization where I can utilize my technical expertise in .NET development, contribute to impactful projects, and develop my skills in a collaborative environment. I believe that challenges are opportunities for growth, and I look forward to contributing to new successes with an enthusiastic team.";
            user.Image = "/avatars/mohammedzaghlouldev.jpg";
            user.ResumeUrl = "/resumes/mohammedzaghlouldev_resume.pdf";
            user.IsActive = true;
            user.Template = "1";

            // Clean previous related data
            var oldProjects = await db.Projects.Where(p => p.UserId == user.Id).ToListAsync();
            db.Projects.RemoveRange(oldProjects);

            var oldExperiences = await db.Experiences.Where(e => e.UserId == user.Id).ToListAsync();
            db.Experiences.RemoveRange(oldExperiences);

            var oldSkills = await db.Skills.Where(s => s.UserId == user.Id).ToListAsync();
            db.Skills.RemoveRange(oldSkills);

            var oldContact = await db.Contacts.FirstOrDefaultAsync(c => c.UserId == user.Id);
            if (oldContact != null) db.Contacts.Remove(oldContact);

            var oldCvProfiles = await db.CvProfiles.Where(c => c.UserId == user.Id).ToListAsync();
            db.CvProfiles.RemoveRange(oldCvProfiles);

            await db.SaveChangesAsync();

            // 1. Add Contact
            var contact = new Contact
            {
                UserId = user.Id,
                Email = "mohammedzaghlouldev@gmail.com",
                Github = "https://github.com/mohammedzaghloul",
                Linkedin = "https://linkedin.com/in/mohamed-zaghloul-554607268",
                Facebook = "https://facebook.com",
                Instagram = "",
                TikTok = ""
            };
            await db.Contacts.AddAsync(contact);

            // 2. Add Experiences
            var expList = new[]
            {
                new Experience
                {
                    UserId = user.Id,
                    Title = ".NET Backend Developer (Freelance)",
                    Company = "Remote & Self-Employed",
                    StartDate = new DateOnly(2024, 5, 1),
                    EndDate = null,
                    Description = "Designing and building high-performance RESTful Web APIs using ASP.NET Core and Entity Framework Core. Implementing Clean Architecture, CQRS, generic repository patterns, JWT authentication with role-based access control (RBAC), and SQL Server database schema design and optimization."
                },
                new Experience
                {
                    UserId = user.Id,
                    Title = ".Net Web Developer Intern",
                    Company = "DEPI - Digital Egypt Pioneers Program (MCIT)",
                    StartDate = new DateOnly(2024, 4, 1),
                    EndDate = new DateOnly(2024, 10, 31),
                    Description = "Graduated with official certificate from the Ministry of Communications and Information Technology (MCIT). Mastered C# OOP, ASP.NET Core API & MVC, Entity Framework Core, LINQ, SQL Server, Software Design Patterns, SOLID Principles, and Clean Architecture. Completed comprehensive full-stack capstone projects. [CERTIFICATE:/uploads/depi_net_cert.jpg]"
                },
                new Experience
                {
                    UserId = user.Id,
                    Title = "Web Designer Trainee (Score: 94%)",
                    Company = "National Telecommunication Institute (NTI) & ITIDA",
                    StartDate = new DateOnly(2025, 8, 10),
                    EndDate = new DateOnly(2025, 9, 4),
                    Description = "Completed intensive 120-hour summer training course (90 technical hours, 30 freelancing hours) with a 94% score (Student ID: 191529). Covered responsive web design, modern CSS/Bootstrap, JavaScript, web accessibility, and professional freelance delivery. [CERTIFICATE:/uploads/nti_web_cert.jpg]"
                },
                new Experience
                {
                    UserId = user.Id,
                    Title = "Business English Track",
                    Company = "Berlitz Egypt & DEPI (MCIT)",
                    StartDate = new DateOnly(2024, 4, 1),
                    EndDate = new DateOnly(2024, 10, 31),
                    Description = "Completed corporate-level business communication and professional English track delivered by Berlitz Egypt under the Digital Egypt Pioneers Program. [CERTIFICATE:/uploads/berlitz_english_cert.pdf]"
                }
            };
            await db.Experiences.AddRangeAsync(expList);

            // 3. Add Real Projects with Authentic Screenshots and GitHub Links
            var projectList = new[]
            {
                new Project
                {
                    UserId = user.Id,
                    Name = "E-Commerce API & MVC Platform",
                    Description = "A scalable, production-grade E-Commerce platform built with ASP.NET Core & MVC. Features complete product catalog with faceted search, persistent shopping cart, customer wishlist, Stripe payment gateway, and role-based access control (RBAC). Designed using generic repository and Unit of Work patterns for clean data access and separation of concerns.",
                    TechStack = "C# · ASP.NET Core Web API · ASP.NET Core MVC · Entity Framework Core · SQL Server · JWT · Stripe · Swagger",
                    Link = "https://github.com/mohammedzaghloul/E_Commerce",
                    GithubLink = "https://github.com/mohammedzaghloul/E_Commerce",
                    StartDate = new DateTime(2024, 5, 1),
                    EndDate = new DateTime(2024, 9, 1),
                    Image = "/projects/eco-storefront-home.png",
                    Images = "/projects/eco-storefront-home.png,/projects/eco-admin-dashboard.png,/projects/eco-shop-catalog.png,/projects/eco-admin-landing-builder.png,/projects/eco-admin-orders.png,/projects/eco-admin-products.png,/projects/eco-product-details.png,/projects/eco-basket-cart.png,/projects/eco-swagger-api.png"
                },
                new Project
                {
                    UserId = user.Id,
                    Name = "Enterprise Dynamic Portfolio & ATS CV Platform",
                    Description = "Multi-tenant developer portfolio showcase and ATS-friendly CV builder platform. Features dark/light themes, bilingual support (English & Arabic with full RTL), interactive project media galleries, verified certificate viewer modals, visitor messaging, and real-time A4 PDF resume generation with Chromium.",
                    TechStack = "ASP.NET Core · Angular 19 · Entity Framework Core · SQL Server · JWT · TailwindCSS · PdfPig",
                    Link = "http://localhost:4200/portfolio/mohammedzaghlouldev",
                    GithubLink = "https://github.com/mohammedzaghloul/MZ.Dev.Portfolio.API",
                    StartDate = new DateTime(2024, 10, 1),
                    EndDate = null,
                    Image = "/projects/portfolio-dashboard-analytics.png",
                    Images = "/projects/portfolio-dashboard-analytics.png,/projects/portfolio-ats-builder.png,/projects/portfolio-templates-selection.png,/projects/portfolio-my-cvs.png,/projects/portfolio-public-arabic.png,/projects/portfolio-public-english.png"
                },
                new Project
                {
                    UserId = user.Id,
                    Name = "School Management System",
                    Description = "Comprehensive School Management platform built with ASP.NET Core Web API and Angular. Streamlines student enrollment, course registration, attendance tracking, teacher assignments, gradebooks, and administrative reporting with role-based access control (Admin, Teacher, Student).",
                    TechStack = "C# · ASP.NET Core Web API · Angular · TypeScript · Entity Framework Core · SQL Server · JWT · Clean Architecture",
                    Link = "https://github.com/mohammedzaghloul/SchoolManagementSystem.API",
                    GithubLink = "https://github.com/mohammedzaghloul/SchoolManagementSystem.API",
                    StartDate = new DateTime(2024, 7, 1),
                    EndDate = new DateTime(2024, 10, 15),
                    Image = "/projects/school-admin-dashboard.png",
                    Images = "/projects/school-admin-dashboard.png,/projects/school-teacher-dashboard.png,/projects/school-student-dashboard.png,/projects/school-parent-dashboard.png,/projects/school-admin-students.png,/projects/school-teacher-qr.png,/projects/school-management-system-live.png"
                },
                new Project
                {
                    UserId = user.Id,
                    Name = "AqarPlatform - Real Estate System",
                    Description = "Enterprise Real Estate Management platform designed following Clean Architecture and CQRS patterns. Features real-time property listings, advanced multi-criteria spatial search, inquiry messaging, and a real-time SignalR chat system between property owners and clients.",
                    TechStack = "C# · .NET 8 · ASP.NET Core · Clean Architecture · CQRS · SignalR · SQL Server · EF Core",
                    Link = "https://github.com/mohammedzaghloul/MZ.AqarPlatform",
                    GithubLink = "https://github.com/mohammedzaghloul/MZ.AqarPlatform",
                    StartDate = new DateTime(2024, 3, 1),
                    EndDate = new DateTime(2024, 6, 1),
                    Image = "/projects/aqar-platform-swagger.png",
                    Images = "/projects/aqar-platform-swagger.png"
                },
                new Project
                {
                    UserId = user.Id,
                    Name = "Library Management System",
                    Description = "A comprehensive Library Management desktop and service solution utilizing C#, .NET Framework, and high-performance ADO.Net for direct database interaction with SQL Server. Streamlines library operations including user management, book cataloging, borrowing and return lifecycles, and analytical reporting.",
                    TechStack = "C# · .NET Framework · ADO.Net · SQL Server · LINQ · Desktop / Web UI",
                    Link = "https://github.com/mohammedzaghloul/Library",
                    GithubLink = "https://github.com/mohammedzaghloul/Library",
                    StartDate = new DateTime(2024, 1, 10),
                    EndDate = new DateTime(2024, 4, 1),
                    Image = "/projects/library-system.svg",
                    Images = "/projects/library-system.svg"
                }
            };
            await db.Projects.AddRangeAsync(projectList);

            // 4. Add Skills
            var skills = new (string Name, int Level)[]
            {
                ("C#", 100),
                ("ASP.NET Core Web API", 100),
                ("ASP.NET Core MVC", 95),
                ("Entity Framework Core", 95),
                ("SQL Server & T-SQL", 95),
                ("ADO.Net & LINQ", 95),
                ("Clean Architecture & CQRS", 90),
                ("RESTful APIs", 95),
                ("JWT Authentication & RBAC", 95),
                ("Git & GitHub", 90),
                ("JavaScript & TypeScript", 85),
                ("Angular", 80),
                ("HTML5, CSS3 & Bootstrap", 90),
                ("OOP & Design Patterns", 95),
                ("Problem-Solving & Optimization", 95)
            };
            foreach (var (name, level) in skills)
            {
                await db.Skills.AddAsync(new Skill
                {
                    UserId = user.Id,
                    Name = name,
                    Level = level
                });
            }

            // 5. Add CvProfile
            var cv = new CvProfile
            {
                UserId = user.Id,
                Title = "Mohammed Zaghloul - Resume",
                Slug = "mohammed-zaghloul",
                FullName = "Mohammed Zaghloul Alorabi",
                JobTitle = "Backend Developer (.Net)",
                Summary = "An accomplished and meticulous .NET developer, I have over a year of experience in designing, developing and deploying dynamic web applications and services. I am proficient in ASP.NET, C#, MVC and SQL Server technologies, and have a passion for delivering efficient and scalable software solutions. I am seeking to join an innovative organization where I can utilize my technical expertise in .NET development, contribute to impactful projects, and develop my skills in a collaborative environment.",
                Email = "mohammedzaghlouldev@gmail.com",
                Phone = "01009901702",
                Location = "Mansoura, Egypt",
                LinkedInUrl = "https://linkedin.com/in/mohamed-zaghloul-554607268",
                GitHubUrl = "https://github.com/mohammedzaghloul",
                PortfolioUrl = "http://localhost:4200/portfolio/mohammedzaghlouldev",
                Website = "https://github.com/mohammedzaghloul",
                TemplateKey = "classic-ats",
                IsPublic = true,
                Nationality = "Egyptian",
                Availability = "Available Immediately",
                About = "Seeking to join an innovative organization where I can utilize my technical expertise in .NET development, contribute to impactful projects, and develop my skills in a collaborative environment. I believe that challenges are opportunities for growth, and I look forward to contributing to new successes with an enthusiastic team.",
                Declaration = "I hereby declare that all the information provided above is true and authentic."
            };

            // CV child collections
            cv.Educations.Add(new CvEducation { Text = "Bachelor’s degree in computer science from Misr Higher Institute for Commerce & Computers" });

            cv.Internships.Add(new CvInternship { Text = "DEPI \"Digital Egypt Pioneers Initiative\", .NET Web Development (April to October 2024)" });
            cv.Internships.Add(new CvInternship { Text = "NTI & ITIDA Summer Training Course — Web Designer (Score: 94%, 120 Hours)" });

            cv.Experiences.Add(new CvExperience { Text = ".NET Backend Developer — Freelance & Software Solutions (2024 – Present)" });
            cv.Experiences.Add(new CvExperience { Text = "Backend .NET Trainee — Digital Egypt Pioneers Program (DEPI), MCIT (April 2024 – October 2024)" });
            cv.Experiences.Add(new CvExperience { Text = "Web Designer Summer Trainee — National Telecommunication Institute (NTI) (August 2025 – September 2025)" });

            cv.Projects.Add(new CvProject { Text = "E-Commerce API & MVC: Scalable E-Commerce API with .NET, JWT authentication, generic repository pattern, Stripe payment gateway, Wishlist, and role-based access control." });
            cv.Projects.Add(new CvProject { Text = "Library Management System: C#, .NET Framework, ADO.Net, SQL Server. Streamlined library operations, user management, book cataloging, borrowing/returns, and reporting." });
            cv.Projects.Add(new CvProject { Text = "Dynamic Portfolio & ATS CV Platform: ASP.NET Core, Angular 19, EF Core, SQL Server, JWT authentication, multi-language ATS resume generation." });

            cv.Skills.Add(new CvSkill { Text = "Languages: C#, JavaScript" });
            cv.Skills.Add(new CvSkill { Text = "Frameworks: ASP.NET Core API & MVC, .NET Framework, Entity Framework Core, LINQ, ADO.Net" });
            cv.Skills.Add(new CvSkill { Text = "Databases: SQL Server, MySQL" });
            cv.Skills.Add(new CvSkill { Text = "Web Technologies: HTML, CSS, Bootstrap, RESTful APIs, AJAX, jQuery" });
            cv.Skills.Add(new CvSkill { Text = "Core Skills: OOP, Clean Architecture, CQRS Pattern, Design Patterns, SOLID Principles, JWT, RBAC" });
            cv.Skills.Add(new CvSkill { Text = "Tools: Visual Studio, Git, GitHub, Postman, Swagger" });

            cv.SoftSkills.Add(new CvSoftSkill { Text = "Problem-Solving" });
            cv.SoftSkills.Add(new CvSoftSkill { Text = "Attention to Details" });
            cv.SoftSkills.Add(new CvSoftSkill { Text = "Team Collaboration" });
            cv.SoftSkills.Add(new CvSoftSkill { Text = "Time Management" });
            cv.SoftSkills.Add(new CvSoftSkill { Text = "Continuous Learning" });

            cv.Certificates.Add(new CvCertificate { Text = "Digital Egypt Pioneers Program (DEPI) — .Net Web Developer (MCIT, April to October 2024)" });
            cv.Certificates.Add(new CvCertificate { Text = "NTI & ITIDA Summer Training — Web Designer (Score: 94%, 120 Hours, Student ID: 191529)" });
            cv.Certificates.Add(new CvCertificate { Text = "Berlitz Egypt — Business English Track (DEPI / MCIT, April to October 2024)" });

            cv.Languages.Add(new CvLanguage { Text = "Arabic (Native)" });
            cv.Languages.Add(new CvLanguage { Text = "English (Professional Working Proficiency - Berlitz Certified)" });

            cv.References.Add(new CvReference { Text = "Available upon request" });

            await db.CvProfiles.AddAsync(cv);

            await db.SaveChangesAsync();

            _output.WriteLine($"Successfully populated mohammedzaghlouldev data in MyDatabase! UserId: {user.Id}");
        }
    }
}
