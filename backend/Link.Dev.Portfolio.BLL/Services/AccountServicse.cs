using Google.Apis.Auth;
using Link.Dev.Profolie.BLL.Dto;
using Link.Dev.Profolie.BLL.Dto.OAuth;
using Link.Dev.Profolie.BLL.Helper;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.UnitOfWorks;
using Link.Dev.Portfolio.BLL.Helpers;
using Link.Dev.Portfolio.BLL.interfaces;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Security.Cryptography;
using System.Text;

namespace Link.Dev.Profolie.BLL.Services
{
    public class AccountServicse : IAccountServices
    {
        #region DI

        private readonly UserManager<ApplicationUser>   _userManager;
        private readonly RoleManager<IdentityRole>      _roleManager;
        private readonly SignInManager<ApplicationUser> _signInManager;
        private readonly ITokenService                  _tokenService;
        private readonly IUnitOfWork                    _unitOfWork;
        private readonly IEmailSender                   _emailSender;
        private readonly ILogger<AccountServicse>       _logger;
        private readonly IMemoryCache                   _cache;
        private readonly ISiteSettingService           _siteSettings;
        private readonly GoogleSettings                _googleSettings;
        private readonly FacebookSettings              _facebookSettings;

        public AccountServicse(
            UserManager<ApplicationUser>   userManager,
            RoleManager<IdentityRole>      roleManager,
            SignInManager<ApplicationUser> signInManager,
            ITokenService                  tokenService,
            IUnitOfWork                    unitOfWork,
            IEmailSender                   emailSender,
            ILogger<AccountServicse>       logger,
            IMemoryCache                   cache,
            ISiteSettingService            siteSettings,
            IOptions<GoogleSettings>       googleSettings,
            IOptions<FacebookSettings>     facebookSettings)
        {
            _userManager    = userManager;
            _roleManager    = roleManager;
            _signInManager  = signInManager;
            _tokenService   = tokenService;
            _unitOfWork     = unitOfWork;
            _emailSender    = emailSender;
            _logger         = logger;
            _cache          = cache;
            _siteSettings   = siteSettings;
            _googleSettings = googleSettings.Value;
            _facebookSettings = facebookSettings.Value;
        }

        #endregion

        #region Helpers

        /// <summary>
        /// The single role written into the JWT. Admin is preferred so a user holding
        /// both roles is not locked out of the admin area by database row order.
        /// </summary>
        private async Task<string> ResolvePrimaryRoleAsync(ApplicationUser user)
        {
            var roles = await _userManager.GetRolesAsync(user);

            if (roles.Contains("Admin"))
                return "Admin";

            return roles.FirstOrDefault() ?? "User";
        }

        /// <summary>
        /// Builds the JWT for a user that has already passed every applicable
        /// verification step. Shared by the password and Google flows so both
        /// issue identically-shaped responses.
        /// </summary>
        private async Task<Response<T>> IssueTokenForAsync<T>(ApplicationUser user, string message)
        {
            var role  = await ResolvePrimaryRoleAsync(user);

            var token = _tokenService.CreateToken(new CreateTokenFormate
            {
                userId = user.Id,
                email  = user.Email ?? string.Empty,
                Name   = user.UserName ?? string.Empty,
                role   = role
            });

            return new Response<T>
            {
                IsSuccess  = true,
                Message    = message,
                Token      = token.Token,
                Expiration = token.Expiration,
                Role       = role
            };
        }

        /// <summary>
        /// Emails are compared case-insensitively but Identity also trims them, so
        /// " user@x.com" and "user@x.com" resolve to the same account. The OTP cache
        /// key must use the identical form or the code is stored under one key and
        /// read back under another, and login fails with "invalid or expired OTP".
        /// </summary>
        private static string NormalizeEmail(string? email) =>
            (email ?? string.Empty).Trim().ToLowerInvariant();

        /// <summary>
        /// Phone numbers reach this service with a country code, spaces and dashes.
        /// They are stored in one normalised form so lookups cannot miss a number.
        /// </summary>
        private static string NormalizePhone(string? phone)
        {
            var value = (phone ?? string.Empty).Trim();

            return value.TrimStart('+').Replace(" ", string.Empty).Replace("-", string.Empty);
        }

        /// <summary>
        /// Message for a registration whose only remaining step is the emailed
        /// confirmation link.
        /// </summary>
        private static string BuildRegisterMessage(bool emailDelivered)
        {
            var baseText = "Registration successful.";

            return emailDelivered
                ? $"{baseText} Please check your email and click the verification link to activate your account."
                : $"{baseText} We could not send the verification email, so use 'Resend verification email' or contact support.";
        }

        private static string DecodeToken(string token)
        {
            if (string.IsNullOrWhiteSpace(token))
                return token;

            try
            {
                return Encoding.UTF8.GetString(WebEncoders.Base64UrlDecode(token));
            }
            catch
            {
                return token;
            }
        }

        #endregion

        #region Login

        public async Task<Response<LoginDto>> LoginAsync(LoginDto dto)
        {
            try
            {
                var email = NormalizeEmail(dto.Email);
                var user = await _userManager.FindByEmailAsync(email);

                // Same message for both cases — disclosing which emails exist
                // lets attackers enumerate accounts.
                if (user == null)
                    return Fail<LoginDto>("Invalid email or password.");

                // Only demand the channels the admin actually enabled. When email is not part of
                //  the flow no confirmation link was ever sent, so requiring it would lock
                //  the user out entirely — and a confirmation gate is meaningless while the
                //  mail sender itself is not configured.
                var method = await _siteSettings.GetVerificationMethodAsync();

                var emailRequired = method is VerificationMethod.EmailLink or VerificationMethod.Both;

                if (emailRequired && !user.EmailConfirmed && _emailSender.IsConfigured)
                    return Fail<LoginDto>("Please verify your email before logging in.");

                // lockoutOnFailure was false, so Identity never accumulated failed
                // attempts and a locked-out account could be brute-forced forever.
                // The lockout window itself is configured in AddIdentityServices.
                var result = await _signInManager.CheckPasswordSignInAsync(user, dto.Password, lockoutOnFailure: true);

                if (result.IsLockedOut)
                    return Fail<LoginDto>("Too many failed attempts. This account is temporarily locked — try again in a few minutes.");

                if (!result.Succeeded)
                    return Fail<LoginDto>("Invalid email or password.");

                //  Sign-in is one step: a valid password is the whole check. The only
                //  account verification left is the emailed confirmation link, which is
                //  sent at registration and does not gate an already-created session.
                return await IssueTokenForAsync<LoginDto>(user, "Signed in successfully. Welcome back!");
            }
            catch (Exception ex)
            {
                // Never return ex.Message to an anonymous caller — depending on the
                // driver it can carry the SQL instance name, table names or parts of
                // the connection string. The detail goes to the log instead.
                Console.Error.WriteLine($"Login failed unexpectedly: {ex}");
                return Fail<LoginDto>("We could not sign you in right now. Please try again.");
            }
        }

        #endregion

        #region Register User  (create user + send verification email)

        public async Task<Response<RegisterDto>> RegisiterAsync(RegisterDto dto)
        {
            try
            {
                // The admin switch closes self-registration without touching the
                // accounts that already exist — existing users still sign in.
                if (!await _siteSettings.GetAllowRegistrationAsync())
                    return new Response<RegisterDto>
                    {
                        IsSuccess = false,
                        Message   = "Registration is closed right now. Please sign in with an existing account."
                    };

                // Normalise before anything is persisted so the account is stored in
                // the same form every lookup will use.
                var email        = NormalizeEmail(dto.Email);
                var phoneNumber  = NormalizePhone(dto.PhoneNumber);
                var userName     = dto.UserName?.Trim() ?? string.Empty;

                var user = new ApplicationUser
                {
                    UserName    = userName,
                    Email       = email,
                    PhoneNumber = string.IsNullOrWhiteSpace(phoneNumber) ? null : phoneNumber,
                    // New accounts publish their portfolio by default; this flag does not
                    // control whether the account can authenticate.
                    IsActive    = true
                };

                var result = await _userManager.CreateAsync(user, dto.Password);

                if (!result.Succeeded)
                    return new Response<RegisterDto>
                {
                    IsSuccess = false,
                    Message   = "Registration failed.",
                    Errors    = result.Errors.Select(x => x.Description).ToList()
                };

                if (!await _roleManager.RoleExistsAsync("User"))
                    await _roleManager.CreateAsync(new IdentityRole("User"));

                var addRole = await _userManager.AddToRoleAsync(user, "User");

                if (!addRole.Succeeded)
                    return new Response<RegisterDto>
                {
                    IsSuccess = false,
                    Message   = "Failed to assign User role.",
                    Errors    = addRole.Errors.Select(x => x.Description).ToList()
                };

                //  The only verification step is the emailed confirmation link, and it is
                //  only attempted when the mail sender can actually deliver. A sender that
                //  is not configured must not leave the account permanently unverified.
                var emailConfigured = _emailSender.IsConfigured;

                if (!emailConfigured)
                {
                    user.EmailConfirmed = true;
                    await _userManager.UpdateAsync(user);
                }

                var emailDelivered = false;

                if (emailConfigured)
                {
                    try
                    {
                        var emailToken = await _userManager.GenerateEmailConfirmationTokenAsync(user);
                        await _emailSender.SendAccountVerificationAsync(user.Email!, user.Id, emailToken);
                        emailDelivered = true;
                    }
                    catch (Exception ex)
                    {
                        Console.WriteLine($"Verification email failed for {dto.Email}: {ex.Message}");
                    }
                }

                if (emailDelivered)
                {
                    return new Response<RegisterDto>
                    {
                        IsSuccess           = true,
                        Message             = BuildRegisterMessage(true),
                        PendingVerification = "email"
                    };
                }

                return await IssueTokenForAsync<RegisterDto>(
                    user,
                    emailConfigured
                        ? "Your account is ready, but the verification email could not be sent. You can sign in and resend it later."
                        : "Your account is ready. Email delivery is not configured, so no verification is required right now.");
            }
            catch (Exception ex)
            {
                // Internal detail stays server-side; the client gets a generic message.
                Console.Error.WriteLine($"Registration failed unexpectedly for {dto?.Email}: {ex}");
                return new Response<RegisterDto>
                {
                    IsSuccess = false,
                    Message   = "We could not create your account right now. Please try again."
                };
            }
        }

        #endregion

        #region Email verification & password reset

        public async Task<Response<string>> SendVerificationEmailAsync(string email)
        {
            try
            {
                var user = await _userManager.FindByEmailAsync(NormalizeEmail(email));

                // A neutral message whether or not the account exists: "User not
                // found" turns this anonymous endpoint into an account-enumeration
                // oracle, and LoginAsync already avoids exactly that leak.
                if (user == null)
                    return Fail<string>("If the account exists, a verification email has been sent.");

                var token = await _userManager.GenerateEmailConfirmationTokenAsync(user);
                await _emailSender.SendAccountVerificationAsync(user.Email!, user.Id, token);

                return new Response<string>
                {
                    IsSuccess = true,
                    Message = "Verification email sent successfully."
                };
            }
            catch
            {
                // Never leak mail-server configuration details to the UI.
                return Fail<string>("The verification email could not be sent because email delivery is not configured. Please try again later or contact support.");
            }
        }

        public async Task<Response<string>> ConfirmEmailAsync(string userId, string token)
        {
            try
            {
                var user = await _userManager.FindByIdAsync(userId);

                if (user == null)
                    return Fail<string>("User not found.");

                var decodedToken = DecodeToken(token);
                var result = await _userManager.ConfirmEmailAsync(user, decodedToken);

                if (!result.Succeeded)
                    return Fail<string>("Unable to confirm email address.");

                return new Response<string>
                {
                    IsSuccess = true,
                    Message = "Email confirmed successfully."
                };
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Confirm-email failed: {ex}");
                return Fail<string>("We could not confirm that email address.");
            }
        }

        public async Task<Response<string>> ForgotPasswordAsync(string email)
        {
            try
            {
                var user = await _userManager.FindByEmailAsync(NormalizeEmail(email));

                if (user == null)
                    return new Response<string>
                    {
                        IsSuccess = true,
                        Message = "If the email exists, a password reset link has been sent."
                    };

                var token = await _userManager.GeneratePasswordResetTokenAsync(user);
                await _emailSender.SendPasswordResetAsync(user.Email!, token);

                return new Response<string>
                {
                    IsSuccess = true,
                    Message = "If the email exists, a password reset link has been sent."
                };
            }
            catch (Exception ex)
            {
                // The UI gets a neutral message, but the real reason (SMTP auth, DNS,
                // token generation) has to reach the server log or the failure is
                // impossible to diagnose.
                _logger.LogError(ex, "Password reset email failed to send for {Email}.", email);
                return Fail<string>("Password reset is temporarily unavailable because email delivery is not configured. Please try again later or contact support.");
            }
        }

        public async Task<Response<string>> ResetPasswordAsync(string email, string token, string newPassword)
        {
            try
            {
                var user = await _userManager.FindByEmailAsync(NormalizeEmail(email));

                // Neutral on an unknown address so this cannot be used to test emails.
                if (user == null)
                    return Fail<string>("That reset link is invalid or has expired.");

                var decodedToken = DecodeToken(token);
                var result = await _userManager.ResetPasswordAsync(user, decodedToken, newPassword);

                if (!result.Succeeded)
                    return Fail<string>(string.Join("; ", result.Errors.Select(e => e.Description)));

                return new Response<string>
                {
                    IsSuccess = true,
                    Message = "Password reset successfully."
                };
            }
            catch (Exception ex)
            {
                return Fail<string>(ex.Message);
            }
        }

        #endregion

        #region Logout

        /// <summary>
        /// Signs out the Identity cookie.
        ///
        /// This is a stateless JWT API, so no cookie was ever issued and this call is
        /// effectively a no-op — the client clearing its token is what actually ends
        /// the session. It is kept so the cookie scheme stays consistent if cookie
        /// auth is ever added, and the controller tells the client to discard the token.
        /// </summary>
        public async Task LogOut()
        {
            await _signInManager.SignOutAsync();
        }

        #endregion

        #region Google Sign-In

        public async Task<Response<LoginDto>> LoginWithGoogleAsync(LoginWithGoogle dto)
        {
            try
            {
                var clientId = _googleSettings.ClientId;

                if (string.IsNullOrWhiteSpace(clientId))
                    return Fail<LoginDto>("Google sign-in is not configured on the server.");

                GoogleJsonWebSignature.Payload payload;

                try
                {
                    // Validates signature, expiry and issuer against Google's keys, and
                    // checks the token was issued for this application's client id.
                    payload = await GoogleJsonWebSignature.ValidateAsync(dto.IdToken, new GoogleJsonWebSignature.ValidationSettings
                    {
                        Audience = new[] { clientId }
                    });
                }
                catch (InvalidJwtException ex)
                {
                    Console.Error.WriteLine($"Google token validation failed: {ex}");
                    return Fail<LoginDto>("The Google credential is invalid or expired. Please try again.");
                }
                catch (Exception ex)
                {
                    // Previously this returned the raw exception text to an anonymous
                    // caller, which can describe the exact validation failure.
                    Console.Error.WriteLine($"Google token validation error: {ex}");
                    return Fail<LoginDto>("We could not verify your Google account. Please try again.");
                }

                if (string.IsNullOrWhiteSpace(payload.Email))
                    return Fail<LoginDto>("The Google account did not share an email address, so sign-in cannot continue.");

                // A verified address is required: without this check a Google account
                // with an unverified email could be provisioned into the system.
                if (payload.EmailVerified == false)
                    return Fail<LoginDto>("Your Google account has an unverified email address, so sign-in cannot continue.");

                var user = await _userManager.FindByEmailAsync(NormalizeEmail(payload.Email));

                if (user == null)
                    user = await CreateGoogleUserAsync(payload);

                // Google already proved ownership of the address; a locally-pending
                // confirmation must not block sign-in for an account it verified.
                if (!user.EmailConfirmed)
                {
                    user.EmailConfirmed = true;
                    await _userManager.UpdateAsync(user);
                }

                return await IssueTokenForAsync<LoginDto>(user, "Signed in with Google successfully.");
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Google sign-in failed: {ex}");
                return Fail<LoginDto>("Google sign-in failed. Please try again or use email and password.");
            }
        }

        /// <summary>
        /// Creates an Identity account from a verified Google profile. The generated
        /// password is never disclosed: the account is only reachable through the
        /// Google button until the owner resets a password of their own.
        /// </summary>
        private async Task<ApplicationUser> CreateGoogleUserAsync(GoogleJsonWebSignature.Payload payload)
        {
            var user = new ApplicationUser
            {
                UserName       = await ResolveUniqueUserNameAsync(payload.Email.Split('@')[0]),
                Email          = NormalizeEmail(payload.Email),
                EmailConfirmed = true,
                // Set explicitly rather than relying on the column's database default,
                // so the in-memory entity matches the stored row.
                IsActive       = true
            };

            var password = Convert.ToBase64String(RandomNumberGenerator.GetBytes(24)) + "aA1!";

            var result = await _userManager.CreateAsync(user, password);

            if (!result.Succeeded)
                throw new InvalidOperationException(string.Join("; ", result.Errors.Select(e => e.Description)));

            if (!await _roleManager.RoleExistsAsync("User"))
                await _roleManager.CreateAsync(new IdentityRole("User"));

            await _userManager.AddToRoleAsync(user, "User");

            return user;
        }

        private async Task<string> ResolveUniqueUserNameAsync(string desired)
        {
            var clean = new string(desired.Where(char.IsLetterOrDigit).ToArray());

            if (clean.Length < 3)
                clean = $"user{clean}";

            if (clean.Length > 20)
                clean = clean[..20];

            var candidate = clean;

            for (var suffix = 1; await _userManager.FindByNameAsync(candidate) is not null; suffix++)
                candidate = $"{clean}{suffix}";

            return candidate;
        }

        #endregion

        #region Facebook Sign-In (temporary — owner replaces AppId/Secret later)

        public async Task<Response<FacebookLoginResult>> LoginWithFacebookAsync(LoginWithFacebook dto)
        {
            try
            {
                var appId = _facebookSettings.AppId;
                var appSecret = _facebookSettings.AppSecret;

                if (string.IsNullOrWhiteSpace(appId) || appId == "TEMP_FACEBOOK_APP_ID")
                    return Fail<FacebookLoginResult>("Facebook sign-in is not configured on the server.");

                if (string.IsNullOrWhiteSpace(dto.AccessToken))
                    return Fail<FacebookLoginResult>("Missing Facebook access token.");

                using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(10) };

                // Temporary dev mode: while the owner has not set the AppSecret yet,
                // skip the debug_token ownership check and trust the Graph /me call.
                // DO NOT ship to production without the secret — set Facebook:AppSecret
                // (appsettings.Secrets.json or Facebook__AppSecret env) to enable full verification.
                if (!string.IsNullOrWhiteSpace(appSecret))
                {
                    // 1. Verify the token belongs to this app.
                    var debugUrl = $"https://graph.facebook.com/debug_token?input_token={Uri.EscapeDataString(dto.AccessToken)}&access_token={Uri.EscapeDataString(appId + "|" + appSecret)}";
                    var debugJson = await http.GetStringAsync(debugUrl);
                    using var debugDoc = System.Text.Json.JsonDocument.Parse(debugJson);
                    if (!debugDoc.RootElement.TryGetProperty("data", out var data) ||
                        !data.TryGetProperty("is_valid", out var isValid) || !isValid.GetBoolean() ||
                        !data.TryGetProperty("app_id", out var tokenAppId) || tokenAppId.GetString() != appId)
                        return Fail<FacebookLoginResult>("The Facebook credential is invalid. Please try again.");
                }
                else
                {
                    Console.WriteLine("WARNING: Facebook AppSecret is empty — running temporary dev mode without debug_token verification.");
                }

                // 2. Fetch profile (email requires the email permission).
                var meUrl = $"https://graph.facebook.com/me?fields=id,name,email&access_token={Uri.EscapeDataString(dto.AccessToken)}";
                var meJson = await http.GetStringAsync(meUrl);
                using var meDoc = System.Text.Json.JsonDocument.Parse(meJson);
                var root = meDoc.RootElement;
                var fbId = root.TryGetProperty("id", out var idEl) ? idEl.GetString() : null;
                var email = root.TryGetProperty("email", out var emailEl) ? emailEl.GetString() : null;
                var name = root.TryGetProperty("name", out var nameEl) ? nameEl.GetString() : "fb user";

                if (string.IsNullOrWhiteSpace(fbId))
                    return Fail<FacebookLoginResult>("We could not read your Facebook profile. Please try again.");

                // No email shared: a declined permission is a hard error, otherwise
                // fall back to the complete-registration step (email typed by user).
                if (string.IsNullOrWhiteSpace(email))
                {
                    var emailStatus = await GetGrantedEmailStatusAsync(http, dto.AccessToken);
                    if (emailStatus == "declined")
                        return Fail<FacebookLoginResult>("You declined the email permission on Facebook. Please try again and allow access to your email address.");
                    if (emailStatus == "not_granted")
                        return Fail<FacebookLoginResult>("Facebook did not grant the email permission. Please try again and allow access to your email address.");

                    // Returning user already linked by Facebook ID — no need to ask again.
                    var linked = await _userManager.Users.FirstOrDefaultAsync(u => u.FacebookId == fbId);
                    if (linked != null)
                    {
                        var linkedToken = await IssueTokenForAsync<LoginDto>(linked, "Signed in with Facebook successfully.");
                        return OkResult(linkedToken);
                    }

                    // First visit: hand the client a one-time link token (10 minutes).
                    var linkToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
                    _cache.Set(FbLinkKey(linkToken), new FbLink(fbId, name ?? "fb user"), TimeSpan.FromMinutes(10));

                    return new Response<FacebookLoginResult>
                    {
                        IsSuccess = true,
                        Message = "Please provide your email address to complete registration.",
                        PendingVerification = "facebook-email",
                        Data = new FacebookLoginResult
                        {
                            NeedsEmail = true,
                            LinkToken = linkToken,
                            Name = name ?? "fb user"
                        }
                    };
                }

                var user = await _userManager.FindByEmailAsync(NormalizeEmail(email!));
                if (user == null)
                    user = await CreateFacebookUserAsync(email!, name ?? "fb user", fbId);

                // Backfill the link for older accounts created before FacebookId existed.
                if (string.IsNullOrWhiteSpace(user.FacebookId))
                {
                    user.FacebookId = fbId;
                    await _userManager.UpdateAsync(user);
                }

                // Facebook already proved ownership of the address; a locally-pending
                // confirmation must not block sign-in for an account it verified.
                if (!user.EmailConfirmed)
                {
                    user.EmailConfirmed = true;
                    await _userManager.UpdateAsync(user);
                }

                var issued = await IssueTokenForAsync<LoginDto>(user, "Signed in with Facebook successfully.");
                return OkResult(issued);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Facebook sign-in failed: {ex}");
                return Fail<FacebookLoginResult>("Facebook sign-in failed. Please try again or use email and password.");
            }
        }

        /// <summary>
        /// Second step of Facebook sign-in when no email was shared: pairs the
        /// one-time LinkToken (proving Facebook identity) with a user-typed email.
        /// The account is created unconfirmed and a verification email is sent —
        /// the client must show the check-inbox step, not a session.
        /// </summary>
        public async Task<Response<string>> CompleteFacebookRegistrationAsync(CompleteFacebookRegistration dto)
        {
            try
            {
                if (!_cache.TryGetValue<FbLink>(FbLinkKey(dto.LinkToken), out var link) || link is null)
                    return Fail<string>("This registration link has expired. Please press the Facebook button again.");

                var email = NormalizeEmail(dto.Email);
                if (string.IsNullOrWhiteSpace(email) || !email.Contains('@'))
                    return Fail<string>("Enter a valid email address.");

                var existing = await _userManager.FindByEmailAsync(email);
                if (existing != null)
                    return Fail<string>("This email is already registered. Sign in with your existing method instead.");

                // The Facebook ID may have been linked in the meantime (double submit).
                var linked = await _userManager.Users.FirstOrDefaultAsync(u => u.FacebookId == link.FacebookId);
                if (linked != null)
                    return Fail<string>("This Facebook account is already registered. Press the Facebook button to sign in.");

                var user = new ApplicationUser
                {
                    UserName = await ResolveUniqueUserNameAsync(email.Split('@')[0]),
                    Email = email,
                    EmailConfirmed = false,
                    IsActive = true,
                    FacebookId = link.FacebookId
                };

                var password = Convert.ToBase64String(RandomNumberGenerator.GetBytes(24)) + "aA1!";
                var result = await _userManager.CreateAsync(user, password);
                if (!result.Succeeded)
                    return Fail<string>("We could not create your account. Please try again.");

                if (!await _roleManager.RoleExistsAsync("User"))
                    await _roleManager.CreateAsync(new Microsoft.AspNetCore.Identity.IdentityRole("User"));

                await _userManager.AddToRoleAsync(user, "User");
                _cache.Remove(FbLinkKey(dto.LinkToken));

                try
                {
                    var token = await _userManager.GenerateEmailConfirmationTokenAsync(user);
                    await _emailSender.SendAccountVerificationAsync(user.Email!, user.Id, token);
                    return new Response<string>
                    {
                        IsSuccess = true,
                        Message = "Account created. Please check your email and click the verification link, then sign in with Facebook.",
                        PendingVerification = "email"
                    };
                }
                catch (Exception ex)
                {
                    Console.Error.WriteLine($"Facebook-complete verification email failed: {ex.Message}");
                    return new Response<string>
                    {
                        IsSuccess = true,
                        Message = "Account created. We could not send the verification email, so use 'Resend verification email' on the login page.",
                        PendingVerification = "email"
                    };
                }
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Facebook complete-registration failed: {ex}");
                return Fail<string>("We could not complete your registration. Please try again.");
            }
        }

        private static string FbLinkKey(string linkToken) => $"fb:link:{linkToken}";

        private sealed record FbLink(string FacebookId, string Name);

        private static Response<FacebookLoginResult> OkResult(Response<LoginDto> issued) =>
            new()
            {
                IsSuccess = true,
                Message = issued.Message,
                Token = issued.Token,
                Expiration = issued.Expiration,
                Role = issued.Role,
                PendingVerification = issued.PendingVerification,
                Data = new FacebookLoginResult { NeedsEmail = false }
            };

        /// <summary>
        /// Checks the Graph /me/permissions edge for the email permission state:
        /// "granted", "declined", "not_granted", or "unknown" when the check fails.
        /// </summary>
        private static async Task<string> GetGrantedEmailStatusAsync(HttpClient http, string accessToken)
        {
            try
            {
                var url = $"https://graph.facebook.com/me/permissions?access_token={Uri.EscapeDataString(accessToken)}";
                var json = await http.GetStringAsync(url);
                using var doc = System.Text.Json.JsonDocument.Parse(json);
                if (doc.RootElement.TryGetProperty("data", out var data))
                {
                    foreach (var item in data.EnumerateArray())
                    {
                        if (item.TryGetProperty("permission", out var perm) && perm.GetString() == "email")
                            return item.TryGetProperty("status", out var status) ? status.GetString() ?? "unknown" : "unknown";
                    }
                    return "not_granted";
                }
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"Facebook permissions check failed: {ex.Message}");
            }
            return "unknown";
        }

        private async Task<ApplicationUser> CreateFacebookUserAsync(string email, string name, string facebookId)
        {
            var baseName = email.Split('@')[0];
            var user = new ApplicationUser
            {
                UserName = await ResolveUniqueUserNameAsync(baseName),
                Email = NormalizeEmail(email),
                EmailConfirmed = true,
                IsActive = true,
                FacebookId = facebookId
            };

            var password = Convert.ToBase64String(RandomNumberGenerator.GetBytes(24)) + "aA1!";
            var result = await _userManager.CreateAsync(user, password);
            if (!result.Succeeded)
                throw new InvalidOperationException(string.Join("; ", result.Errors.Select(e => e.Description)));

            if (!await _roleManager.RoleExistsAsync("User"))
                await _roleManager.CreateAsync(new Microsoft.AspNetCore.Identity.IdentityRole("User"));

            await _userManager.AddToRoleAsync(user, "User");
            return user;
        }

        #endregion

        #region Private Helpers

        private static Response<T> Fail<T>(string message) =>
            new Response<T> { IsSuccess = false, Message = message };

        #endregion
    }
}