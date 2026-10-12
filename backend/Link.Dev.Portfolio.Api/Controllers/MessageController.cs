using System.Security.Claims;
using Link.Dev.Profolie.BLL.Dto.VisitorMessageDto;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Link.Dev.Profolie.Api.Controllers
{
    /// <summary>
    /// Messages visitors send from a public portfolio contact form.
    /// Posting is anonymous but rate limited; reading is scoped to the
    /// authenticated portfolio owner.
    /// </summary>
    [Route("api/[controller]")]
    [ApiController]
    [EnableRateLimiting("WritePolicy")]
    public class MessageController : ControllerBase
    {
        private readonly IVisitorMessageService _visitorMessageService;

        public MessageController(IVisitorMessageService visitorMessageService)
        {
            _visitorMessageService = visitorMessageService;
        }

        // POST api/message
        [HttpPost]
        [AllowAnonymous]
        public async Task<ActionResult<VisitorMessageResponse>> Create([FromBody] CreateVisitorMessageDto dto)
        {
            var created = await _visitorMessageService.AddAsync(dto);
            return Ok(created);
        }

        // GET api/message/mine
        [HttpGet("mine")]
        [Authorize]
        public async Task<ActionResult<IReadOnlyList<VisitorMessageResponse>>> GetMine()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var messages = await _visitorMessageService.GetByUserAsync(userId);
            return Ok(messages);
        }
    }
}
