using Link.Dev.Portfolio.Api.Seeding;
using Xunit;

namespace Link.Dev.Portfolio.Tests.Seeding;

public class DemoDataOptionsTests
{
    [Theory]
    [InlineData(null, false)]
    [InlineData("", false)]
    [InlineData("false", false)]
    [InlineData("1", false)]
    [InlineData("true", true)]
    [InlineData("TRUE", true)]
    public void Demo_data_requires_an_explicit_true_environment_opt_in(string? value, bool expected)
    {
        Assert.Equal(expected, DemoDataOptions.IsExplicitlyEnabled(value));
    }
}
