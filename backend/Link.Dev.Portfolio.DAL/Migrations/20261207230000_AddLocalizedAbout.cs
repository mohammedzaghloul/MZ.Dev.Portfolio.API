using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Link.Dev.Profolie.DAL.Migrations
{
    /// <summary>
    /// Splits the single-language profile bio into an English and an Arabic
    /// field so the public site can show a fully localized page in either
    /// language instead of falling back to Arabic text on the English site.
    /// The existing <c>About</c> column stays for older clients.
    /// </summary>
    [Migration("20261207230000_AddLocalizedAbout")]
    public partial class AddLocalizedAbout : Migration
    {
        /// <summary>The owner's English bio, as written in the dashboard.</summary>
        private const string OwnerEnglishBio =
            "Full-stack .NET and Angular developer based in Egypt. I build complete web applications, " +
            "from the API and SQL Server database up to the Angular front end. Currently building Ghazal POS, " +
            "an Arabic-first point-of-sale and store management system. Computer and Information graduate.";

        /// <summary>Profile whose bio is backfilled; the site's only public portfolio.</summary>
        private const string OwnerUserId = "f32097dc-a2d7-4944-98d5-96ec1fc60388";

        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AboutAr",
                table: "AspNetUsers",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AboutEn",
                table: "AspNetUsers",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            // Every existing bio is Arabic today, so it becomes the Arabic copy.
            migrationBuilder.Sql(
                "UPDATE AspNetUsers SET AboutAr = About WHERE AboutAr IS NULL AND About IS NOT NULL;");

            migrationBuilder.Sql(
                "UPDATE AspNetUsers SET AboutEn = N'" + OwnerEnglishBio.Replace("'", "''") + "' " +
                "WHERE Id = '" + OwnerUserId + "' AND (AboutEn IS NULL OR AboutEn = '');");

            // The public link is the name people know: /portfolio/mohammedzaghloul.
            // Sign-in uses the email address, so renaming the handle does not
            // affect how the owner logs in, and the API keeps resolving the old
            // handle as an alias.
            migrationBuilder.Sql(
                "UPDATE AspNetUsers SET UserName = 'mohammedzaghloul', " +
                "NormalizedUserName = 'MOHAMMEDZAGHLOUL' " +
                "WHERE Id = '" + OwnerUserId + "' AND UserName = 'mohammedzaghlouldev';");
        }

        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                "UPDATE AspNetUsers SET UserName = 'mohammedzaghlouldev', " +
                "NormalizedUserName = 'MOHAMMEDZAGHLOULDEV' " +
                "WHERE Id = '" + OwnerUserId + "' AND UserName = 'mohammedzaghloul';");

            migrationBuilder.DropColumn(name: "AboutAr", table: "AspNetUsers");
            migrationBuilder.DropColumn(name: "AboutEn", table: "AspNetUsers");
        }
    }
}
