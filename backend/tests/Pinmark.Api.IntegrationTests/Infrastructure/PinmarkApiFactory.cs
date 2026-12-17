using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Pinmark.Api.Data;

namespace Pinmark.Api.IntegrationTests.Infrastructure;

/// <summary>Runs the real API in memory against the given database, migrating it on startup.</summary>
public sealed class PinmarkApiFactory(string connectionString, bool migrateOnStartup = true, bool seedSampleData = false)
    : WebApplicationFactory<Program>
{
    public static PinmarkApiFactory WithFreshDatabase(PostgresFixture postgres, bool seedSampleData = false) =>
        new(postgres.CreateDatabaseConnectionString(), seedSampleData: seedSampleData);

    public async Task<T> WithDbContextAsync<T>(Func<PinmarkDbContext, Task<T>> action)
    {
        await using var scope = Services.CreateAsyncScope();
        return await action(scope.ServiceProvider.GetRequiredService<PinmarkDbContext>());
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:Pinmark", connectionString);
        builder.UseSetting("Database:MigrateOnStartup", migrateOnStartup.ToString());
        builder.UseSetting("Database:SeedSampleData", seedSampleData.ToString());
    }
}
