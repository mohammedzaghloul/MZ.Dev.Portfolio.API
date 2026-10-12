using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using AutoMapper;
using Link.Dev.Portfolio.DAL.Model.CV;
using Link.Dev.Profolie.BLL.Dto.CvDto;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.UnitOfWorks;
using Microsoft.EntityFrameworkCore;

namespace Link.Dev.Profolie.BLL.Services
{
    public class CvService : ICvService
    {
        private readonly IUnitOfWork _unitOfWork;

        public CvService(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public async Task<IReadOnlyList<CvResponseDto>> GetMyCvsAsync(string userId)
        {
            var cvs = await _unitOfWork.Repository<CvProfile>()
                .Query()
                .Include(c => c.Experiences)
                .Include(c => c.Educations)
                .Include(c => c.Skills)
                .Include(c => c.Projects)
                .Include(c => c.Languages)
                .Include(c => c.Certificates)
                .Include(c => c.Internships)
                .Include(c => c.Courses)
                .Include(c => c.SoftSkills)
                .Include(c => c.Organisations)
                .Include(c => c.Publications)
                .Include(c => c.References)
                .Include(c => c.Custom)
                .Where(c => c.UserId == userId && !c.IsDeleted)
                .OrderByDescending(c => c.LastModifiedOn)
                .AsSplitQuery()
                .ToListAsync();

            return cvs.Select(MapToResponse).ToList();
        }

        public async Task<CvResponseDto?> GetByIdAsync(int id, string userId)
        {
            var cv = await _unitOfWork.Repository<CvProfile>()
                .Query()
                .Include(c => c.Experiences)
                .Include(c => c.Educations)
                .Include(c => c.Skills)
                .Include(c => c.Projects)
                .Include(c => c.Languages)
                .Include(c => c.Certificates)
                .Include(c => c.Internships)
                .Include(c => c.Courses)
                .Include(c => c.SoftSkills)
                .Include(c => c.Organisations)
                .Include(c => c.Publications)
                .Include(c => c.References)
                .Include(c => c.Custom)
                .AsSplitQuery()
                .FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId && !c.IsDeleted);

            if (cv == null) return null;
            return MapToResponse(cv);
        }

        public async Task<CvResponseDto?> GetBySlugPublicAsync(string slug)
        {
            var cv = await _unitOfWork.Repository<CvProfile>()
                .Query()
                .Include(c => c.Experiences)
                .Include(c => c.Educations)
                .Include(c => c.Skills)
                .Include(c => c.Projects)
                .Include(c => c.Languages)
                .Include(c => c.Certificates)
                .Include(c => c.Internships)
                .Include(c => c.Courses)
                .Include(c => c.SoftSkills)
                .Include(c => c.Organisations)
                .Include(c => c.Publications)
                .Include(c => c.References)
                .Include(c => c.Custom)
                .AsSplitQuery()
                .FirstOrDefaultAsync(c => c.Slug.ToLower() == slug.ToLower() && c.IsPublic && !c.IsDeleted);

            if (cv == null) return null;
            return MapToResponse(cv);
        }

        public async Task<CvResponseDto> CreateAsync(string userId, CreateCvDto dto)
        {
            var slug = await GenerateUniqueSlugAsync(dto.Slug ?? dto.FullName ?? dto.Title);

            var cv = new CvProfile
            {
                UserId = userId,
                Title = dto.Title,
                Slug = slug,
                // The CvProfile columns are NOT NULL. A client that sends an
                // explicit JSON null for one of these must not be able to turn
                // a draft save into a database error, so every one is
                // normalised rather than trusted.
                FullName = dto.FullName ?? string.Empty,
                JobTitle = dto.JobTitle ?? string.Empty,
                Summary = dto.Summary ?? string.Empty,
                Email = dto.Email ?? string.Empty,
                Phone = dto.Phone,
                Location = dto.Location,
                LinkedInUrl = dto.LinkedInUrl,
                GitHubUrl = dto.GitHubUrl,
                PortfolioUrl = dto.PortfolioUrl,
                TemplateKey = dto.TemplateKey,
                IsPublic = dto.IsPublic,
                CreatedOn = DateTime.UtcNow,
                LastModifiedOn = DateTime.UtcNow,

                // New scalar properties
                Website = dto.Website,
                Nationality = dto.Nationality,
                BirthDate = dto.BirthDate,
                Visa = dto.Visa,
                PassportId = dto.PassportId,
                Availability = dto.Availability,
                Profile = dto.Profile,
                Declaration = dto.Declaration,
                About = dto.About,
                CustomSectionText = dto.CustomSectionText,
                CustomSectionTitle = dto.CustomSectionTitle,

                Experiences = dto.Experiences.Select(text => new CvExperience { Text = text }).ToList(),
                Educations = dto.Educations.Select(text => new CvEducation { Text = text }).ToList(),
                Skills = dto.Skills.Select(text => new CvSkill { Text = text }).ToList(),
                Projects = dto.Projects.Select(text => new CvProject { Text = text }).ToList(),

                // New child collections
                Languages = dto.Languages.Select(text => new CvLanguage { Text = text }).ToList(),
                Certificates = dto.Certificates.Select(text => new CvCertificate { Text = text }).ToList(),
                Internships = dto.Internships.Select(text => new CvInternship { Text = text }).ToList(),
                Courses = dto.Courses.Select(text => new CvCourse { Text = text }).ToList(),
                SoftSkills = dto.SoftSkills.Select(text => new CvSoftSkill { Text = text }).ToList(),
                Organisations = dto.Organisations.Select(text => new CvOrganisation { Text = text }).ToList(),
                Publications = dto.Publications.Select(text => new CvPublication { Text = text }).ToList(),
                References = dto.References.Select(text => new CvReference { Text = text }).ToList(),
                Custom = dto.Custom.Select(text => new CvCustomItem { Text = text }).ToList()
            };

            await _unitOfWork.Repository<CvProfile>().AddAsync(cv);
            await _unitOfWork.CompleteAsync();

            return MapToResponse(cv);
        }

        public async Task<CvResponseDto?> UpdateAsync(int id, string userId, CreateCvDto dto)
        {
            var cv = await _unitOfWork.Repository<CvProfile>()
                .Query()
                .Include(c => c.Experiences)
                .Include(c => c.Educations)
                .Include(c => c.Skills)
                .Include(c => c.Projects)
                .Include(c => c.Languages)
                .Include(c => c.Certificates)
                .Include(c => c.Internships)
                .Include(c => c.Courses)
                .Include(c => c.SoftSkills)
                .Include(c => c.Organisations)
                .Include(c => c.Publications)
                .Include(c => c.References)
                .Include(c => c.Custom)
                .FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId && !c.IsDeleted);

            if (cv == null) return null;

            var slug = await GenerateUniqueSlugAsync(dto.Slug ?? dto.FullName ?? dto.Title, id);

            cv.Title = dto.Title;
            cv.Slug = slug;
            cv.FullName = dto.FullName ?? string.Empty;
            cv.JobTitle = dto.JobTitle ?? string.Empty;
            cv.Summary = dto.Summary ?? string.Empty;
            cv.Email = dto.Email ?? string.Empty;
            cv.Phone = dto.Phone;
            cv.Location = dto.Location;
            cv.LinkedInUrl = dto.LinkedInUrl;
            cv.GitHubUrl = dto.GitHubUrl;
            cv.PortfolioUrl = dto.PortfolioUrl;
            cv.TemplateKey = dto.TemplateKey;
            cv.IsPublic = dto.IsPublic;
            cv.LastModifiedOn = DateTime.UtcNow;

            // Update new scalar properties
            cv.Website = dto.Website;
            cv.Nationality = dto.Nationality;
            cv.BirthDate = dto.BirthDate;
            cv.Visa = dto.Visa;
            cv.PassportId = dto.PassportId;
            cv.Availability = dto.Availability;
            cv.Profile = dto.Profile;
            cv.Declaration = dto.Declaration;
            cv.About = dto.About;
            cv.CustomSectionText = dto.CustomSectionText;
            cv.CustomSectionTitle = dto.CustomSectionTitle;

            // Clear old children (cascade delete deletes orphans on DbContext.SaveChanges)
            cv.Experiences.Clear();
            cv.Educations.Clear();
            cv.Skills.Clear();
            cv.Projects.Clear();
            cv.Languages.Clear();
            cv.Certificates.Clear();
            cv.Internships.Clear();
            cv.Courses.Clear();
            cv.SoftSkills.Clear();
            cv.Organisations.Clear();
            cv.Publications.Clear();
            cv.References.Clear();
            cv.Custom.Clear();

            // Add new children
            foreach (var text in dto.Experiences) cv.Experiences.Add(new CvExperience { Text = text });
            foreach (var text in dto.Educations) cv.Educations.Add(new CvEducation { Text = text });
            foreach (var text in dto.Skills) cv.Skills.Add(new CvSkill { Text = text });
            foreach (var text in dto.Projects) cv.Projects.Add(new CvProject { Text = text });
            foreach (var text in dto.Languages) cv.Languages.Add(new CvLanguage { Text = text });
            foreach (var text in dto.Certificates) cv.Certificates.Add(new CvCertificate { Text = text });
            foreach (var text in dto.Internships) cv.Internships.Add(new CvInternship { Text = text });
            foreach (var text in dto.Courses) cv.Courses.Add(new CvCourse { Text = text });
            foreach (var text in dto.SoftSkills) cv.SoftSkills.Add(new CvSoftSkill { Text = text });
            foreach (var text in dto.Organisations) cv.Organisations.Add(new CvOrganisation { Text = text });
            foreach (var text in dto.Publications) cv.Publications.Add(new CvPublication { Text = text });
            foreach (var text in dto.References) cv.References.Add(new CvReference { Text = text });
            foreach (var text in dto.Custom) cv.Custom.Add(new CvCustomItem { Text = text });

            _unitOfWork.Repository<CvProfile>().Update(cv);
            await _unitOfWork.CompleteAsync();

            return MapToResponse(cv);
        }

        public async Task<bool> DeleteAsync(int id, string userId)
        {
            var cv = await _unitOfWork.Repository<CvProfile>()
                .Query()
                .FirstOrDefaultAsync(c => c.Id == id && c.UserId == userId && !c.IsDeleted);

            if (cv == null) return false;

            // Soft delete or hard delete depending on preference. Here we do hard delete because it's clean for CVs.
            await _unitOfWork.Repository<CvProfile>().DeleteAsync(cv);
            await _unitOfWork.CompleteAsync();
            return true;
        }

        private async Task<string> GenerateUniqueSlugAsync(string value, int? currentId = null)
        {
            var baseSlug = Slugify(value);

            var query = _unitOfWork.Repository<CvProfile>().Query();
            if (currentId.HasValue)
            {
                query = query.Where(c => c.Id != currentId.Value);
            }

            var existingSlugs = await query.Select(c => c.Slug).ToListAsync();
            var existingSet = new HashSet<string>(existingSlugs, StringComparer.OrdinalIgnoreCase);

            if (!existingSet.Contains(baseSlug)) return baseSlug;

            int counter = 2;
            while (existingSet.Contains($"{baseSlug}-{counter}"))
            {
                counter++;
            }
            return $"{baseSlug}-{counter}";
        }

        private string Slugify(string value)
        {
            if (string.IsNullOrWhiteSpace(value)) return "resume";
            var result = value.Trim().ToLowerInvariant();
            result = System.Text.RegularExpressions.Regex.Replace(result, @"[\s_]+", "-");
            result = System.Text.RegularExpressions.Regex.Replace(result, @"[^a-z0-9-]+", "");
            result = System.Text.RegularExpressions.Regex.Replace(result, @"-+", "-");
            result = result.Trim('-');
            return string.IsNullOrEmpty(result) ? "resume" : result;
        }

        private CvResponseDto MapToResponse(CvProfile cv)
        {
            return new CvResponseDto
            {
                Id = cv.Id.ToString(),
                UserId = cv.UserId,
                Title = cv.Title,
                Slug = cv.Slug,
                FullName = cv.FullName,
                JobTitle = cv.JobTitle,
                Summary = cv.Summary,
                Email = cv.Email,
                Phone = cv.Phone,
                Location = cv.Location,
                LinkedInUrl = cv.LinkedInUrl,
                GitHubUrl = cv.GitHubUrl,
                PortfolioUrl = cv.PortfolioUrl,
                TemplateKey = cv.TemplateKey,
                IsPublic = cv.IsPublic,

                // New scalar properties
                Website = cv.Website,
                Nationality = cv.Nationality,
                BirthDate = cv.BirthDate,
                Visa = cv.Visa,
                PassportId = cv.PassportId,
                Availability = cv.Availability,
                Profile = cv.Profile,
                Declaration = cv.Declaration,
                About = cv.About,
                CustomSectionText = cv.CustomSectionText,
                CustomSectionTitle = cv.CustomSectionTitle,

                Skills = cv.Skills.Select(s => s.Text).ToList(),
                Experiences = cv.Experiences.Select(e => e.Text).ToList(),
                Educations = cv.Educations.Select(ed => ed.Text).ToList(),
                Projects = cv.Projects.Select(p => p.Text).ToList(),

                // New collections
                Languages = cv.Languages.Select(l => l.Text).ToList(),
                Certificates = cv.Certificates.Select(c => c.Text).ToList(),
                Internships = cv.Internships.Select(i => i.Text).ToList(),
                Courses = cv.Courses.Select(c => c.Text).ToList(),
                SoftSkills = cv.SoftSkills.Select(s => s.Text).ToList(),
                Organisations = cv.Organisations.Select(o => o.Text).ToList(),
                Publications = cv.Publications.Select(p => p.Text).ToList(),
                References = cv.References.Select(r => r.Text).ToList(),
                Custom = cv.Custom.Select(cu => cu.Text).ToList(),

                CreatedAt = cv.CreatedOn,
                UpdatedAt = cv.LastModifiedOn == default ? cv.CreatedOn : cv.LastModifiedOn
            };
        }
    }
}
