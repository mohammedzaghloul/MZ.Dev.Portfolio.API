namespace Link.Dev.Profolie.BLL.Helper
{
    public class JwtOptions
    {
        public const string SectionName = "Jwt";
        public string Secret { get; set; } = string.Empty;

        public string ValidIssuer { get; set; } = "LinkDevPortfolioApi";

        public string ValidAudience { get; set; } = "LinkDevPortfolioClient";

        public int ExpiryDays { get; set; } = 1;
    }
}
