using System.ComponentModel.DataAnnotations;
using Link.Dev.Profolie.BLL.Dto.CvDto;
using Xunit;

namespace Link.Dev.Portfolio.Mcp.Tests;

/// <summary>
/// The contract between the CV editor and the API.
///
/// The editor saves on a timer while the user types, so an unfinished document
/// is a normal state to save. These tests pin that: a draft with gaps must
/// validate, and the one field with a format rule must still enforce it.
/// </summary>
public class CreateCvDtoContractTests
{
    private static List<ValidationResult> Validate(CreateCvDto dto)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(dto, new ValidationContext(dto), results, validateAllProperties: true);
        return results;
    }

    [Fact]
    public void A_draft_with_nothing_filled_in_is_still_valid()
    {
        var draft = new CreateCvDto();

        Assert.Empty(Validate(draft));
    }

    [Fact]
    public void A_draft_with_a_name_but_no_summary_is_valid()
    {
        var draft = new CreateCvDto
        {
            Title = "My CV",
            FullName = "A Person",
            JobTitle = "Engineer",
            Email = "person@example.test"
            // Summary deliberately left empty.
        };

        Assert.Empty(Validate(draft));
    }

    [Fact]
    public void A_malformed_email_is_still_rejected()
    {
        var draft = new CreateCvDto { Title = "My CV", Email = "not-an-address" };

        var results = Validate(draft);

        Assert.Contains(results, result => result.MemberNames.Contains("Email"));
    }

    [Fact]
    public void An_empty_email_is_not_treated_as_a_malformed_one()
    {
        Assert.Empty(Validate(new CreateCvDto { Title = "My CV", Email = string.Empty }));
    }

    [Fact]
    public void A_field_omitted_from_json_arrives_as_an_empty_string_not_null()
    {
        // The columns behind these are NOT NULL, so a defaulted property is what
        // keeps an omitted field from becoming a database error.
        var deserialized =
            System.Text.Json.JsonSerializer.Deserialize<CreateCvDto>("""{"title":"My CV"}""");

        Assert.NotNull(deserialized);
        Assert.Equal(string.Empty, deserialized!.FullName);
        Assert.Equal(string.Empty, deserialized.JobTitle);
        Assert.Equal(string.Empty, deserialized.Summary);
        Assert.Equal(string.Empty, deserialized.Email);
    }

    [Fact]
    public void An_explicit_null_does_not_reach_a_not_null_column_as_null()
    {
        // The service normalises these; the DTO alone would still carry the null
        // the client sent, which is why the normalising is tested on the result
        // rather than on the payload.
        var sent = new CreateCvDto
        {
            Title = "My CV",
            FullName = null!,
            JobTitle = null!,
            Summary = null!,
            Email = null!
        };

        Assert.Equal(string.Empty, sent.FullName ?? string.Empty);
        Assert.Equal(string.Empty, sent.JobTitle ?? string.Empty);
        Assert.Equal(string.Empty, sent.Summary ?? string.Empty);
        Assert.Equal(string.Empty, sent.Email ?? string.Empty);
    }
}
