using Pinmark.Api.Data;

namespace Pinmark.Api.UnitTests;

public sealed class MicrosecondTimeProviderTests
{
    [Fact]
    public void Truncate_drops_sub_microsecond_ticks_and_keeps_the_offset()
    {
        var value = new DateTimeOffset(2026, 12, 1, 9, 30, 0, TimeSpan.Zero).AddTicks(1_234_567);

        var truncated = MicrosecondTimeProvider.Truncate(value);

        Assert.Equal(value.AddTicks(-7), truncated);
        Assert.Equal(TimeSpan.Zero, truncated.Offset);
    }

    [Fact]
    public void GetUtcNow_has_microsecond_precision() =>
        Assert.Equal(0, new MicrosecondTimeProvider().GetUtcNow().Ticks % TimeSpan.TicksPerMicrosecond);
}
