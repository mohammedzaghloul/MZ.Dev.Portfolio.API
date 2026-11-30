using Link.Dev.Portfolio.BLL.Dto.Admin;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Link.Dev.Portfolio.BLL.interfaces
{
    public interface IAdminService
    {
        Task<AdminStatsDto> GetStatsAsync();
        Task<List<AdminUserDto>> GetAllUsersAsync();
        Task<bool> ToggleUserStatusAsync(string userId);
        Task<bool> UpdateUserRoleAsync(string userId, string newRole, string currentAdminId);
        Task<bool> DeleteUserAsync(string userId, string currentAdminId);
        Task<List<AdminProjectDto>> GetAllProjectsAsync();
        Task<bool> DeleteProjectAsync(int projectId);
        Task<List<AdminMessageDto>> GetAllMessagesAsync();
        Task<bool> DeleteMessageAsync(int messageId);
    }
}
