using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.StaticFiles;
using Pinmark.Api.Data;
using Pinmark.Api.Features.Annotations;
using Pinmark.Api.Features.Assets;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddValidation();
builder.Services.AddOpenApi();
// Enums travel as names only; numeric values would let undefined members through.
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false)));
builder.Services.AddSingleton<TimeProvider>(new MicrosecondTimeProvider());
builder.Services.AddPinmarkDatabase();

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

// The container image serves the built web app from wwwroot. The app uses query strings rather than
// client-side routes, so no SPA fallback is needed and unknown paths still get 404 problem details.
if (app.Environment.WebRootFileProvider is not Microsoft.Extensions.FileProviders.NullFileProvider)
{
    // The default content-type map has no glTF entry, and unknown types are not served at all.
    var contentTypes = new FileExtensionContentTypeProvider();
    contentTypes.Mappings[".glb"] = "model/gltf-binary";
    app.UseDefaultFiles();
    app.UseStaticFiles(new StaticFileOptions { ContentTypeProvider = contentTypes });
}

app.MapOpenApi();
// Liveness ignores dependencies so an orchestrator does not restart the app during a database outage.
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health");
app.MapAssetEndpoints();
app.MapAnnotationEndpoints();

await app.MigrateDatabaseIfEnabledAsync();
await app.RunAsync();
