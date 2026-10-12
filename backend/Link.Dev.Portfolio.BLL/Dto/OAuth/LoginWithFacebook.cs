using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.OAuth
{
    /// <summary>
    /// Carries the Facebook user access token obtained by the frontend
    /// Facebook SDK login button. The backend validates it with Graph API.
    /// </summary>
    public class LoginWithFacebook
    {
        [Required]
        public string AccessToken { get; set; } = null!;
    }
}
