using Link.Dev.Profolie.BLL.Dto;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Link.Dev.Profolie.Api.Controllers
{
    /// <summary>
    /// Site-wide settings an admin controls, currently how new accounts verify
    /// themselves and which mailbox outgoing email is sent from.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminSettingsController : ControllerBase
    {
        private readonly ISiteSettingService _settings;

        public AdminSettingsController(ISiteSettingService settings)
        {
            _settings = settings;
        }

        [HttpGet]
        public async Task<IActionResult> Get()
        {
            return Ok(await _settings.GetAsync());
        }

        [HttpPut]
        public async Task<IActionResult> Update([FromBody] UpdateSiteSettingDto dto)
        {
            if (!ModelState.IsValid)
                return BadRequest(new { message = "Invalid input." });

            var result = await _settings.UpdateAsync(dto);

            if (result.IsSuccess)
                return Ok(await _settings.GetAsync());

            return BadRequest(new { message = result.Message, errors = result.Errors });
        }
    }
}