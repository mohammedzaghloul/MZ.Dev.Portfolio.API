namespace Link.Dev.Profolie.DAL.Model
{
    /// <summary>
    /// Which channel new members must verify through.
    /// </summary>
    public enum VerificationMethod
    {
        /// <summary>OTP sent to the WhatsApp phone number only.</summary>
        PhoneOtp = 0,

        /// <summary>Confirmation link sent to the email address only.</summary>
        EmailLink = 1,

        /// <summary>Both the WhatsApp OTP and the email link are required.</summary>
        Both = 2
    }

    /// <summary>
    /// Single-row table holding site-wide settings managed by an admin.
    /// </summary>
    public class SiteSetting : ModelBase
    {
        /// <summary>How new accounts verify themselves on registration.</summary>
        public VerificationMethod VerificationMethod { get; set; } = VerificationMethod.PhoneOtp;

        /// <summary>
        /// The mailbox verification and password-reset emails are sent from.
        /// Falls back to EmailSettings:From when left empty.
        /// </summary>
        public string? DefaultEmail { get; set; }

        public DateTime? UpdatedOn { get; set; }
    }
}