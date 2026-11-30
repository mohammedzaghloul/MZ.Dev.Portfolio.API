using Link.Dev.Profolie.BLL.Dto.ProjectDto;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ProjectController : PortfolioReadControllerBase
    {
        private readonly IProjectServices _projectService;

        public ProjectController(IProjectServices projectService, IUserProfileService userProfileService)
            : base(userProfileService)
        {
            _projectService = projectService;
        }

        /// <summary>
        /// Ownership always comes from the validated token. The DTOs also carry a
        /// UserId field, but it is client-supplied and is ignored on write.
        /// </summary>
        private string CallerId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        // GET api/project — current caller's projects
        [HttpGet]
        [Authorize]
        public async Task<ActionResult<IReadOnlyList<GetAllProject>>> GetAll()
        {
            var projects = await _projectService.GetByUserIdAsync(CallerId);
            return Ok(projects);
        }

        // GET api/project/5
        [HttpGet("{id:int}")]
        public async Task<ActionResult<GetByIdProject>> GetById(int id)
        {
            var project = await _projectService.GetByIdAsync(id);
            await EnsurePortfolioIsReadableAsync(project.UserId);
            return Ok(project);
        }

        // GET api/project/user/{userId}
        [HttpGet("user/{userId}")]
        public async Task<ActionResult<IReadOnlyList<GetAllProject>>> GetByUserId(string userId)
        {
            await EnsurePortfolioIsReadableAsync(userId);
            var projects = await _projectService.GetByUserIdAsync(userId);
            return Ok(projects);
        }

        // POST api/project  — uses [FromForm] because dto contains IFormFile
        [HttpPost]
        [Authorize]
        [Consumes("multipart/form-data", "application/x-www-form-urlencoded")]
        [RequestSizeLimit(530L * 1024 * 1024)]
        [RequestFormLimits(MultipartBodyLengthLimit = 530L * 1024 * 1024)]
        public async Task<ActionResult> Create([FromForm] CreateProjectDto dto)
        {
            await _projectService.AddAsync(dto, CallerId);
            return StatusCode(201, new { message = "Project created successfully." });
        }

        // POST api/project  — JSON overload for automated scripts / clients
        [HttpPost]
        [Authorize]
        [Consumes("application/json")]
        public async Task<ActionResult> CreateFromJson([FromBody] CreateProjectDto dto)
        {
            await _projectService.AddAsync(dto, CallerId);
            return StatusCode(201, new { message = "Project created successfully." });
        }

        // PUT api/project/5  — uses [FromForm] because dto contains IFormFile
        [HttpPut("{id:int}")]
        [Authorize]
        [Consumes("multipart/form-data", "application/x-www-form-urlencoded")]
        [RequestSizeLimit(530L * 1024 * 1024)]
        [RequestFormLimits(MultipartBodyLengthLimit = 530L * 1024 * 1024)]
        public async Task<ActionResult> Update(int id, [FromForm] ProjectUpdateDto dto)
        {
            if (id != dto.Id)
                return BadRequest("ID mismatch.");

            await _projectService.UpdateAsync(dto, CallerId);
            return NoContent();
        }

        // PUT api/project/5  — JSON overload
        [HttpPut("{id:int}")]
        [Authorize]
        [Consumes("application/json")]
        public async Task<ActionResult> UpdateFromJson(int id, [FromBody] ProjectUpdateDto dto)
        {
            if (id != dto.Id)
                return BadRequest("ID mismatch.");

            await _projectService.UpdateAsync(dto, CallerId);
            return NoContent();
        }

        // DELETE api/project/5
        [HttpDelete("{id:int}")]
        [Authorize]
        public async Task<ActionResult> Delete(int id)
        {
            await _projectService.DeleteAsync(id, CallerId);
            return NoContent();
        }
    }
}
