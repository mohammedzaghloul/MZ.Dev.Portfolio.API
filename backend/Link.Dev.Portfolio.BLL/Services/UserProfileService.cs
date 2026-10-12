using AutoMapper;
using Link.Dev.Profolie.BLL.Dto.UserProfileDto;
using Link.Dev.Profolie.BLL.ErrorException;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.BLL.interfaces.Upload;
using Link.Dev.Profolie.BLL.Services.Upload;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Link.Dev.Profolie.BLL.Services
{
    public class UserProfileService : IUserProfileService
    {
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IAttachmentService _attachmentService;
        private readonly IMapper _mapper;

        public UserProfileService(
            UserManager<ApplicationUser> userManager,
            IAttachmentService attachmentService,
            IMapper mapper)
        {
            _userManager = userManager;
            _attachmentService = attachmentService;
            _mapper = mapper;
        }

        public async Task<UserProfileResponse> GetByIdAsync(string userId, bool incrementViews = false)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null)
                throw new NotFoundException($"User with ID '{userId}' not found.");

            await IncrementViewsAsync(user, incrementViews);

            return _mapper.Map<UserProfileResponse>(user);
        }

        public async Task<UserProfileResponse> GetPublicByIdAsync(string userId, bool incrementViews = false)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null || !user.IsActive)
                throw new NotFoundException($"Profile '{userId}' was not found.");

            await IncrementViewsAsync(user, incrementViews);
            return _mapper.Map<UserProfileResponse>(user);
        }

        public async Task<UserProfileResponse> GetByIdentifierAsync(string identifier, bool incrementViews = false)
        {
            if (string.IsNullOrWhiteSpace(identifier))
                throw new BadRequestException("Profile identifier is required.");

            var user = await _userManager.FindByIdAsync(identifier)
                ?? await _userManager.FindByNameAsync(identifier);

            if (user == null)
            {
                //  This used to materialise the entire AspNetUsers table — every password
                //  hash and security stamp — into memory and looped over it, on an
                //  anonymously reachable endpoint. It is also an enumeration oracle: it
                //  matched loosely normalised usernames, so near-misses resolved.
                //  Restrict the fallback to exact candidates the database can filter, and
                //  require the normalised form to equal the identifier exactly.
                var normalizedIdentifier = NormalizeProfileSlug(identifier);

                user = await _userManager.Users.FirstOrDefaultAsync(u =>
                    u.UserName == identifier ||
                    u.NormalizedUserName == identifier.ToUpperInvariant());

                if (user == null && normalizedIdentifier.Length > 0)
                {
                    var candidate = await _userManager.Users
                        .Where(u => u.UserName != null)
                        .FirstOrDefaultAsync(u => u.UserName == normalizedIdentifier);

                    if (candidate is not null && NormalizeProfileSlug(candidate.UserName) == normalizedIdentifier)
                        user = candidate;
                }
            }

            if (user == null || !user.IsActive)
                throw new NotFoundException($"Profile '{identifier}' was not found.");

            await IncrementViewsAsync(user, incrementViews);
            return _mapper.Map<UserProfileResponse>(user);
        }

        public async Task<UserProfileResponse> GetDefaultAsync(bool incrementViews = false)
        {
            // Serves the showcase portfolio for /profile and /portfolio when no id is
            // supplied.
            //
            // This used to be "the first active user by primary key", which is an
            // accident of registration order rather than a choice — on a real database
            // that surfaced a stale empty account while a fully populated portfolio sat
            // right behind it. Prefer the most complete active portfolio instead, and
            // break ties by key so the result stays deterministic.
            //
            // ApplicationUser derives from IdentityUser, not ModelBase, so there is no
            // CreatedOn to order by; the project/skill counts are the only honest signal
            // of which profile is worth showcasing. The counts are aggregated in SQL, so
            // this stays a single query.
            var user = await _userManager.Users
                .Where(u => u.IsActive)
                .OrderByDescending(u => u.Projects!.Count())
                .ThenByDescending(u => u.Skills!.Count())
                .ThenByDescending(u => u.Experiences!.Count())
                .ThenBy(u => u.Id)
                .FirstOrDefaultAsync();

            if (user == null)
                throw new NotFoundException("No active profile is available.");

            await IncrementViewsAsync(user, incrementViews);
            return _mapper.Map<UserProfileResponse>(user);
        }

        public async Task<UserProfileResponse> UpdateAsync(string userId, UpdateUserProfileDto dto)
        {
            if (dto == null)
                throw new BadRequestException("Profile data cannot be null.");

            var user = await _userManager.FindByIdAsync(userId);
            if (user == null)
                throw new NotFoundException($"User with ID '{userId}' not found.");

            if (!string.IsNullOrWhiteSpace(dto.UserName))  user.UserName = dto.UserName;
            if (dto.Title != null)                         user.Title    = dto.Title;
            if (dto.About != null)                         user.About    = dto.About;
            if (!string.IsNullOrWhiteSpace(dto.Template)) user.Template = dto.Template;
            if (dto.IsActive.HasValue)                 user.IsActive = dto.IsActive.Value;

            if (dto.RemoveImage && !string.IsNullOrEmpty(user.Image))
            {
                _attachmentService.DeleteStoredUrl(user.Image);
                user.Image = null;
            }

            if (dto.ImageFile != null)
            {
                user.Image = await _attachmentService.UpdateFileAsync(
                    dto.ImageFile,
                    user.Image ?? "",
                    AttachmentService.KindAvatars,
                    user.Id,
                    new List<string> { ".jpg", ".jpeg", ".png", ".gif", ".webp" },
                    5 * 1024 * 1024);
            }

            if (dto.IntroVideoFile != null)
            {
                user.IntroVideoUrl = await _attachmentService.UpdateFileAsync(
                    dto.IntroVideoFile,
                    user.IntroVideoUrl ?? "",
                    AttachmentService.KindVideos,
                    user.Id,
                    AttachmentService.AllowedVideoExtensions,
                    AttachmentService.MaxVideoFileSize);
            }

            else if (dto.RemoveIntroVideo && !string.IsNullOrEmpty(user.IntroVideoUrl))
            {
                _attachmentService.DeleteOwnedStoredUrl(user.IntroVideoUrl, AttachmentService.KindVideos, user.Id);
                user.IntroVideoUrl = null;
            }

            if (dto.RemoveResume && !string.IsNullOrEmpty(user.ResumeUrl))
            {
                _attachmentService.DeleteStoredUrl(user.ResumeUrl);
                user.ResumeUrl = null;
            }

            if (dto.ResumeFile != null)
            {
                user.ResumeUrl = await _attachmentService.UpdateFileAsync(
                    dto.ResumeFile,
                    user.ResumeUrl ?? "",
                    AttachmentService.KindResumes,
                    user.Id,
                    new List<string> { ".pdf", ".doc", ".docx" },
                    5 * 1024 * 1024);
            }

            var result = await _userManager.UpdateAsync(user);
            if (!result.Succeeded)
            {
                var errors = string.Join(", ", result.Errors.Select(e => e.Description));
                throw new BadRequestException($"Failed to update profile: {errors}");
            }

            return _mapper.Map<UserProfileResponse>(user);
        }

        public async Task<bool> DeleteAsync(string userId)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null)
                throw new NotFoundException($"User with ID '{userId}' not found.");

            // Delete profile image if exists
            if (!string.IsNullOrEmpty(user.Image))
                _attachmentService.DeleteStoredUrl(user.Image);

            if (!string.IsNullOrEmpty(user.ResumeUrl))
                _attachmentService.DeleteStoredUrl(user.ResumeUrl);

            if (!string.IsNullOrEmpty(user.IntroVideoUrl))
                _attachmentService.DeleteOwnedStoredUrl(user.IntroVideoUrl, AttachmentService.KindVideos, user.Id);

            var result = await _userManager.DeleteAsync(user);
            return result.Succeeded;
        }

        private async Task IncrementViewsAsync(ApplicationUser user, bool incrementViews)
        {
            if (!incrementViews) return;

            //  Read-modify-write with no concurrency token, so concurrent hits silently
            //  lost increments. Let the database do the arithmetic in a single statement.
            await _userManager.Users
                .Where(u => u.Id == user.Id)
                .ExecuteUpdateAsync(setters => setters.SetProperty(u => u.Views, u => u.Views + 1));

            user.Views++;
        }

        private static string NormalizeProfileSlug(string? value)
        {
            if (string.IsNullOrWhiteSpace(value)) return string.Empty;

            return new string(value
                .Where(char.IsLetterOrDigit)
                .Select(char.ToLowerInvariant)
                .ToArray());
        }
    }
}
