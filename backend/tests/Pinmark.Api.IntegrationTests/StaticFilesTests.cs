using System.Net;
using Microsoft.AspNetCore.Hosting;
using Pinmark.Api.IntegrationTests.Infrastructure;

namespace Pinmark.Api.IntegrationTests;

/// <summary>The container image serves the built web app from wwwroot; this mimics that layout.</summary>
public sealed class StaticFilesTests(PostgresFixture postgres) : IAsyncDisposable
{
    private readonly string _webRoot = Directory.CreateTempSubdirectory("pinmark-wwwroot-").FullName;
    private readonly PinmarkApiFactory _factory = PinmarkApiFactory.WithFreshDatabase(postgres);

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    public async ValueTask DisposeAsync()
    {
        await _factory.DisposeAsync();
        Directory.Delete(_webRoot, recursive: true);
    }

    private HttpClient CreateClient()
    {
        File.WriteAllText(Path.Combine(_webRoot, "index.html"), "<!doctype html><title>Pinmark</title>");
        Directory.CreateDirectory(Path.Combine(_webRoot, "models"));
        File.WriteAllBytes(Path.Combine(_webRoot, "models", "sample.glb"), [0x67, 0x6C, 0x54, 0x46]);
        return _factory.WithWebHostBuilder(builder => builder.UseWebRoot(_webRoot)).CreateClient();
    }

    [Fact]
    public async Task Serves_the_web_app_at_the_root()
    {
        using var client = CreateClient();

        var response = await client.GetAsync("/", Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("text/html", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Serves_gltf_binary_models_with_their_content_type()
    {
        using var client = CreateClient();

        var response = await client.GetAsync("/models/sample.glb", Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("model/gltf-binary", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Unknown_api_routes_still_return_problem_details()
    {
        using var client = CreateClient();

        var response = await client.GetAsync("/api/does-not-exist", Ct);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }
}
