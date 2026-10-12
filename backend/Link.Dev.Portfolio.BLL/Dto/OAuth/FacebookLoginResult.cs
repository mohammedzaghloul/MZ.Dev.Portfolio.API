namespace Link.Dev.Profolie.BLL.Dto.OAuth
{
    /// <summary>
    /// Result of a Facebook sign-in attempt. Either carries the app JWT
    /// (NeedsEmail=false) or asks the client to collect an email address
    /// first (NeedsEmail=true with a one-time LinkToken).
    /// </summary>
    public class FacebookLoginResult
    {
        public bool NeedsEmail { get; set; }
        public string? LinkToken { get; set; }
        public string? Name { get; set; }
        public string? Token { get; set; }
        public DateTime? Expiration { get; set; }
        public string? Role { get; set; }
    }
}
