using Microsoft.EntityFrameworkCore;
using Pinmark.Api.Data;

namespace Pinmark.Api.Features.Assets;

public sealed record AssetResponse(string Id, string Name, string Description, string ModelUrl);

public static class AssetEndpoints
{
    public static void MapAssetEndpoints(this IEndpointRouteBuilder app) =>
        app.MapGet("/api/assets", ListAsync).WithTags("Assets").WithName("ListAssets");

    private static async Task<IReadOnlyList<AssetResponse>> ListAsync(PinmarkDbContext db, CancellationToken cancellationToken) =>
        await db.Assets
            .AsNoTracking()
            .OrderBy(a => a.Name)
            .Select(a => new AssetResponse(a.Id, a.Name, a.Description, a.ModelUrl))
            .ToListAsync(cancellationToken);
}
