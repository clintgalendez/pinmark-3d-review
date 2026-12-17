using System.ComponentModel.DataAnnotations;
using Pinmark.Api.Domain;
using Pinmark.Api.Features.Annotations;

namespace Pinmark.Api.UnitTests;

public sealed class AnnotationRequestTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 1, 9, 30, 0, TimeSpan.Zero);

    private static CreateAnnotationRequest ValidCreate(Vector3D? position = null, Vector3D? normal = null) => new(
        Title: "  Weld seam visible  ",
        Body: "   ",
        PartName: " Base frame ",
        Severity: Severity.Medium,
        Position: position ?? new Vector3D(0.5, 0.1, -0.2),
        Normal: normal ?? new Vector3D(0, 5, 0));

    [Fact]
    public void Create_request_with_valid_vectors_has_no_errors() =>
        Assert.Empty(ValidCreate().Validate(new ValidationContext(ValidCreate())));

    [Fact]
    public void Create_request_rejects_a_zero_normal()
    {
        var request = ValidCreate(normal: new Vector3D(0, 0, 0));

        var error = Assert.Single(request.Validate(new ValidationContext(request)));

        Assert.Equal([nameof(CreateAnnotationRequest.Normal)], error.MemberNames);
    }

    [Fact]
    public void Create_request_rejects_a_normal_too_large_to_normalise()
    {
        // 1e200 squared overflows to infinity, which would normalise to a zero vector.
        var request = ValidCreate(normal: new Vector3D(1e200, 0, 0));

        var error = Assert.Single(request.Validate(new ValidationContext(request)));

        Assert.Equal([nameof(CreateAnnotationRequest.Normal)], error.MemberNames);
    }

    [Fact]
    public void Create_request_rejects_coordinates_beyond_the_limit()
    {
        var request = ValidCreate(position: new Vector3D(0, CreateAnnotationRequest.CoordinateLimit + 1, 0));

        var error = Assert.Single(request.Validate(new ValidationContext(request)));

        Assert.Equal([nameof(CreateAnnotationRequest.Position)], error.MemberNames);
    }

    [Fact]
    public void ToAnnotation_trims_text_normalises_the_normal_and_opens_the_annotation()
    {
        var annotation = ValidCreate().ToAnnotation("pump-skid", Now);

        Assert.Equal("pump-skid", annotation.AssetId);
        Assert.Equal("Weld seam visible", annotation.Title);
        Assert.Null(annotation.Body);
        Assert.Equal("Base frame", annotation.PartName);
        Assert.Equal(new Vector3D(0, 1, 0), annotation.Normal);
        Assert.Equal(AnnotationStatus.Open, annotation.Status);
        Assert.Equal(Now, annotation.CreatedAt);
        Assert.Equal(Now, annotation.UpdatedAt);
        Assert.Equal(7, annotation.Id.Version);
    }

    [Fact]
    public void ApplyTo_replaces_editable_fields_and_leaves_placement_and_creation_untouched()
    {
        var annotation = ValidCreate().ToAnnotation("pump-skid", Now);
        var later = Now.AddHours(2);

        new UpdateAnnotationRequest(" Fixed ", "Ground flush.", Severity.Low, AnnotationStatus.Resolved, Version: 42)
            .ApplyTo(annotation, later);

        Assert.Equal("Fixed", annotation.Title);
        Assert.Equal("Ground flush.", annotation.Body);
        Assert.Equal(Severity.Low, annotation.Severity);
        Assert.Equal(AnnotationStatus.Resolved, annotation.Status);
        Assert.Equal(later, annotation.UpdatedAt);
        Assert.Equal(Now, annotation.CreatedAt);
        Assert.Equal(new Vector3D(0.5, 0.1, -0.2), annotation.Position);
    }
}
