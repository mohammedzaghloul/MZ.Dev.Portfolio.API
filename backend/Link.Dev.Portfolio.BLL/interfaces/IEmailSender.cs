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
    }
}
