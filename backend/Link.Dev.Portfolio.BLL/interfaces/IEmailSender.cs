namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface IEmailSender
    {
        /// <summary>
        /// True when an SMTP mailbox is usable. Callers use it to skip email-gated
        /// verification instead of locking users out of a channel that cannot send.
        /// </summary>
        bool IsConfigured { get; }

        Task SendEmailAsync(string toEmail, string subject, string htmlBody, string? displayName = null);
        Task SendAccountVerificationAsync(string email, string userId, string token);
        Task SendPasswordResetAsync(string email, string token);

        /// <summary>
        /// Sends the 6-digit second-factor / account-verification code. Replaces the
        /// old WhatsApp (Twilio) channel, so every code now lands in the same inbox
        /// the account is registered under.
        /// </summary>
        Task SendOtpAsync(string email, string otp);
    }
}
