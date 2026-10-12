using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.OAuth
{
    public class LoginDto
    {
        // These were missing, which made the controller's `if (!ModelState.IsValid)`
        // check dead code: a null email flowed straight into FindByEmailAsync, threw,
        // and the raw exception text was returned to the caller.
        [Required]
        [EmailAddress]
        public string Email { get; set; } = null!;

        // Bounded for the same reason as RegisterDto.Password — this is a public
        // endpoint and the hash is deliberately expensive.
        [Required]
        [StringLength(128, MinimumLength = 1)]
        [DataType(DataType.Password)]
        public string Password { get; set; } = null!;

        public bool RememberMe { get; set; }
    }
}
