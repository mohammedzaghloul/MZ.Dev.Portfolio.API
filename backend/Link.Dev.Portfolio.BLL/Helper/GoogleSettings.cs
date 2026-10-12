namespace Link.Dev.Portfolio.BLL.Helpers
{
    public class GoogleSettings
    {
        /// <summary>
        /// OAuth 2.0 Client ID of the "Web application" Google Cloud credential.
        /// When empty, Google sign-in is disabled server-side and the frontend
        /// hides the button.
        /// </summary>
        public string ClientId { get; set; } = string.Empty;

        /// <summary>
        /// OAuth 2.0 Client Secret for the Google Cloud credential.
        /// </summary>
        public string ClientSecret { get; set; } = string.Empty;
    }
}
