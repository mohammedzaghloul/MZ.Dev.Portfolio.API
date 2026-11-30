using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.OAuth
{
    /// <summary>
    /// Used to verify the emailed code after registration
    /// </summary>
    public class VerifyOtpDto
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = null!;

        [Required]
        [StringLength(6, MinimumLength = 6, ErrorMessage = "OTP must be 6 digits.")]
        public string Code { get; set; } = null!;
    }

    /// <summary>
    /// Used to verify OTP after login
    /// </summary>
    public class VerifyLoginOtpDto
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = null!;

        [Required]
        [StringLength(6, MinimumLength = 6, ErrorMessage = "OTP must be 6 digits.")]
        public string Code { get; set; } = null!;
    }
}
