using Link.Dev.Profolie.BLL.Dto.ExperienceDto;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface IExperienceService
    {
        Task<IReadOnlyList<ExperienceDto>> GetAllAsync();
        Task<ExperienceDto> GetByIdAsync(int id);
        Task<IReadOnlyList<ExperienceDto>> GetExperiencesByUserIdAsync(string userId);
        Task AddAsync(CreateExperienceDto dto, string callerId);
        Task UpdateAsync(UpdateExperienceDto dto, string callerId);
        Task<bool> DeleteAsync(int id, string callerId);
    }
}
