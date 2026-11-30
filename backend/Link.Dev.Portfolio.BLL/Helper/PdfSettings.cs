namespace Link.Dev.Portfolio.BLL.Helper
{
    public class PdfSettings
    {
        public string AppBaseUrl { get; set; } = "http://localhost:4200";
        public string ExecutablePath { get; set; } = string.Empty;
        public string AccessToken { get; set; } = string.Empty;

        public int NavigationTimeoutMs { get; set; } = 30000;

        public int RenderDelayMs { get; set; } = 250;
    }
}