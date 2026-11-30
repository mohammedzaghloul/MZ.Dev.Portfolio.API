using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using Link.Dev.Profolie.DAL.Model;

namespace Link.Dev.Profolie.BLL.Dto
{
    public class UpdateSiteSettingDto
    {
        [Required]
        [JsonConverter(typeof(JsonStringEnumConverter))]
        public VerificationMethod VerificationMethod { get; set; }

        [EmailAddress]
        [StringLength(100)]
        public string? DefaultEmail { get; set; }

        /// <summary>
        /// Nullable so an older client that does not send the field cannot silently
        /// reopen registration — only an explicit value changes it.
        /// </summary>
        public bool? AllowRegistration { get; set; }
    }

    public class SiteSettingResponse
    {
        public int Id { get; set; }
        [JsonConverter(typeof(JsonStringEnumConverter))]
        public VerificationMethod VerificationMethod { get; set; }
        public string? DefaultEmail { get; set; }
        public string? SenderEmail { get; set; }
        public bool PhoneOtpEnabled { get; set; }
        public bool EmailVerificationEnabled { get; set; }
        public bool AllowRegistration { get; set; }
        public DateTime? UpdatedOn { get; set; }
    }
}