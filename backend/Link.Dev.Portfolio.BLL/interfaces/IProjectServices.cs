using Link.Dev.Profolie.BLL.Dto.ProjectDto;
using System;
using System.Collections.Generic;
using System.Text;

namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface IProjectServices
    {
        Task<IReadOnlyList<GetAllProject>> GetAllAsync();
        Task<GetByIdProject> GetByIdAsync(int id);
        Task<IReadOnlyList<GetAllProject>> GetByUserIdAsync(string userId);
        /// <param name="callerId">The authenticated user's id, taken from the token rather than the body.</param>
        Task AddAsync(CreateProjectDto entity, string callerId);
        Task UpdateAsync(ProjectUpdateDto entity, string callerId);
        Task<bool> DeleteAsync(int id, string callerId);
    }
}
