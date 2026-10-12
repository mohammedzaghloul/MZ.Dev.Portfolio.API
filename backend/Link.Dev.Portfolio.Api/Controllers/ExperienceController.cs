using Link.Dev.Profolie.BLL.Dto.ExperienceDto;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ExperienceController : PortfolioReadControllerBase
    {
        private readonly IExperienceService _experienceService;

        public ExperienceController(IExperienceService experienceService, IUserProfileService userProfileService)
            : base(userProfileService)
        {
            _experienceService = experienceService;
        }

        /// <summary>Ownership is taken from the token, never from the request body.</summary>
        private string CallerId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        // GET api/experience — current caller's experience
        [HttpGet]
        [Authorize]
        public async Task<IActionResult> GetAll()
        {
            var result = await _experienceService.GetExperiencesByUserIdAsync(CallerId);
            return Ok(result);
        }

        [HttpGet("{id}")]
        public async Task<IActionResult> GetById(int id)
        {
            // The service now throws NotFoundException for a missing row, which the
            // global middleware turns into a clean 404.
            var result = await _experienceService.GetByIdAsync(id);
            await EnsurePortfolioIsReadableAsync(result.UserId);
            return Ok(result);
        }

        [HttpGet("user/{userId}")]
        public async Task<IActionResult> GetByUserId(string userId)
        {
            await EnsurePortfolioIsReadableAsync(userId);
            var result = await _experienceService.GetExperiencesByUserIdAsync(userId);
            return Ok(result);
        }

        [HttpPost]
        [Authorize]
        public async Task<IActionResult> Create([FromBody] CreateExperienceDto dto)
        {
            if (!ModelState.IsValid) return BadRequest(ModelState);
            await _experienceService.AddAsync(dto, CallerId);
            return Ok(new { message = "Experience created successfully" });
        }

        [HttpPut("{id}")]
        [Authorize]
        public async Task<IActionResult> Update(int id, [FromBody] UpdateExperienceDto dto)
        {
            if (id != dto.Id) return BadRequest("ID mismatch");
            if (!ModelState.IsValid) return BadRequest(ModelState);

            await _experienceService.UpdateAsync(dto, CallerId);
            return Ok(new { message = "Experience updated successfully" });
        }

        [HttpDelete("{id}")]
        [Authorize]
        public async Task<IActionResult> Delete(int id)
        {
            await _experienceService.DeleteAsync(id, CallerId);
            return Ok(new { message = "Experience deleted successfully" });
        }
    }
}
