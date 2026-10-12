using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.OAuth
{
    /// <summary>
    /// Second step of Facebook sign-in for accounts that shared no email:
    /// pairs the one-time LinkToken (proving Facebook identity) with an
    /// email address typed by the user.
    /// </summary>
    public class CompleteFacebookRegistration
    {
        [Required]
        public string LinkToken { get; set; } = null!;

        [Required]
        [EmailAddress]
        [StringLength(256)]
        public string Email { get; set; } = null!;
    }
}
