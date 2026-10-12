using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.Validation;

/// <summary>
/// An email address that is allowed to be absent.
///
/// <see cref="EmailAddressAttribute"/> reports an empty string as invalid, which
/// makes it unusable on a field that a draft legitimately leaves blank: a CV
/// saved before the owner has typed their address would be rejected. This
/// subclass keeps the format rule for anything that is actually there and
/// treats "not filled in yet" as acceptable, which is the only reading that
/// matches how the editor saves.
/// </summary>
[AttributeUsage(AttributeTargets.Property | AttributeTargets.Field | AttributeTargets.Parameter)]
public sealed class OptionalEmailAttribute : ValidationAttribute
{
    private static readonly EmailAddressAttribute EmailValidator = new();

    public override bool IsValid(object? value)
    {
        if (value is null) return true;
        if (value is not string text) return false;

        return string.IsNullOrWhiteSpace(text) || EmailValidator.IsValid(text);
    }
}
