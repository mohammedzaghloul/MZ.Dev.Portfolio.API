namespace Link.Dev.Portfolio.BLL.Helpers
{
    public class FacebookSettings
    {
        /// <summary>
        /// Meta App ID (public). Temporary placeholder — owner replaces later.
        /// When empty, Facebook sign-in is disabled server-side.
        /// </summary>
        public string AppId { get; set; } = string.Empty;

        /// <summary>
        /// Meta App Secret. Server-side only, never exposed to the frontend.
        /// Loaded from appsettings.Secrets.json or env Facebook__AppSecret.
        /// </summary>
        public string AppSecret { get; set; } = string.Empty;
    }
}
