using Link.Dev.Profolie.BLL.Dto.ContactDto;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Security.Claims;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ContactController : PortfolioReadControllerBase
    {
        private readonly IContactService _contactService;

        public ContactController(IContactService contactService, IUserProfileService userProfileService)
            : base(userProfileService)
        {
            _contactService = contactService;
        }

        /// <summary>Ownership is taken from the token, never from the request body.</summary>
        private string CallerId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        // GET api/contact — current caller's contact details
        [HttpGet]
        [Authorize]
        public async Task<ActionResult<ContactResponse>> GetAll()
        {
            var contact = await _contactService.GetByUserIdAsync(CallerId);
            return contact == null ? NotFound() : Ok(contact);
        }

        // GET api/contact/5
        [HttpGet("{id:int}")]
        public async Task<ActionResult<ContactResponse>> GetById(int id)
        {
            var contact = await _contactService.GetByIdAsync(id);
            await EnsurePortfolioIsReadableAsync(contact.UserId);
            return Ok(contact);
        }

        // GET api/contact/user/{userId}
        [HttpGet("user/{userId}")]
        public async Task<ActionResult<ContactResponse>> GetByUserId(string userId)
        {
            await EnsurePortfolioIsReadableAsync(userId);
            var contact = await _contactService.GetByUserIdAsync(userId);
            if (contact == null)
                return NotFound(new { message = $"No contact found for user {userId}." });

            return Ok(contact);
        }

        // POST api/contact
        [HttpPost]
        [Authorize]
        [EnableRateLimiting("WritePolicy")]
        public async Task<ActionResult<ContactResponse>> Create([FromBody] CreateContactDto dto)
        {
            var created = await _contactService.AddAsync(dto, CallerId);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        // PUT api/contact/5
        [HttpPut("{id:int}")]
        [Authorize]
        [EnableRateLimiting("WritePolicy")]
        public async Task<ActionResult> Update(int id, [FromBody] UpdateContactDto dto)
        {
            if (id != dto.Id)
                return BadRequest("ID mismatch.");

            await _contactService.UpdateAsync(dto, CallerId);
            return NoContent();
        }

        // DELETE api/contact/5
        [HttpDelete("{id:int}")]
        [Authorize]
        [EnableRateLimiting("WritePolicy")]
        public async Task<ActionResult> Delete(int id)
        {
            await _contactService.DeleteAsync(id, CallerId);
            return NoContent();
        }
    }
}
