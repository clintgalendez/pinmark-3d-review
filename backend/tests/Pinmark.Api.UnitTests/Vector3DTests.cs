using Pinmark.Api.Domain;

namespace Pinmark.Api.UnitTests;

public sealed class Vector3DTests
{
    [Fact]
    public void Normalized_keeps_direction_and_has_unit_length()
    {
        var normalized = new Vector3D(3, 0, 4).Normalized();

        Assert.Equal(1, normalized.Length(), precision: 12);
        Assert.Equal(new Vector3D(0.6, 0, 0.8), normalized);
    }

    [Theory]
    [InlineData(10, 0, 0, true)]
    [InlineData(-10, 10, -10, true)]
    [InlineData(10.0001, 0, 0, false)]
    [InlineData(0, 0, -11, false)]
    public void IsWithin_is_inclusive_on_every_axis(double x, double y, double z, bool expected) =>
        Assert.Equal(expected, new Vector3D(x, y, z).IsWithin(10));
}
