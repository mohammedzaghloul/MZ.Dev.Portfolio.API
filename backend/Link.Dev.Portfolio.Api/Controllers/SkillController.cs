using Link.Dev.Profolie.BLL.Dto.SkillDto;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class SkillController : PortfolioReadControllerBase
    {
        private readonly ISkillService _skillService;

        public SkillController(ISkillService skillService, IUserProfileService userProfileService)
            : base(userProfileService)
        {
            _skillService = skillService;
        }

        /// <summary>Ownership is taken from the token, never from the request body.</summary>
        private string CallerId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        // GET api/skill — current caller's skills
        [HttpGet]
        [Authorize]
        public async Task<ActionResult<IReadOnlyList<SkillResponse>>> GetAll()
        {
            var skills = await _skillService.GetByUserIdAsync(CallerId);
            return Ok(skills);
        }

        // GET api/skill/5
        [HttpGet("{id:int}")]
        public async Task<ActionResult<SkillResponse>> GetById(int id)
        {
            var skill = await _skillService.GetByIdAsync(id);
            await EnsurePortfolioIsReadableAsync(skill.UserId);
            return Ok(skill);
        }

        // GET api/skill/user/{userId}
        [HttpGet("user/{userId}")]
        public async Task<ActionResult<IReadOnlyList<SkillResponse>>> GetByUserId(string userId)
        {
            await EnsurePortfolioIsReadableAsync(userId);
            var skills = await _skillService.GetByUserIdAsync(userId);
            return Ok(skills);
        }

        // POST api/skill
        [HttpPost]
        [Authorize]
        public async Task<ActionResult<SkillResponse>> Create([FromBody] CreateSkillDto dto)
        {
            var created = await _skillService.AddAsync(dto, CallerId);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        // PUT api/skill/5
        [HttpPut("{id:int}")]
        [Authorize]
        public async Task<ActionResult> Update(int id, [FromBody] UpdateSkillDto dto)
        {
            if (id != dto.Id)
                return BadRequest("ID mismatch.");

            await _skillService.UpdateAsync(dto, CallerId);
            return NoContent();
        }

        // DELETE api/skill/5
        [HttpDelete("{id:int}")]
        [Authorize]
        public async Task<ActionResult> Delete(int id)
        {
            await _skillService.DeleteAsync(id, CallerId);
            return NoContent();
        }
    }
}
