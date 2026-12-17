using Microsoft.EntityFrameworkCore;

namespace Pinmark.Api.Data;

public static class DatabaseSetup
{
    public static IServiceCollection AddPinmarkDatabase(this IServiceCollection services)
    {
        // Options are built once (singleton) so the seeding delegates are not recreated per request.
        services.AddDbContext<PinmarkDbContext>(
            (provider, options) =>
            {
                var configuration = provider.GetRequiredService<IConfiguration>();
                var connectionString = configuration.GetConnectionString("Pinmark")
                    ?? throw new InvalidOperationException("Connection string 'ConnectionStrings:Pinmark' is not configured.");
                options.UseNpgsql(connectionString);

                if (configuration.GetValue<bool>("Database:SeedSampleData"))
                {
                    var time = provider.GetRequiredService<TimeProvider>();
                    options.UseSeeding((context, _) => SampleData.Seed((PinmarkDbContext)context, time.GetUtcNow()));
                    options.UseAsyncSeeding((context, _, cancellationToken) =>
                        SampleData.SeedAsync((PinmarkDbContext)context, time.GetUtcNow(), cancellationToken));
                }
            },
            optionsLifetime: ServiceLifetime.Singleton);

        services.AddHealthChecks().AddDbContextCheck<PinmarkDbContext>("database");
        return services;
    }

    /// <summary>Applies pending migrations (and the seeder) when <c>Database:MigrateOnStartup</c> is enabled.</summary>
    public static async Task MigrateDatabaseIfEnabledAsync(this WebApplication app)
    {
        if (!app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
        {
            return;
        }

        await using var scope = app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<PinmarkDbContext>().Database.MigrateAsync();
    }
}
