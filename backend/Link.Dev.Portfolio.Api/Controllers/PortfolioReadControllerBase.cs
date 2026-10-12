using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Link.Dev.Profolie.Api.Controllers
{
    public abstract class PortfolioReadControllerBase : ControllerBase
    {
        private readonly IUserProfileService _userProfileService;

        protected PortfolioReadControllerBase(IUserProfileService userProfileService)
        {
            _userProfileService = userProfileService;
        }

        protected async Task EnsurePortfolioIsReadableAsync(string userId)
        {
            var callerId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!string.Equals(callerId, userId, StringComparison.Ordinal))
                await _userProfileService.GetPublicByIdAsync(userId);
        }
    }
}
