namespace Link.Dev.Profolie.DAL.Model
{
    /// <summary>
    /// Which channel new members must verify through.
    /// </summary>
    public enum VerificationMethod
    {
        /// <summary>
        /// Retired: the emailed 6-digit code was removed from login and registration.
        /// Kept so rows that stored 0 still bind; it is rejected on write and reported
        /// as <see cref="EmailLink"/> on read.
        /// </summary>
        PhoneOtp = 0,

        /// <summary>Confirmation link sent to the email address only.</summary>
        EmailLink = 1,

        /// <summary>Both the emailed 6-digit code and the email link are required.</summary>
        Both = 2
    }

    /// <summary>
    /// Single-row table holding site-wide settings managed by an admin.
    /// </summary>
    public class SiteSetting : ModelBase
    {
        /// <summary>How new accounts verify themselves on registration.</summary>
        public VerificationMethod VerificationMethod { get; set; } = VerificationMethod.EmailLink;

        /// <summary>
        /// The mailbox verification and password-reset emails are sent from.
        /// Falls back to EmailSettings:From when left empty.
        /// </summary>
        public string? DefaultEmail { get; set; }

        /// <summary>
        /// Whether public self-registration is open. Admins close it once the
        /// accounts they want exist; the register endpoint and page then refuse
        /// new sign-ups while existing users keep signing in normally.
        /// </summary>
        public bool AllowRegistration { get; set; } = true;

        public DateTime? UpdatedOn { get; set; }
    }
}