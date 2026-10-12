using Link.Dev.Profolie.BLL.Dto;
using Link.Dev.Profolie.BLL.Dto.OAuth;
using System.Threading.Tasks;

namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface IAccountServices
    {
        Task<Response<LoginDto>>    LoginAsync(LoginDto dto);
        Task<Response<LoginDto>>    VerifyLoginOtpAsync(VerifyLoginOtpDto dto);
        Task<Response<LoginDto>>    ResendLoginOtpAsync(string email);
        Task<Response<LoginDto>>    LoginWithGoogleAsync(LoginWithGoogle dto);
        Task<Response<FacebookLoginResult>> LoginWithFacebookAsync(LoginWithFacebook dto);
        Task<Response<string>> CompleteFacebookRegistrationAsync(CompleteFacebookRegistration dto);
        Task<Response<string>>     SendVerificationEmailAsync(string email);
        Task<Response<string>>     ConfirmEmailAsync(string userId, string token);
        Task<Response<string>>     ForgotPasswordAsync(string email);
        Task<Response<string>>     ResetPasswordAsync(string email, string token, string newPassword);

        Task<Response<RegisterDto>> RegisiterAsync(RegisterDto dto);
        Task<Response<string>>      VerifyPhoneAsync(VerifyOtpDto dto);
        Task<Response<string>>      ResendRegisterOtpAsync(string phoneNumber);

        //  There is deliberately no RegisterAdminAsync. It used to back an
        //  unauthenticated POST /api/OAuth/Register-Admin that returned a signed JWT
        //  carrying role=Admin to any caller, which made [Authorize(Roles = "Admin")]
        //  the only privileged surface in the app completely bypassable. Admin accounts
        //  are provisioned by promoting an existing user or seeding at startup.

        Task LogOut();
    }
}
