using Microsoft.EntityFrameworkCore;
using Pinmark.Api.Domain;

namespace Pinmark.Api.Data;

/// <summary>
/// Synthetic sample data. Assets are reference data inserted by the initial migration.
/// Sample annotations are inserted by the EF Core seeder when <c>Database:SeedSampleData</c> is enabled
/// and the annotations table is empty, so this option is meant for local and demo environments.
/// </summary>
public static class SampleData
{
    public const string PumpSkidId = "pump-skid";
    public const string QuadcopterId = "quadcopter-frame";

    public static readonly Asset[] Assets =
    [
        new()
        {
            Id = PumpSkidId,
            Name = "Pump skid PS-200",
            Description = "Synthetic sample: a skid-mounted centrifugal pump with motor, coupling guard and piping.",
            ModelUrl = "models/pump-skid.glb",
        },
        new()
        {
            Id = QuadcopterId,
            Name = "Quadcopter frame QF-4",
            Description = "Synthetic sample: a four-arm drone frame with motors, propellers, battery and landing gear.",
            ModelUrl = "models/quadcopter-frame.glb",
        },
    ];

    private static readonly Vector3D Up = new(0, 1, 0);

    public static Annotation[] CreateAnnotations(DateTimeOffset now) =>
    [
        Create(PumpSkidId, "Coupling guard looks too close to the hub", "Coupling guard", Severity.High, AnnotationStatus.Open,
            new(0.05, 0.525, 0), Up, now.AddDays(-3),
            "The guard appears to touch the coupling hub in this revision. Confirm the clearance before release."),
        Create(PumpSkidId, "Add lifting lugs to the base frame", "Base frame", Severity.Medium, AnnotationStatus.Open,
            new(0.9, 0.1, 0.3), Up, now.AddDays(-2),
            "There is no lifting point on the skid. Add four lugs near the corners."),
        Create(PumpSkidId, "Motor nameplate faces the wall", "Motor housing", Severity.Low, AnnotationStatus.Resolved,
            new(-0.45, 0.4, 0.22), new(0, 0, 1), now.AddDays(-2).AddHours(3),
            "Rotate the motor so the nameplate can be read from the walkway."),
        Create(PumpSkidId, "Discharge flange rating not shown", "Discharge flange", Severity.Medium, AnnotationStatus.Open,
            new(0.45, 1.015, 0), Up, now.AddDays(-1), null),
        Create(QuadcopterId, "Propeller tip close to the battery", "Propeller front-right", Severity.High, AnnotationStatus.Open,
            new(0.198, 0.158, 0.198), Up, now.AddDays(-1).AddHours(2),
            "Check the propeller arc against the battery pack at full flex."),
        Create(QuadcopterId, "Battery strap missing", "Battery pack", Severity.Medium, AnnotationStatus.Open,
            new(0, 0.17, 0), Up, now.AddHours(-6), null),
        Create(QuadcopterId, "Gimbal hidden by the landing gear", "Camera gimbal", Severity.Low, AnnotationStatus.Resolved,
            new(0, 0.05, 0.1), new(0, 0, 1), now.AddHours(-3),
            "Front leg blocks part of the camera view. Moved the leg back in the next revision."),
    ];

    public static void Seed(PinmarkDbContext context, DateTimeOffset now)
    {
        if (context.Annotations.Any())
        {
            return;
        }

        context.Annotations.AddRange(CreateAnnotations(now));
        context.SaveChanges();
    }

    public static async Task SeedAsync(PinmarkDbContext context, DateTimeOffset now, CancellationToken cancellationToken)
    {
        if (await context.Annotations.AnyAsync(cancellationToken))
        {
            return;
        }

        context.Annotations.AddRange(CreateAnnotations(now));
        await context.SaveChangesAsync(cancellationToken);
    }

    private static Annotation Create(
        string assetId, string title, string partName, Severity severity, AnnotationStatus status,
        Vector3D position, Vector3D normal, DateTimeOffset createdAt, string? body) => new()
        {
            Id = Guid.CreateVersion7(createdAt),
            AssetId = assetId,
            Title = title,
            Body = body,
            PartName = partName,
            Severity = severity,
            Status = status,
            Position = position,
            Normal = normal,
            CreatedAt = createdAt,
            UpdatedAt = createdAt,
        };
}
