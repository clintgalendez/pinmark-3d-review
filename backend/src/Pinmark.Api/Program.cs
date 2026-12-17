using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Pinmark.Api.Data;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddOpenApi();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddPinmarkDatabase();

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

app.MapOpenApi();
// Liveness ignores dependencies so an orchestrator does not restart the app during a database outage.
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health");

await app.MigrateDatabaseIfEnabledAsync();
await app.RunAsync();
