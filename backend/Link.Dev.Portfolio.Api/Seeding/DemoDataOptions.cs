namespace Link.Dev.Portfolio.Api.Seeding
{
    /// <summary>
    /// Controls optional demo content. Startup only honors this option when the
    /// explicit PORTFOLIO_ENABLE_DEMO_DATA=true environment opt-in is present.
    /// </summary>
    public class DemoDataOptions
    {
        public const string SectionName = "DemoData";
        public const string EnableEnvironmentVariable = "PORTFOLIO_ENABLE_DEMO_DATA";

        public static bool IsExplicitlyEnabled(string? value) =>
            bool.TryParse(value, out var enabled) && enabled;

        /// <summary>Final startup gate; Program.cs sets this from the explicit environment opt-in.</summary>
        public bool Enabled { get; set; }

        /// <summary>Account the sample content is attached to. Created if absent.</summary>
        public string UserName { get; set; } = "mohammed_zaghloul";

        public string Email { get; set; } = "mohammed@example.com";

        public string Password { get; set; } = process.env.E2E_PASSWORD ?? '';

        /// <summary>
        /// Replaces existing content for the demo account instead of skipping.
        /// Off by default so re-running the seeder cannot wipe real edits.
        /// </summary>
        public bool Overwrite { get; set; }
    }
}
