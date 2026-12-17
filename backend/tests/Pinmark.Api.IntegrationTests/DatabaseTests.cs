using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Pinmark.Api.Data;
using Pinmark.Api.Domain;
using Pinmark.Api.IntegrationTests.Infrastructure;

namespace Pinmark.Api.IntegrationTests;

public sealed class DatabaseTests(PostgresFixture postgres)
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Startup_migrates_a_fresh_database_and_inserts_the_asset_catalogue()
    {
        await using var factory = PinmarkApiFactory.WithFreshDatabase(postgres);
        _ = factory.Server; // Starting the host applies migrations.

        var assetIds = await factory.WithDbContextAsync(db => db.Assets.Select(a => a.Id).OrderBy(id => id).ToListAsync(Ct));
        var pending = await factory.WithDbContextAsync(db => db.Database.GetPendingMigrationsAsync(Ct));

        Assert.Equal([SampleData.PumpSkidId, SampleData.QuadcopterId], assetIds);
        Assert.Empty(pending);
    }

    [Fact]
    public async Task Sample_annotations_are_seeded_only_when_enabled()
    {
        await using var withoutSeed = PinmarkApiFactory.WithFreshDatabase(postgres);
        await using var withSeed = PinmarkApiFactory.WithFreshDatabase(postgres, seedSampleData: true);

        var unseeded = await withoutSeed.WithDbContextAsync(db => db.Annotations.CountAsync(Ct));
        var seeded = await withSeed.WithDbContextAsync(db => db.Annotations.CountAsync(Ct));

        Assert.Equal(0, unseeded);
        Assert.Equal(SampleData.CreateAnnotations(DateTimeOffset.UtcNow).Length, seeded);
    }

    [Fact]
    public async Task Running_migrations_again_does_not_duplicate_sample_data()
    {
        await using var factory = PinmarkApiFactory.WithFreshDatabase(postgres, seedSampleData: true);
        var before = await factory.WithDbContextAsync(db => db.Annotations.CountAsync(Ct));

        var after = await factory.WithDbContextAsync(async db =>
        {
            await db.Database.MigrateAsync(Ct); // Runs the seeder again.
            return await db.Annotations.CountAsync(Ct);
        });

        Assert.Equal(before, after);
    }

    [Fact]
    public async Task Concurrent_updates_with_a_stale_version_are_rejected()
    {
        await using var factory = PinmarkApiFactory.WithFreshDatabase(postgres, seedSampleData: true);
        var id = await factory.WithDbContextAsync(db => db.Annotations.Select(a => a.Id).FirstAsync(Ct));

        await using var first = await LoadAsync(factory, id);
        await using var second = await LoadAsync(factory, id);
        first.Annotations.Local.Single().Title = "First edit";
        second.Annotations.Local.Single().Title = "Second edit";

        await first.SaveChangesAsync(Ct);
        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(() => second.SaveChangesAsync(Ct));
    }

    private static async Task<PinmarkDbContext> LoadAsync(PinmarkApiFactory factory, Guid id)
    {
        // A context per "user", deliberately outliving a single scope to simulate two open editors.
        var context = new PinmarkDbContext(
            factory.Services.GetRequiredService<DbContextOptions<PinmarkDbContext>>());
        await context.Annotations.SingleAsync(a => a.Id == id, Ct);
        return context;
    }
}
