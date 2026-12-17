using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Pinmark.Api.Data;
using Pinmark.Api.Domain;

namespace Pinmark.Api.Features.Annotations;

public static class AnnotationEndpoints
{
    public static void MapAnnotationEndpoints(this IEndpointRouteBuilder app)
    {
        var api = app.MapGroup("/api").WithTags("Annotations");

        api.MapGet("/assets/{assetId}/annotations", ListAsync).WithName("ListAnnotations");
        api.MapPost("/assets/{assetId}/annotations", CreateAsync).WithName("CreateAnnotation").ProducesValidationProblem();
        api.MapGet("/annotations/{id:guid}", GetAsync).WithName("GetAnnotation");
        api.MapPut("/annotations/{id:guid}", UpdateAsync).WithName("UpdateAnnotation").ProducesValidationProblem();
        api.MapDelete("/annotations/{id:guid}", DeleteAsync).WithName("DeleteAnnotation");
    }

    private static async Task<Results<Ok<List<AnnotationResponse>>, ValidationProblem, ProblemHttpResult>> ListAsync(
        string assetId, string? status, PinmarkDbContext db, CancellationToken cancellationToken)
    {
        // Bound as a string: enum binding would accept numbers ("0") and log a bad value as a server error.
        var statusName = status is null
            ? null
            : Enum.GetNames<AnnotationStatus>().FirstOrDefault(name => name.Equals(status, StringComparison.OrdinalIgnoreCase));
        if (status is not null && statusName is null)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]>
            {
                ["status"] = [$"Status must be one of: {string.Join(", ", Enum.GetNames<AnnotationStatus>())}."],
            });
        }

        if (!await db.Assets.AnyAsync(a => a.Id == assetId, cancellationToken))
        {
            return AssetNotFound(assetId);
        }

        var query = db.Annotations.AsNoTracking().Where(a => a.AssetId == assetId);
        if (statusName is not null)
        {
            var filter = Enum.Parse<AnnotationStatus>(statusName);
            query = query.Where(a => a.Status == filter);
        }

        var annotations = await query.OrderBy(a => a.CreatedAt).ThenBy(a => a.Id).ToListAsync(cancellationToken);
        return TypedResults.Ok(annotations.ConvertAll(AnnotationResponse.From));
    }

    private static async Task<Results<Created<AnnotationResponse>, ProblemHttpResult>> CreateAsync(
        string assetId,
        CreateAnnotationRequest request,
        PinmarkDbContext db,
        TimeProvider time,
        ILogger<Annotation> logger,
        CancellationToken cancellationToken)
    {
        if (!await db.Assets.AnyAsync(a => a.Id == assetId, cancellationToken))
        {
            return AssetNotFound(assetId);
        }

        var annotation = request.ToAnnotation(assetId, time.GetUtcNow());
        db.Annotations.Add(annotation);
        await db.SaveChangesAsync(cancellationToken);

        AnnotationLog.Created(logger, annotation.Id, assetId, annotation.Severity);
        return TypedResults.Created($"/api/annotations/{annotation.Id}", AnnotationResponse.From(annotation));
    }

    private static async Task<Results<Ok<AnnotationResponse>, ProblemHttpResult>> GetAsync(
        Guid id, PinmarkDbContext db, CancellationToken cancellationToken)
    {
        var annotation = await db.Annotations.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
        return annotation is null ? AnnotationNotFound(id) : TypedResults.Ok(AnnotationResponse.From(annotation));
    }

    private static async Task<Results<Ok<AnnotationResponse>, ProblemHttpResult>> UpdateAsync(
        Guid id,
        UpdateAnnotationRequest request,
        PinmarkDbContext db,
        TimeProvider time,
        ILogger<Annotation> logger,
        CancellationToken cancellationToken)
    {
        var annotation = await db.Annotations.FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
        if (annotation is null)
        {
            return AnnotationNotFound(id);
        }

        // Compare against the version the client saw, not the one just loaded, so the UPDATE's
        // WHERE xmin = @version clause rejects any change made since the client read it.
        db.Entry(annotation).Property(a => a.Version).OriginalValue = request.Version!.Value;
        request.ApplyTo(annotation, time.GetUtcNow());

        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            AnnotationLog.ConcurrencyConflict(logger, id, request.Version.Value);
            return TypedResults.Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: "The annotation was changed by someone else.",
                detail: "Reload the annotation and apply your changes again.");
        }

        AnnotationLog.Updated(logger, id, annotation.Status, annotation.Severity);
        return TypedResults.Ok(AnnotationResponse.From(annotation));
    }

    private static async Task<Results<NoContent, ProblemHttpResult>> DeleteAsync(
        Guid id, PinmarkDbContext db, ILogger<Annotation> logger, CancellationToken cancellationToken)
    {
        var deleted = await db.Annotations.Where(a => a.Id == id).ExecuteDeleteAsync(cancellationToken);
        if (deleted == 0)
        {
            return AnnotationNotFound(id);
        }

        AnnotationLog.Deleted(logger, id);
        return TypedResults.NoContent();
    }

    private static ProblemHttpResult AssetNotFound(string assetId) =>
        TypedResults.Problem(statusCode: StatusCodes.Status404NotFound, title: "Asset not found.", detail: $"No asset has the id '{assetId}'.");

    private static ProblemHttpResult AnnotationNotFound(Guid id) =>
        TypedResults.Problem(statusCode: StatusCodes.Status404NotFound, title: "Annotation not found.", detail: $"No annotation has the id '{id}'.");
}
