namespace Pinmark.Api.Domain;

/// <summary>A 3D model that can be reviewed. Assets are reference data managed by migrations.</summary>
public sealed class Asset
{
    public required string Id { get; init; }

    public required string Name { get; set; }

    public required string Description { get; set; }

    /// <summary>glTF binary URL, absolute or relative to the web app's base path.</summary>
    public required string ModelUrl { get; set; }
}
