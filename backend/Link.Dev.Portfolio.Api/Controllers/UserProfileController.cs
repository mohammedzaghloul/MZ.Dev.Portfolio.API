using Link.Dev.Profolie.BLL.Dto.UserProfileDto;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class UserProfileController : ControllerBase
    {
        private readonly IUserProfileService _userProfileService;

        public UserProfileController(IUserProfileService userProfileService)
        {
            _userProfileService = userProfileService;
        }

        // GET api/userprofile/me  — returns the currently authenticated user's profile
        [HttpGet("me")]
        public async Task<ActionResult<UserProfileResponse>> GetMyProfile()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var profile = await _userProfileService.GetByIdAsync(userId);
            return Ok(profile);
        }

        // GET api/userprofile/{userId}  — public endpoint to view any user's profile
        [HttpGet("identifier/{identifier}")]
        [AllowAnonymous]
        public async Task<ActionResult<UserProfileResponse>> GetByIdentifier(string identifier, [FromQuery] bool increment = false)
        {
            var profile = await _userProfileService.GetByIdentifierAsync(identifier, increment);
            return Ok(profile);
        }

        // GET api/userprofile/default — the showcase profile, for /profile and /portfolio
        [HttpGet("default")]
        [AllowAnonymous]
        public async Task<ActionResult<UserProfileResponse>> GetDefault([FromQuery] bool increment = false)
        {
            var profile = await _userProfileService.GetDefaultAsync(increment);
            return Ok(profile);
        }

        [HttpGet("{userId}")]
        [AllowAnonymous]
        public async Task<ActionResult<UserProfileResponse>> GetById(string userId, [FromQuery] bool increment = false)
        {
            var profile = await _userProfileService.GetPublicByIdAsync(userId, increment);
            return Ok(profile);
        }

        // PUT api/userprofile/me  — update own profile + optional profile image
        [HttpPut("me")]
        [RequestSizeLimit(102L * 1024 * 1024)]
        [RequestFormLimits(MultipartBodyLengthLimit = 102L * 1024 * 1024)]
        public async Task<ActionResult<UserProfileResponse>> UpdateMyProfile([FromForm] UpdateUserProfileDto dto)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var updated = await _userProfileService.UpdateAsync(userId, dto);
            return Ok(updated);
        }

        // DELETE api/userprofile/me  — delete own account
        [HttpDelete("me")]
        public async Task<ActionResult> DeleteMyAccount()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            await _userProfileService.DeleteAsync(userId);
            return NoContent();
        }
    }
}
