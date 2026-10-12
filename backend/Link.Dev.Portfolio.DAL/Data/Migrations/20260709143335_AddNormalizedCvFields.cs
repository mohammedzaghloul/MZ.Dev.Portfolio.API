using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Link.Dev.Portfolio.DAL.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddNormalizedCvFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "About",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Availability",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BirthDate",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CustomSectionText",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CustomSectionTitle",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Declaration",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Nationality",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PassportId",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Profile",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Visa",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Website",
                table: "CvProfiles",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CvCertificates",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvCertificates", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvCertificates_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CvCourses",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvCourses", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvCourses_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CvCustomItems",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvCustomItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvCustomItems_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CvInternships",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvInternships", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvInternships_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CvLanguages",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvLanguages", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvLanguages_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CvOrganisations",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvOrganisations", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvOrganisations_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CvPublications",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvPublications", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvPublications_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CvReferences",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvReferences", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvReferences_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CvSoftSkills",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Text = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CvProfileId = table.Column<int>(type: "int", nullable: false),
                    CreatedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedBy = table.Column<int>(type: "int", nullable: false),
                    LastModifiedOn = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CvSoftSkills", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CvSoftSkills_CvProfiles_CvProfileId",
                        column: x => x.CvProfileId,
                        principalTable: "CvProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CvCertificates_CvProfileId",
                table: "CvCertificates",
                column: "CvProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_CvCourses_CvProfileId",
                table: "CvCourses",
                column: "CvProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_CvCustomItems_CvProfileId",
                table: "CvCustomItems",
                column: "CvProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_CvInternships_CvProfileId",
                table: "CvInternships",
                column: "CvProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_CvLanguages_CvProfileId",
                table: "CvLanguages",
                column: "CvProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_CvOrganisations_CvProfileId",
                table: "CvOrganisations",
                column: "CvProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_CvPublications_CvProfileId",
                table: "CvPublications",
                column: "CvProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_CvReferences_CvProfileId",
                table: "CvReferences",
                column: "CvProfileId");

            migrationBuilder.CreateIndex(
                name: "IX_CvSoftSkills_CvProfileId",
                table: "CvSoftSkills",
                column: "CvProfileId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CvCertificates");

            migrationBuilder.DropTable(
                name: "CvCourses");

            migrationBuilder.DropTable(
                name: "CvCustomItems");

            migrationBuilder.DropTable(
                name: "CvInternships");

            migrationBuilder.DropTable(
                name: "CvLanguages");

            migrationBuilder.DropTable(
                name: "CvOrganisations");

            migrationBuilder.DropTable(
                name: "CvPublications");

            migrationBuilder.DropTable(
                name: "CvReferences");

            migrationBuilder.DropTable(
                name: "CvSoftSkills");

            migrationBuilder.DropColumn(
                name: "About",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "Availability",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "BirthDate",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "CustomSectionText",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "CustomSectionTitle",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "Declaration",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "Nationality",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "PassportId",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "Profile",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "Visa",
                table: "CvProfiles");

            migrationBuilder.DropColumn(
                name: "Website",
                table: "CvProfiles");
        }
    }
}
