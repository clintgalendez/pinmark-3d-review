using Pinmark.Api.Domain;

namespace Pinmark.Api.Features.Annotations;

/// <summary>Source-generated, structured log events for annotation changes.</summary>
internal static partial class AnnotationLog
{
    [LoggerMessage(Level = LogLevel.Information, Message = "Created annotation {AnnotationId} on asset {AssetId} with severity {Severity}")]
    public static partial void Created(ILogger logger, Guid annotationId, string assetId, Severity severity);

    [LoggerMessage(Level = LogLevel.Information, Message = "Updated annotation {AnnotationId}: status {Status}, severity {Severity}")]
    public static partial void Updated(ILogger logger, Guid annotationId, AnnotationStatus status, Severity severity);

    [LoggerMessage(Level = LogLevel.Information, Message = "Deleted annotation {AnnotationId}")]
    public static partial void Deleted(ILogger logger, Guid annotationId);

    [LoggerMessage(Level = LogLevel.Warning, Message = "Rejected stale update to annotation {AnnotationId} with version {Version}")]
    public static partial void ConcurrencyConflict(ILogger logger, Guid annotationId, uint version);
}
