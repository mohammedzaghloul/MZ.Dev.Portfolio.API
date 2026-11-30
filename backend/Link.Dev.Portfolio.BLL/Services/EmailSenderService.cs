using Link.Dev.Profolie.BLL.interfaces;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Configuration;
using MimeKit;
using System.Text;

namespace Link.Dev.Profolie.BLL.Services
{
    public class EmailSenderService : IEmailSender
    {
        private readonly IConfiguration      _configuration;
        private readonly ISiteSettingService _siteSettings;

        public EmailSenderService(IConfiguration configuration, ISiteSettingService siteSettings)
        {
            _configuration = configuration;
            _siteSettings  = siteSettings;
        }

        public bool IsConfigured
        {
            get
            {
                var username = _configuration["EmailSettings:Username"] ?? _configuration["EmailSettings:From"];
                var password = _configuration["EmailSettings:Password"] ??
                               Environment.GetEnvironmentVariable("EMAIL_APP_PASSWORD");

                return !string.IsNullOrWhiteSpace(username) && !string.IsNullOrWhiteSpace(password);
            }
        }

        public async Task SendEmailAsync(string toEmail, string subject, string htmlBody, string? displayName = null)
        {
            // An admin can override the sender from the admin settings page; fall back
            // to the configured mailbox when they have not chosen one.
            var adminDefault = await _siteSettings.GetDefaultEmailAsync();
            var configuredFrom = _configuration["EmailSettings:From"] ?? "mohammedzaghlouldev@gmail.com";
            var fromEmail = string.IsNullOrWhiteSpace(adminDefault) ? configuredFrom : adminDefault;
            var fromName = displayName ?? _configuration["EmailSettings:FromName"] ?? "MZ Portfolio";
            var host = _configuration["EmailSettings:Host"] ?? "smtp.gmail.com";
            var port = _configuration.GetValue("EmailSettings:Port", 587);
            // The SMTP login stays on the configured account even when the admin changes
            //  the visible sender, because credentials and From address must agree.
            var username = _configuration["EmailSettings:Username"] ?? configuredFrom;
            var password = _configuration["EmailSettings:Password"] ??
                           Environment.GetEnvironmentVariable("EMAIL_APP_PASSWORD") ??
                           string.Empty;
            var useSsl = _configuration.GetValue("EmailSettings:UseSsl", true);

            if (string.IsNullOrWhiteSpace(username) || string.IsNullOrWhiteSpace(password))
            {
                throw new InvalidOperationException(
                    "Email delivery is not configured. Set EmailSettings:Password or EMAIL_APP_PASSWORD with your Gmail app password.");
            }

            var message = new MimeMessage();
            message.From.Add(new MailboxAddress(fromName, fromEmail));
            message.To.Add(MailboxAddress.Parse(toEmail));
            message.Subject = subject;
            message.Body = new TextPart(MimeKit.Text.TextFormat.Html)
            {
                Text = htmlBody
            };

            using var client = new SmtpClient();
            await client.ConnectAsync(host, port, useSsl ? SecureSocketOptions.StartTls : SecureSocketOptions.None);
            await client.AuthenticateAsync(username, password);
            await client.SendAsync(message);
            await client.DisconnectAsync(true);
        }

        public Task SendAccountVerificationAsync(string email, string userId, string token)
        {
            var frontendBaseUrl = _configuration["Frontend:BaseUrl"] ?? _configuration["Seo:FrontendBaseUrl"] ?? "http://localhost:4200";
            var safeToken = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
            var confirmLink = $"{frontendBaseUrl}/verify-email?userId={Uri.EscapeDataString(userId)}&token={Uri.EscapeDataString(safeToken)}";

            var html = $@"
                <html>
                  <body style='font-family:Arial,sans-serif; background:#f5f7fb; padding:32px;'>
                    <div style='max-width:640px; margin:0 auto; background:#fff; border-radius:12px; padding:32px; border:1px solid #e5e7eb;'>
                      <h2 style='margin-top:0; color:#0f172a;'>Verify your email</h2>
                      <p style='color:#475569; font-size:16px; line-height:1.7;'>Thanks for registering. Please verify your email address to activate your account.</p>
                      <p style='margin:28px 0; text-align:center;'><a href='{confirmLink}' style='display:inline-block; background:#0f766e; color:#fff; text-decoration:none; padding:14px 24px; border-radius:8px; font-weight:700;'>Verify Email</a></p>
                      <p style='color:#64748b; font-size:14px;'>If the button does not work, copy and paste this URL:</p>
                      <p style='color:#334155; font-size:14px; word-break:break-all;'>{confirmLink}</p>
                    </div>
                  </body>
                </html>";

            return SendEmailAsync(email, "Verify your email", html, _configuration["EmailSettings:FromName"] ?? "MZ Portfolio");
        }

        public Task SendOtpAsync(string email, string otp)
        {
            var html = $@"
                <html>
                  <body style='font-family:Arial,sans-serif; background:#f5f7fb; padding:32px;'>
                    <div style='max-width:640px; margin:0 auto; background:#fff; border-radius:12px; padding:32px; border:1px solid #e5e7eb;'>
                      <h2 style='margin-top:0; color:#0f172a;'>Your verification code</h2>
                      <p style='color:#475569; font-size:16px; line-height:1.7;'>Use the code below to finish signing in. It expires in 5 minutes and can be used once.</p>
                      <p style='margin:28px 0; text-align:center; font-size:34px; letter-spacing:10px; font-weight:700; color:#0f766e;'>{otp}</p>
                      <p style='color:#64748b; font-size:14px;'>If you did not request this code, you can ignore this email; your password is unchanged.</p>
                    </div>
                  </body>
                </html>";

            return SendEmailAsync(email, "Your verification code", html, _configuration["EmailSettings:FromName"] ?? "MZ Portfolio");
        }

        public Task SendPasswordResetAsync(string email, string token)
        {
            var frontendBaseUrl = _configuration["Frontend:BaseUrl"] ?? _configuration["Seo:FrontendBaseUrl"] ?? "http://localhost:4200";
            var safeToken = WebEncoders.Base64UrlEncode(Encoding.UTF8.GetBytes(token));
            var resetLink = $"{frontendBaseUrl}/reset-password?email={Uri.EscapeDataString(email)}&token={Uri.EscapeDataString(safeToken)}";

            var html = $@"
                <html>
                  <body style='font-family:Arial,sans-serif; background:#f5f7fb; padding:32px;'>
                    <div style='max-width:640px; margin:0 auto; background:#fff; border-radius:12px; padding:32px; border:1px solid #e5e7eb;'>
                      <h2 style='margin-top:0; color:#0f172a;'>Reset your password</h2>
                      <p style='color:#475569; font-size:16px; line-height:1.7;'>We received a request to reset the password for your account.</p>
                      <p style='margin:28px 0; text-align:center;'><a href='{resetLink}' style='display:inline-block; background:#2563eb; color:#fff; text-decoration:none; padding:14px 24px; border-radius:8px; font-weight:700;'>Reset Password</a></p>
                      <p style='color:#64748b; font-size:14px;'>If you did not request this, you can ignore this email.</p>
                      <p style='color:#334155; font-size:14px; word-break:break-all;'>{resetLink}</p>
                    </div>
                  </body>
                </html>";

            return SendEmailAsync(email, "Reset your password", html, _configuration["EmailSettings:FromName"] ?? "MZ Portfolio");
        }
    }
}
