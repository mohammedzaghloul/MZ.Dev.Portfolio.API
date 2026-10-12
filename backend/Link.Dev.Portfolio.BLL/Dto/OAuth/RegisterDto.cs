using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.OAuth
{
    // Password confirmation is intentionally absent: it is a UX-only check the
    // register form performs itself, so the API accepts a single password field.
    public class RegisterDto
    {
        [Required]
        [StringLength(30, MinimumLength = 3)]
        public string UserName { get; set; } = null!;

        /// <summary>
        /// Identity enforces the real policy (length, digit, upper, symbol). These
        /// attributes give the API a fast, uniform rejection instead of a 500-shaped
        /// Identity error surfaced halfway through user creation — and the upper
        /// bound matters: without it, PBKDF2 will happily hash a multi-megabyte
        /// password submitted to a public endpoint.
        /// </summary>
        [Required]
        [StringLength(128, MinimumLength = 8, ErrorMessage = "Password must be between 8 and 128 characters.")]
        [DataType(DataType.Password)]
        public string Password { get; set; } = null!;

        [Required]
        [EmailAddress]
        [StringLength(50)]
        public string Email { get; set; } = null!;

        /// <summary>
        /// Optional in the schema because Google-provisioned accounts have no phone,
        /// but required at runtime whenever the admin has selected WhatsApp OTP
        /// verification — see AccountServicse.RegisiterAsync, which rejects the
        /// request rather than issuing an unverified token.
        /// </summary>
        [Phone]
        public string? PhoneNumber { get; set; }
    }
}
