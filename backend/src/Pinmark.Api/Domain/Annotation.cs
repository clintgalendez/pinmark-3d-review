namespace Pinmark.Api.Domain;

/// <summary>A review note pinned to a point on an asset's surface.</summary>
public sealed class Annotation
{
    public const int TitleMaxLength = 120;
    public const int BodyMaxLength = 2000;
    public const int PartNameMaxLength = 100;

    public Guid Id { get; init; }

    public required string AssetId { get; init; }

    public required string Title { get; set; }

    public string? Body { get; set; }

    /// <summary>Name of the mesh the pin was placed on, when known.</summary>
    public string? PartName { get; init; }

    public Severity Severity { get; set; }

    public AnnotationStatus Status { get; set; }

    /// <summary>World-space point on the model surface.</summary>
    public required Vector3D Position { get; init; }

    /// <summary>Unit surface normal at <see cref="Position"/>; the camera looks at the pin along it.</summary>
    public required Vector3D Normal { get; init; }

    public DateTimeOffset CreatedAt { get; init; }

    public DateTimeOffset UpdatedAt { get; set; }

    /// <summary>Optimistic concurrency token, mapped to PostgreSQL's <c>xmin</c> system column.</summary>
    public uint Version { get; set; }
}

public enum Severity
{
    Low,
    Medium,
    High,
    Critical,
}

public enum AnnotationStatus
{
    Open,
    Resolved,
}

public readonly record struct Vector3D(double X, double Y, double Z)
{
    public double Length() => Math.Sqrt((X * X) + (Y * Y) + (Z * Z));

    public Vector3D Normalized()
    {
        var length = Length();
        return new(X / length, Y / length, Z / length);
    }

    public bool IsWithin(double limit) => Math.Abs(X) <= limit && Math.Abs(Y) <= limit && Math.Abs(Z) <= limit;
}
