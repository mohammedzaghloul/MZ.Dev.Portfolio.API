using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Link.Dev.Portfolio.DAL.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddFacebookId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Images",
                table: "Projects",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FacebookId",
                table: "AspNetUsers",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Images",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "FacebookId",
                table: "AspNetUsers");
        }
    }
}
