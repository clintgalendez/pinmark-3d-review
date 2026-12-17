using System.Text.Json;
using System.Text.Json.Serialization;

namespace Pinmark.Api.IntegrationTests.Infrastructure;

/// <summary>Matches the API's wire format: camelCase properties and enums by name.</summary>
public static class ApiJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };
}
