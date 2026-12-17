using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Pinmark.Api.Data;
using Pinmark.Api.Domain;
using Pinmark.Api.Features.Annotations;
using Pinmark.Api.Features.Assets;
using Pinmark.Api.IntegrationTests.Infrastructure;

namespace Pinmark.Api.IntegrationTests;

public sealed class AnnotationsApiTests(PostgresFixture postgres) : IAsyncDisposable
{
    private readonly PinmarkApiFactory _factory = PinmarkApiFactory.WithFreshDatabase(postgres);

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static readonly object ValidCreate = new
    {
        title = "  Sharp edge on the guard  ",
        body = "Deburr before release.",
        partName = "Coupling guard",
        severity = "High",
        position = new { x = 0.05, y = 0.525, z = 0 },
        normal = new { x = 0, y = 2, z = 0 },
    };

    public ValueTask DisposeAsync() => _factory.DisposeAsync();

    [Fact]
    public async Task Lists_the_asset_catalogue()
    {
        using var client = _factory.CreateClient();

        var assets = await client.GetFromJsonAsync<List<AssetResponse>>("/api/assets", ApiJson.Options, Ct);

        Assert.Equal([SampleData.PumpSkidId, SampleData.QuadcopterId], assets!.Select(a => a.Id).Order());
        Assert.All(assets!, a => Assert.EndsWith(".glb", a.ModelUrl, StringComparison.Ordinal));
    }

    [Fact]
    public async Task Create_returns_201_with_location_and_a_normalised_annotation()
    {
        using var client = _factory.CreateClient();

        var response = await client.PostAsJsonAsync($"/api/assets/{SampleData.PumpSkidId}/annotations", ValidCreate, Ct);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.Content.ReadFromJsonAsync<AnnotationResponse>(ApiJson.Options, Ct);
        Assert.NotNull(created);
        Assert.Equal($"/api/annotations/{created.Id}", response.Headers.Location?.OriginalString);
        Assert.Equal("Sharp edge on the guard", created.Title);
        Assert.Equal(AnnotationStatus.Open, created.Status);
        Assert.Equal(Severity.High, created.Severity);
        Assert.Equal(new Vector3D(0, 1, 0), created.Normal);
        Assert.NotEqual(0u, created.Version);

        var fetched = await client.GetFromJsonAsync<AnnotationResponse>(response.Headers.Location, ApiJson.Options, Ct);
        Assert.Equal(created, fetched);
    }

    [Fact]
    public async Task Create_rejects_invalid_input_with_field_errors()
    {
        using var client = _factory.CreateClient();

        var response = await client.PostAsJsonAsync($"/api/assets/{SampleData.PumpSkidId}/annotations", new
        {
            title = "   ",
            body = new string('x', Annotation.BodyMaxLength + 1),
            severity = "High",
            position = new { x = 0, y = 0, z = 0 },
            normal = new { x = 0, y = 1, z = 0 },
        }, Ct);

        var problem = await AssertValidationProblemAsync(response);
        Assert.Contains(problem.Errors.Keys, key => key.Equals("title", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(problem.Errors.Keys, key => key.Equals("body", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Create_rejects_a_zero_normal_and_out_of_range_coordinates()
    {
        using var client = _factory.CreateClient();

        var response = await client.PostAsJsonAsync($"/api/assets/{SampleData.PumpSkidId}/annotations", new
        {
            title = "Bad vectors",
            severity = "Low",
            position = new { x = 0, y = 1e6, z = 0 },
            normal = new { x = 0, y = 0, z = 0 },
        }, Ct);

        var problem = await AssertValidationProblemAsync(response);
        Assert.Contains(problem.Errors.Keys, key => key.Equals("position", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(problem.Errors.Keys, key => key.Equals("normal", StringComparison.OrdinalIgnoreCase));
    }

    [Theory]
    [InlineData("\"Urgent\"")]
    [InlineData("2")]
    public async Task Create_rejects_unknown_or_numeric_severity(string severityJson)
    {
        using var client = _factory.CreateClient();
        var json = $$$"""
            {"title":"Bad severity","severity":{{{severityJson}}},"position":{"x":0,"y":0,"z":0},"normal":{"x":0,"y":1,"z":0}}
            """;

        var response = await client.PostAsync(
            $"/api/assets/{SampleData.PumpSkidId}/annotations",
            new StringContent(json, System.Text.Encoding.UTF8, "application/json"),
            Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Annotations_on_an_unknown_asset_return_404()
    {
        using var client = _factory.CreateClient();

        var create = await client.PostAsJsonAsync("/api/assets/no-such-asset/annotations", ValidCreate, Ct);
        var list = await client.GetAsync("/api/assets/no-such-asset/annotations", Ct);

        Assert.Equal(HttpStatusCode.NotFound, create.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, list.StatusCode);
        Assert.Equal("Asset not found.", (await list.Content.ReadFromJsonAsync<ProblemDetails>(Ct))?.Title);
    }

    [Fact]
    public async Task List_returns_the_assets_annotations_oldest_first_and_filters_by_status()
    {
        using var client = _factory.CreateClient();
        var first = await CreateAsync(client, SampleData.PumpSkidId, "First");
        var second = await CreateAsync(client, SampleData.PumpSkidId, "Second");
        await CreateAsync(client, SampleData.QuadcopterId, "Other asset");
        await UpdateAsync(client, second, status: "Resolved");

        var all = await ListAsync(client, SampleData.PumpSkidId, "");
        var open = await ListAsync(client, SampleData.PumpSkidId, "?status=Open");
        var resolved = await ListAsync(client, SampleData.PumpSkidId, "?status=Resolved");

        Assert.Equal([first.Id, second.Id], all.Select(a => a.Id));
        Assert.Equal([first.Id], open.Select(a => a.Id));
        Assert.Equal([second.Id], resolved.Select(a => a.Id));
    }

    [Theory]
    [InlineData("Closed")]
    [InlineData("0")]
    [InlineData("1")]
    public async Task List_rejects_unknown_or_numeric_status_filters(string status)
    {
        using var client = _factory.CreateClient();

        var response = await client.GetAsync($"/api/assets/{SampleData.PumpSkidId}/annotations?status={status}", Ct);

        var problem = await AssertValidationProblemAsync(response);
        Assert.Contains("status", problem.Errors.Keys);
    }

    [Fact]
    public async Task List_status_filter_ignores_case()
    {
        using var client = _factory.CreateClient();
        var open = await CreateAsync(client, SampleData.PumpSkidId, "Still open");

        var result = await ListAsync(client, SampleData.PumpSkidId, "?status=open");

        Assert.Equal([open.Id], result.Select(a => a.Id));
    }

    [Fact]
    public async Task Update_replaces_editable_fields_and_returns_a_new_version()
    {
        using var client = _factory.CreateClient();
        var created = await CreateAsync(client, SampleData.PumpSkidId, "Before");

        var response = await client.PutAsJsonAsync($"/api/annotations/{created.Id}", new
        {
            title = "After",
            body = "  ",
            severity = "Critical",
            status = "Resolved",
            version = created.Version,
        }, Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var updated = await response.Content.ReadFromJsonAsync<AnnotationResponse>(ApiJson.Options, Ct);
        Assert.NotNull(updated);
        Assert.Equal("After", updated.Title);
        Assert.Null(updated.Body);
        Assert.Equal(Severity.Critical, updated.Severity);
        Assert.Equal(AnnotationStatus.Resolved, updated.Status);
        Assert.NotEqual(created.Version, updated.Version);
        Assert.Equal(created.Position, updated.Position);
        Assert.Equal(created.CreatedAt, updated.CreatedAt);
        Assert.True(updated.UpdatedAt >= created.UpdatedAt);
    }

    [Fact]
    public async Task Two_updates_from_the_same_version_produce_one_success_and_one_conflict()
    {
        using var client = _factory.CreateClient();
        var created = await CreateAsync(client, SampleData.PumpSkidId, "Shared");

        var first = await UpdateAsync(client, created, title: "Reviewer A");
        var second = await UpdateAsync(client, created, title: "Reviewer B");

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
        Assert.Equal("application/problem+json", second.Content.Headers.ContentType?.MediaType);
        var current = await client.GetFromJsonAsync<AnnotationResponse>($"/api/annotations/{created.Id}", ApiJson.Options, Ct);
        Assert.Equal("Reviewer A", current?.Title);
    }

    [Fact]
    public async Task Update_rejects_missing_version_and_unknown_annotations()
    {
        using var client = _factory.CreateClient();
        var created = await CreateAsync(client, SampleData.PumpSkidId, "Versioned");

        var missingVersion = await client.PutAsJsonAsync($"/api/annotations/{created.Id}",
            new { title = "No version", severity = "Low", status = "Open" }, Ct);
        var unknown = await client.PutAsJsonAsync($"/api/annotations/{Guid.NewGuid()}",
            new { title = "Ghost", severity = "Low", status = "Open", version = 1 }, Ct);

        var problem = await AssertValidationProblemAsync(missingVersion);
        Assert.Contains(problem.Errors.Keys, key => key.Equals("version", StringComparison.OrdinalIgnoreCase));
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
    }

    [Fact]
    public async Task Delete_removes_the_annotation_and_a_second_delete_returns_404()
    {
        using var client = _factory.CreateClient();
        var created = await CreateAsync(client, SampleData.PumpSkidId, "Short-lived");

        var first = await client.DeleteAsync($"/api/annotations/{created.Id}", Ct);
        var get = await client.GetAsync($"/api/annotations/{created.Id}", Ct);
        var second = await client.DeleteAsync($"/api/annotations/{created.Id}", Ct);

        Assert.Equal(HttpStatusCode.NoContent, first.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, get.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, second.StatusCode);
    }

    [Fact]
    public async Task OpenApi_document_describes_every_endpoint()
    {
        using var client = _factory.CreateClient();

        using var document = JsonDocument.Parse(await client.GetStringAsync("/openapi/v1.json", Ct));
        var paths = document.RootElement.GetProperty("paths");

        Assert.True(paths.TryGetProperty("/api/assets", out var assets) && assets.TryGetProperty("get", out _));
        Assert.True(paths.TryGetProperty("/api/assets/{assetId}/annotations", out var byAsset));
        Assert.True(byAsset.TryGetProperty("get", out _) && byAsset.TryGetProperty("post", out _));
        Assert.True(paths.TryGetProperty("/api/annotations/{id}", out var byId));
        Assert.True(byId.TryGetProperty("get", out _) && byId.TryGetProperty("put", out _) && byId.TryGetProperty("delete", out _));
    }

    private static async Task<HttpValidationProblemDetails> AssertValidationProblemAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<HttpValidationProblemDetails>(Ct);
        Assert.NotNull(problem);
        return problem;
    }

    private static async Task<AnnotationResponse> CreateAsync(HttpClient client, string assetId, string title)
    {
        var response = await client.PostAsJsonAsync($"/api/assets/{assetId}/annotations", new
        {
            title,
            severity = "Medium",
            position = new { x = 0.1, y = 0.2, z = 0.3 },
            normal = new { x = 0, y = 1, z = 0 },
        }, Ct);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AnnotationResponse>(ApiJson.Options, Ct))!;
    }

    private static Task<HttpResponseMessage> UpdateAsync(
        HttpClient client, AnnotationResponse annotation, string? title = null, string? status = null) =>
        client.PutAsJsonAsync($"/api/annotations/{annotation.Id}", new
        {
            title = title ?? annotation.Title,
            body = annotation.Body,
            severity = annotation.Severity.ToString(),
            status = status ?? annotation.Status.ToString(),
            version = annotation.Version,
        }, Ct);

    private static async Task<List<AnnotationResponse>> ListAsync(HttpClient client, string assetId, string query) =>
        (await client.GetFromJsonAsync<List<AnnotationResponse>>($"/api/assets/{assetId}/annotations{query}", ApiJson.Options, Ct))!;
}
