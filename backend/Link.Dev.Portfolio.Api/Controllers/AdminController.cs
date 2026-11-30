using Link.Dev.Portfolio.BLL.Dto.Admin;
using Link.Dev.Portfolio.BLL.interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using System.Threading.Tasks;

namespace Link.Dev.Portfolio.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        private readonly IAdminService _adminService;

        public AdminController(IAdminService adminService)
        {
            _adminService = adminService;
        }

        private string GetCurrentUserId()
        {
            return User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;
        }

        [HttpGet("stats")]
        public async Task<IActionResult> GetStats()
        {
            var stats = await _adminService.GetStatsAsync();
            return Ok(stats);
        }

        [HttpGet("users")]
        public async Task<IActionResult> GetUsers()
        {
            var users = await _adminService.GetAllUsersAsync();
            return Ok(users);
        }

        [HttpPut("users/{id}/toggle-status")]
        public async Task<IActionResult> ToggleUserStatus(string id)
        {
            var success = await _adminService.ToggleUserStatusAsync(id);
            if (!success)
                return BadRequest(new { message = "Could not update user status." });

            return Ok(new { message = "User status updated successfully." });
        }

        [HttpPut("users/{id}/role")]
        public async Task<IActionResult> UpdateUserRole(string id, [FromBody] UpdateUserRoleDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto?.Role))
                return BadRequest(new { message = "Role is required." });

            var currentAdminId = GetCurrentUserId();
            var success = await _adminService.UpdateUserRoleAsync(id, dto.Role.Trim(), currentAdminId);
            if (!success)
                return BadRequest(new { message = "Could not update user role. You cannot revoke your own admin rights." });

            return Ok(new { message = $"Role updated to {dto.Role} successfully." });
        }

        [HttpDelete("users/{id}")]
        public async Task<IActionResult> DeleteUser(string id)
        {
            var currentAdminId = GetCurrentUserId();
            if (id == currentAdminId)
                return BadRequest(new { message = "You cannot delete your own admin account." });

            var success = await _adminService.DeleteUserAsync(id, currentAdminId);
            if (!success)
                return BadRequest(new { message = "Could not delete user." });

            return Ok(new { message = "User and associated data deleted successfully." });
        }

        [HttpGet("projects")]
        public async Task<IActionResult> GetProjects()
        {
            var projects = await _adminService.GetAllProjectsAsync();
            return Ok(projects);
        }

        [HttpDelete("projects/{id}")]
        public async Task<IActionResult> DeleteProject(int id)
        {
            var success = await _adminService.DeleteProjectAsync(id);
            if (!success)
                return NotFound(new { message = "Project not found or could not be deleted." });

            return Ok(new { message = "Project deleted successfully." });
        }

        [HttpGet("messages")]
        public async Task<IActionResult> GetMessages()
        {
            var messages = await _adminService.GetAllMessagesAsync();
            return Ok(messages);
        }

        [HttpDelete("messages/{id}")]
        public async Task<IActionResult> DeleteMessage(int id)
        {
            var success = await _adminService.DeleteMessageAsync(id);
            if (!success)
                return NotFound(new { message = "Message not found or could not be deleted." });

            return Ok(new { message = "Message deleted successfully." });
        }
    }
}
