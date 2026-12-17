namespace Pinmark.Api.Data;

/// <summary>
/// The system clock truncated to microseconds, the precision of PostgreSQL timestamps. Without it, a
/// response built from the in-memory entity could differ from what a later read returns (Linux clocks
/// resolve to 100 ns).
/// </summary>
public sealed class MicrosecondTimeProvider : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => Truncate(base.GetUtcNow());

    public static DateTimeOffset Truncate(DateTimeOffset value) =>
        value.AddTicks(-(value.Ticks % TimeSpan.TicksPerMicrosecond));
}
