using Link.Dev.Profolie.BLL.Dto;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Configuration;

namespace Link.Dev.Profolie.BLL.Services
{
    /// <summary>
    /// Reads and writes the single SiteSettings row. The value is cached because the
    /// register and login endpoints consult it on every request.
    /// </summary>
    public class SiteSettingService : ISiteSettingService
    {
        private const string CacheKey = "site-settings";
        private static readonly TimeSpan CacheDuration = TimeSpan.FromMinutes(10);

        private readonly ApplicationDbContext _db;
        private readonly IMemoryCache _cache;
        private readonly IConfiguration _configuration;

        public SiteSettingService(
            ApplicationDbContext db,
            IMemoryCache cache,
            IConfiguration configuration)
        {
            _db            = db;
            _cache         = cache;
            _configuration = configuration;
        }

        public async Task<SiteSettingResponse> GetAsync()
        {
            var setting = await LoadAsync();
            return Map(setting);
        }

        public async Task<Response<SiteSettingResponse>> UpdateAsync(UpdateSiteSettingDto dto)
        {
            //  VerificationMethod.PhoneOtp is 0, which is also `default`. The previous guard
            //  tested `value == default && !Enum.IsDefined(value)`, i.e.
            //  "is it PhoneOtp AND is PhoneOtp undefined" — always false. So an
            //  out-of-range value such as 99 was accepted and persisted, and because
            //  RegisiterAsync matches the three known values with `is` patterns, 99
            //  made both wantsPhone and wantsEmail false: every new account silently
            //  skipped verification entirely.
            if (!Enum.IsDefined(typeof(VerificationMethod), dto.VerificationMethod))
            {
                return new Response<SiteSettingResponse>
                {
                    IsSuccess = false,
                    Message   = "Unknown verification method.",
                    Errors    = new List<string> { "VerificationMethod must be EmailLink (1)." }
                };
            }

            //  Verification is the emailed confirmation link and nothing else: the code
            //  channel was removed from login and registration, so PhoneOtp and Both both
            //  describe steps that no longer happen. Rows persisted before that removal
            //  still hold those values, and GetAsync reports them as EmailLink.
            if (dto.VerificationMethod != VerificationMethod.EmailLink)
            {
                return new Response<SiteSettingResponse>
                {
                    IsSuccess = false,
                    Message   = "Only email-link verification is supported.",
                    Errors    = new List<string> { "VerificationMethod must be EmailLink (1)." }
                };
            }

            if (!string.IsNullOrWhiteSpace(dto.DefaultEmail) && !dto.DefaultEmail.Contains('@'))
            {
                return new Response<SiteSettingResponse>
                {
                    IsSuccess = false,
                    Message   = "The default email is not a valid address.",
                    Errors    = new List<string> { "DefaultEmail must be a valid email address." }
                };
            }

            //  Load a fresh tracked row for writing. Editing the cached instance meant every
            //  concurrent reader observed the change before it was committed.
            var setting = await _db.SiteSettings
                .OrderBy(s => s.Id)
                .FirstOrDefaultAsync();

            if (setting is null)
            {
                setting = new SiteSetting
                {
                    VerificationMethod = VerificationMethod.EmailLink,
                    DefaultEmail       = _configuration["EmailSettings:From"]
                };

                _db.SiteSettings.Add(setting);
            }

            setting.VerificationMethod = dto.VerificationMethod;
            setting.DefaultEmail = string.IsNullOrWhiteSpace(dto.DefaultEmail) ? null : dto.DefaultEmail.Trim();

            if (dto.AllowRegistration.HasValue)
                setting.AllowRegistration = dto.AllowRegistration.Value;

            setting.UpdatedOn = DateTime.UtcNow;

            await _db.SaveChangesAsync();

            _cache.Remove(CacheKey);

            return new Response<SiteSettingResponse>
            {
                IsSuccess = true,
                Message   = "Settings saved.",
                Errors    = new List<string>()
            };
        }

        public async Task<VerificationMethod> GetVerificationMethodAsync()
        {
            var setting = await LoadAsync();
            return setting.VerificationMethod;
        }

        public async Task<bool> GetAllowRegistrationAsync()
        {
            var setting = await LoadAsync();
            return setting.AllowRegistration;
        }

        public async Task<string?> GetDefaultEmailAsync()
        {
            var setting = await LoadAsync();
            return string.IsNullOrWhiteSpace(setting.DefaultEmail) ? null : setting.DefaultEmail.Trim();
        }

        /// <summary>
        /// Immutable cached snapshot. The cache used to hold the tracked entity itself
        /// and UpdateAsync mutated that shared instance in place *before* saving, so a
        /// concurrent reader saw uncommitted state — and if SaveChangesAsync threw the
        /// cache was never invalidated and the phantom value served for 10 minutes.
        /// Because this method gates registration, that flapped the verification
        /// requirement site-wide.
        /// </summary>
        private readonly record struct SiteSettingSnapshot(
            int Id,
            VerificationMethod VerificationMethod,
            string? DefaultEmail,
            bool AllowRegistration,
            DateTime? UpdatedOn);

        private async Task<SiteSettingSnapshot> LoadAsync(bool createIfMissing = false)
        {
            if (_cache.TryGetValue(CacheKey, out SiteSettingSnapshot cached))
                return cached;

            var setting = await _db.SiteSettings
                .AsNoTracking()
                .OrderBy(s => s.Id)
                .FirstOrDefaultAsync();

            if (setting is null && createIfMissing)
            {
                // Seed defaults so the admin page always has something to edit.
                //  Id is left to the database because SiteSettings.Id is an identity column;
                //  setting it explicitly fails with an IDENTITY_INSERT error.
                setting = new SiteSetting
                {
                    VerificationMethod = VerificationMethod.EmailLink,
                    DefaultEmail       = _configuration["EmailSettings:From"]
                };

                _db.SiteSettings.Add(setting);
                await _db.SaveChangesAsync();
            }

            var snapshot = setting is null
                ? new SiteSettingSnapshot(0, VerificationMethod.EmailLink, _configuration["EmailSettings:From"], true, null)
                : new SiteSettingSnapshot(setting.Id, setting.VerificationMethod, setting.DefaultEmail, setting.AllowRegistration, setting.UpdatedOn);

            _cache.Set(CacheKey, snapshot, CacheDuration);
            return snapshot;
        }

        private SiteSettingResponse Map(SiteSettingSnapshot setting)
        {
            var configuredFrom = _configuration["EmailSettings:From"];

            return new SiteSettingResponse
            {
                Id                        = setting.Id,
                //  Legacy PhoneOtp/Both rows are reported as EmailLink: the link is the only
                //  verification step left, so the admin page always shows the actual flow.
                VerificationMethod        = VerificationMethod.EmailLink,
                DefaultEmail              = setting.DefaultEmail,
                AllowRegistration         = setting.AllowRegistration,
                SenderEmail               = string.IsNullOrWhiteSpace(setting.DefaultEmail)
                                                ? configuredFrom
                                                : setting.DefaultEmail,
                PhoneOtpEnabled           = false,
                EmailVerificationEnabled  = true,
                UpdatedOn                 = setting.UpdatedOn
            };
        }
    }
}