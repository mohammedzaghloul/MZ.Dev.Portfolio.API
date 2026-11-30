using Link.Dev.Portfolio.BLL.interfaces;
using Link.Dev.Profolie.BLL.Dto.OAuth;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [EnableRateLimiting("AuthPolicy")]
    public class OAuthController : ControllerBase
    {
    public sealed class EmailRequest
    {
        [Required, EmailAddress]
        public string Email { get; set; } = string.Empty;
    }

    public sealed class ForgotPasswordRequest
    {
        [Required, EmailAddress]
        public string Email { get; set; } = string.Empty;
    }

    public sealed class PhoneRequest
    {
        [Required, Phone]
        public string PhoneNumber { get; set; } = string.Empty;
    }

    public sealed class ResetPasswordRequest
    {
        [Required, EmailAddress]
        public string Email { get; set; } = string.Empty;

        [Required]
        public string Token { get; set; } = string.Empty;

        // Previously had no attributes at all, so an empty or 10MB password reached
        // Identity and came back as a policy error in a different shape than every
        // other validation failure.
        [Required]
        [StringLength(128, MinimumLength = 8, ErrorMessage = "Password must be between 8 and 128 characters.")]
        public string NewPassword { get; set; } = string.Empty;
    }

    private readonly IAccountServices _accountServices;
    private readonly ISiteSettingService _settings;

        public OAuthController(IAccountServices accountServices, ISiteSettingService settings)
        {
            _accountServices = accountServices;
            _settings        = settings;
        }

        // ─────────────────────────────────────────────────────────────────
        // Registration-Status  →  public flag for the register page. The admin
        // closes public sign-up from the dashboard; the page hides the form.
        // ─────────────────────────────────────────────────────────────────
        [HttpGet("Registration-Status")]
        [AllowAnonymous]
        public async Task<IActionResult> RegistrationStatus()
        {
            return Ok(new { allowRegistration = await _settings.GetAllowRegistrationAsync() });
        }

        // ─────────────────────────────────────────────────────────────────
        // Register  (step 1)  →  creates account + emails the verification code
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Register")]
        public async Task<IActionResult> Register([FromBody] RegisterDto dto)
        {
            if (!ModelState.IsValid)
            {
                var error = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
                    .FirstOrDefault() ?? "Invalid input.";
                return BadRequest(new { message = error });
            }

            var result = await _accountServices.RegisiterAsync(dto);

            if (result.IsSuccess)
            {
                // Token is present when no verification is pending (degraded flow);
                // the frontend signs the user in instead of showing the OTP screen.
                return Ok(new
                {
                    message             = result.Message,
                    token               = result.Token,
                    expiration          = result.Expiration.ToString("M/d/yyyy h:mm tt"),
                    role                = result.Role,
                    pendingVerification = result.PendingVerification
                });
            }

            return BadRequest(new { message = result.Message, errors = result.Errors });
        }

        [HttpPost("Send-Verification-Email")]
        public async Task<IActionResult> SendVerificationEmail([FromBody] EmailRequest request)
        {
            if (!ModelState.IsValid || string.IsNullOrWhiteSpace(request.Email))
                return BadRequest(new { message = "A valid email address is required." });

            var result = await _accountServices.SendVerificationEmailAsync(request.Email);

            if (result.IsSuccess)
                return Ok(new { message = result.Message });

            return BadRequest(new { message = result.Message });
        }

        [HttpGet("Confirm-Email")]
        public async Task<IActionResult> ConfirmEmail([FromQuery] string userId, [FromQuery] string token)
        {
            if (string.IsNullOrWhiteSpace(userId) || string.IsNullOrWhiteSpace(token))
                return BadRequest(new { message = "User ID and token are required." });

            var result = await _accountServices.ConfirmEmailAsync(userId, token);

            if (result.IsSuccess)
                return Ok(new { message = result.Message });

            return BadRequest(new { message = result.Message });
        }

        [HttpPost("ForgotPassword")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Email))
                return BadRequest(new { message = "Email is required." });

            var result = await _accountServices.ForgotPasswordAsync(request.Email);
            return Ok(new { message = result.Message });
        }

        [HttpPost("ResetPassword")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request)
        {
            if (!ModelState.IsValid)
            {
                var error = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
                    .FirstOrDefault() ?? "Invalid input.";

                return BadRequest(new { message = error });
            }

            var result = await _accountServices.ResetPasswordAsync(request.Email, request.Token, request.NewPassword);

            if (result.IsSuccess)
                return Ok(new { message = result.Message });

            return BadRequest(new { message = result.Message });
        }

        // ─────────────────────────────────────────────────────────────────
        // Verify-Register-Otp  (step 2)  →  confirms the emailed code → returns JWT Token
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Verify-Register-Otp")]
        public async Task<IActionResult> VerifyRegisterOtp([FromBody] VerifyOtpDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var result = await _accountServices.VerifyRegisterOtpAsync(dto);

            if (result.IsSuccess)
                return Ok(new
                {
                    message    = result.Message,
                    token      = result.Token,
                    expiration = result.Expiration.ToString("M/d/yyyy h:mm tt"),
                    role       = result.Role
                });

            return BadRequest(new { message = result.Message });
        }

        // ─────────────────────────────────────────────────────────────────
        // Login  (step 1)  →  validates credentials + emails a verification code
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var response = await _accountServices.LoginAsync(dto);

            if (response.IsSuccess)
            {
                // Token is present when the OTP channel is unavailable (degraded
                // single-step sign-in); otherwise the client shows the OTP screen.
                return Ok(new
                {
                    message    = response.Message,
                    token      = response.Token,
                    expiration = response.Expiration.ToString("M/d/yyyy h:mm tt"),
                    role       = response.Role
                });
            }

            return BadRequest(new { message = response.Message });
        }

        // ─────────────────────────────────────────────────────────────────
        // Verify-Login  (step 2)  →  confirms OTP → returns JWT Token
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Verify-Login")]
        public async Task<IActionResult> VerifyLogin([FromBody] VerifyLoginOtpDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var response = await _accountServices.VerifyLoginOtpAsync(dto);

            if (response.IsSuccess)
                return Ok(new
                {
                    message    = response.Message,
                    token      = response.Token,
                    expiration = response.Expiration.ToString("M/d/yyyy h:mm tt"),
                    role       = response.Role
                });

            return BadRequest(new { message = response.Message });
        }

        // ─────────────────────────────────────────────────────────────────
        // Resend-Login-Otp  →  regenerates and re-sends the login OTP
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Resend-Login-Otp")]
        public async Task<IActionResult> ResendLoginOtp([FromBody] EmailRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Email))
                return BadRequest(new { message = "Email is required." });

            var response = await _accountServices.ResendLoginOtpAsync(request.Email);

            if (response.IsSuccess)
                return Ok(new { message = response.Message });

            return BadRequest(new { message = response.Message });
        }

        // ─────────────────────────────────────────────────────────────────
        // Resend-Register-Otp  →  re-sends the emailed verification code
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Resend-Register-Otp")]
        public async Task<IActionResult> ResendRegisterOtp([FromBody] EmailRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Email))
                return BadRequest(new { message = "Email is required." });

            var result = await _accountServices.ResendRegisterOtpAsync(request.Email);

            if (result.IsSuccess)
                return Ok(new { message = result.Message });

            return BadRequest(new { message = result.Message });
        }

        // ─────────────────────────────────────────────────────────────────
        // Google  →  validates the Google ID token from the frontend
        // "Sign in with Google" button → finds or creates the account
        // → returns JWT Token
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Google")]
        public async Task<IActionResult> Google([FromBody] LoginWithGoogle dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var response = await _accountServices.LoginWithGoogleAsync(dto);

            if (response.IsSuccess)
                return Ok(new
                {
                    message    = response.Message,
                    token      = response.Token,
                    expiration = response.Expiration.ToString("M/d/yyyy h:mm tt"),
                    role       = response.Role
                });

            // A rejected Google credential is an authentication failure, not a
            // malformed request: 401 says "sign in again", which is what the
            // frontend needs in order to clear the stale token and retry. 400
            // would tell the client the request itself was wrong.
            return Unauthorized(new { message = response.Message });
        }

        // ─────────────────────────────────────────────────────────────────
        // Facebook → validates the FB user access token from the frontend
        // SDK button → finds or creates the account → returns JWT Token
        // Temporary wiring — owner replaces AppId/Secret in backend config.
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Facebook")]
        public async Task<IActionResult> Facebook([FromBody] LoginWithFacebook dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var response = await _accountServices.LoginWithFacebookAsync(dto);

            if (!response.IsSuccess)
                return BadRequest(new { message = response.Message });

            // No email shared: client collects it and calls Facebook/Complete.
            if (response.Data?.NeedsEmail == true)
                return Ok(new
                {
                    needsEmail = true,
                    linkToken  = response.Data.LinkToken,
                    name       = response.Data.Name,
                    message    = response.Message
                });

            return Ok(new
            {
                message    = response.Message,
                token      = response.Token,
                expiration = response.Expiration.ToString("M/d/yyyy h:mm tt"),
                role       = response.Role
            });
        }

        // ─────────────────────────────────────────────────────────────────
        // Facebook step 2 → pairs the one-time LinkToken with a user-typed
        // email, creates the account and sends the verification email.
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Facebook/Complete")]
        public async Task<IActionResult> CompleteFacebook([FromBody] CompleteFacebookRegistration dto)
        {
            if (!ModelState.IsValid)
            {
                var error = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
                    .FirstOrDefault() ?? "Invalid input.";
                return BadRequest(new { message = error });
            }

            var response = await _accountServices.CompleteFacebookRegistrationAsync(dto);

            if (response.IsSuccess)
                return Ok(new { message = response.Message, needsVerification = true });

            return BadRequest(new { message = response.Message });
        }

        // ─────────────────────────────────────────────────────────────────
        // Logout
        // ─────────────────────────────────────────────────────────────────
        [HttpPost("Logout")]
        [Authorize]
        public async Task<IActionResult> Logout()
        {
            //  This API is stateless JWT, so no server-side session exists to destroy.
            //  Signing out the Identity cookie is a no-op here; the client dropping its
            //  token is what ends the session. The response says so explicitly so the
            //  UI does not present a dead server-side session as a real logout.
            await _accountServices.LogOut();

            return Ok(new
            {
                message = "Signed out. Please discard the access token stored on this device."
            });
        }
    }
}
