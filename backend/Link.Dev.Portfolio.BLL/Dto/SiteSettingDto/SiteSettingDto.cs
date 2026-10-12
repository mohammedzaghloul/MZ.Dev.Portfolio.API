using System.ComponentModel.DataAnnotations;
using Link.Dev.Profolie.DAL.Model;

namespace Link.Dev.Profolie.BLL.Dto
{
    public class UpdateSiteSettingDto
    {
        [Required]
        public VerificationMethod VerificationMethod { get; set; }

        [EmailAddress]
        [StringLength(100)]
        public string? DefaultEmail { get; set; }
    }

    public class SiteSettingResponse
    {
        public int Id { get; set; }
        public VerificationMethod VerificationMethod { get; set; }
        public string? DefaultEmail { get; set; }
        public string? SenderEmail { get; set; }
        public bool PhoneOtpEnabled { get; set; }
        public bool EmailVerificationEnabled { get; set; }
        public DateTime? UpdatedOn { get; set; }
    }
}