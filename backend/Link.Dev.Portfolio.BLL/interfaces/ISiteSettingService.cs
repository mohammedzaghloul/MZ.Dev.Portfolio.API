using Link.Dev.Profolie.BLL.Dto;
using Link.Dev.Profolie.DAL.Model;

namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface ISiteSettingService
    {
        Task<SiteSettingResponse> GetAsync();
        Task<Response<SiteSettingResponse>> UpdateAsync(UpdateSiteSettingDto dto);

        /// <summary>
        /// The verification method new accounts must satisfy. Cached, so the auth
        /// endpoints do not hit the database on every request.
        /// </summary>
        Task<VerificationMethod> GetVerificationMethodAsync();

        /// <summary>
        /// The mailbox outgoing emails are sent from, or null when the admin has not
        /// chosen one and the configured EmailSettings:From should be used.
        /// </summary>
        Task<string?> GetDefaultEmailAsync();
    }
}