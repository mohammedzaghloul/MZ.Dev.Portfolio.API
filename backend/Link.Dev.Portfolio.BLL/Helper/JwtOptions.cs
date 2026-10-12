namespace Link.Dev.Profolie.BLL.Helper
{
    /// <summary>
    /// Strongly-typed view of the "Jwt" configuration section.
    ///
    /// A single options instance is bound once in the API and injected into both
    /// the token issuer and the token validator. Previously each read the
    /// configuration independently with different fallback defaults, so
    /// removing "Jwt:ValidIssuer" from config made the issuer fall back to ""
    /// while the validator still expected "LinkDevPortfolioApi" — every token
    /// then failed validation. Sharing one type removes that whole class of bug.
    /// </summary>
    public class JwtOptions
    {
        public const string SectionName = "Jwt";

        /// <summary>HMAC-SHA512 signing key. Must come from user-secrets or env vars.</summary>
        public string Secret { get; set; } = string.Empty;

        public string ValidIssuer { get; set; } = "LinkDevPortfolioApi";

        public string ValidAudience { get; set; } = "LinkDevPortfolioClient";

        /// <summary>
        /// Token lifetime in days. Kept short on purpose: the API has no refresh
        /// token and no server-side revocation, so the token's lifetime is the
        /// only bound on how long a leaked credential stays useful.
        /// </summary>
        public int ExpiryDays { get; set; } = 1;
    }
}
