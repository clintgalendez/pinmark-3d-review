using Npgsql;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(Pinmark.Api.IntegrationTests.Infrastructure.PostgresFixture))]

namespace Pinmark.Api.IntegrationTests.Infrastructure;

/// <summary>One PostgreSQL container for the whole test run; each test gets its own database.</summary>
public sealed class PostgresFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:18-alpine").Build();

    public string CreateDatabaseConnectionString() =>
        new NpgsqlConnectionStringBuilder(_container.GetConnectionString())
        {
            Database = $"pinmark_test_{Guid.NewGuid():N}",
        }.ConnectionString;

    public async ValueTask InitializeAsync() => await _container.StartAsync();

    public ValueTask DisposeAsync() => _container.DisposeAsync();
}
