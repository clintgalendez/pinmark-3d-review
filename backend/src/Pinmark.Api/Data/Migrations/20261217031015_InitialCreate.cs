using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Pinmark.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261217031015_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Assets",
            columns: table => new
            {
                Id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                ModelUrl = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Assets", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Annotations",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                AssetId = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                Title = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                Body = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                PartName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                Severity = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false),
                Normal_X = table.Column<double>(type: "double precision", nullable: false),
                Normal_Y = table.Column<double>(type: "double precision", nullable: false),
                Normal_Z = table.Column<double>(type: "double precision", nullable: false),
                Position_X = table.Column<double>(type: "double precision", nullable: false),
                Position_Y = table.Column<double>(type: "double precision", nullable: false),
                Position_Z = table.Column<double>(type: "double precision", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Annotations", x => x.Id);
                table.ForeignKey(
                    name: "FK_Annotations_Assets_AssetId",
                    column: x => x.AssetId,
                    principalTable: "Assets",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.InsertData(
            table: "Assets",
            columns: new[] { "Id", "Description", "ModelUrl", "Name" },
            values: new object[,]
            {
                { "pump-skid", "Synthetic sample: a skid-mounted centrifugal pump with motor, coupling guard and piping.", "models/pump-skid.glb", "Pump skid PS-200" },
                { "quadcopter-frame", "Synthetic sample: a four-arm drone frame with motors, propellers, battery and landing gear.", "models/quadcopter-frame.glb", "Quadcopter frame QF-4" }
            });

        migrationBuilder.CreateIndex(
            name: "IX_Annotations_AssetId_Status",
            table: "Annotations",
            columns: new[] { "AssetId", "Status" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Annotations");

        migrationBuilder.DropTable(
            name: "Assets");
    }
}
