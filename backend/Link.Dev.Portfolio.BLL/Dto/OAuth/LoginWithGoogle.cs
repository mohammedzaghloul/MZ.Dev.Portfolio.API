using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.OAuth
{
    /// <summary>
    /// Carries the Google Identity Services credential (a signed Google ID token)
    /// obtained by the frontend "Sign in with Google" button. The backend validates
    /// the token against Google and derives the account from its claims.
    /// </summary>
    public class LoginWithGoogle
    {
        [Required]
        public string IdToken { get; set; } = null!;
    }
}
