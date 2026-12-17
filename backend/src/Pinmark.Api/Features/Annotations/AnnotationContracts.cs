using System.ComponentModel.DataAnnotations;
using Pinmark.Api.Domain;

namespace Pinmark.Api.Features.Annotations;

public sealed record AnnotationResponse(
    Guid Id,
    string AssetId,
    string Title,
    string? Body,
    string? PartName,
    Severity Severity,
    AnnotationStatus Status,
    Vector3D Position,
    Vector3D Normal,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    uint Version)
{
    public static AnnotationResponse From(Annotation a) => new(
        a.Id, a.AssetId, a.Title, a.Body, a.PartName, a.Severity, a.Status, a.Position, a.Normal,
        a.CreatedAt, a.UpdatedAt, a.Version);
}

public sealed record CreateAnnotationRequest(
    [Required, StringLength(Annotation.TitleMaxLength)] string Title,
    [StringLength(Annotation.BodyMaxLength)] string? Body,
    [StringLength(Annotation.PartNameMaxLength)] string? PartName,
    [Required] Severity? Severity,
    [Required] Vector3D? Position,
    [Required] Vector3D? Normal) : IValidatableObject
{
    /// <summary>Models are authored in metres; anything beyond this is a client bug, not a real point.</summary>
    public const double CoordinateLimit = 10_000;

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (Position is { } position && !position.IsWithin(CoordinateLimit))
        {
            yield return new ValidationResult(
                $"Each coordinate must be between -{CoordinateLimit} and {CoordinateLimit}.", [nameof(Position)]);
        }

        // Bounding the components first also keeps Length() from overflowing to infinity.
        if (Normal is { } normal && (!normal.IsWithin(CoordinateLimit) || normal.Length() < 1e-6))
        {
            yield return new ValidationResult(
                $"The surface normal must be non-zero with each component between -{CoordinateLimit} and {CoordinateLimit}.",
                [nameof(Normal)]);
        }
    }

    /// <summary>Call only after validation has passed.</summary>
    public Annotation ToAnnotation(string assetId, DateTimeOffset now) => new()
    {
        Id = Guid.CreateVersion7(now),
        AssetId = assetId,
        Title = Title.Trim(),
        Body = NullIfBlank(Body),
        PartName = NullIfBlank(PartName),
        Severity = Severity!.Value,
        Status = AnnotationStatus.Open,
        Position = Position!.Value,
        Normal = Normal!.Value.Normalized(),
        CreatedAt = now,
        UpdatedAt = now,
    };

    internal static string? NullIfBlank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

/// <summary>Replaces the editable fields. <see cref="Version"/> must match the stored version.</summary>
public sealed record UpdateAnnotationRequest(
    [Required, StringLength(Annotation.TitleMaxLength)] string Title,
    [StringLength(Annotation.BodyMaxLength)] string? Body,
    [Required] Severity? Severity,
    [Required] AnnotationStatus? Status,
    [Required] uint? Version)
{
    /// <summary>Call only after validation has passed.</summary>
    public void ApplyTo(Annotation annotation, DateTimeOffset now)
    {
        annotation.Title = Title.Trim();
        annotation.Body = CreateAnnotationRequest.NullIfBlank(Body);
        annotation.Severity = Severity!.Value;
        annotation.Status = Status!.Value;
        annotation.UpdatedAt = now;
    }
}
