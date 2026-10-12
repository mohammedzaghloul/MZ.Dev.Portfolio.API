using System.Collections.Generic;
using System.Threading.Tasks;
using Link.Dev.Profolie.BLL.Dto.CvDto;

namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface ICvService
    {
        Task<IReadOnlyList<CvResponseDto>> GetMyCvsAsync(string userId);
        Task<CvResponseDto?> GetByIdAsync(int id, string userId);
        Task<CvResponseDto?> GetBySlugPublicAsync(string slug);
        Task<CvResponseDto> CreateAsync(string userId, CreateCvDto dto);
        Task<CvResponseDto?> UpdateAsync(int id, string userId, CreateCvDto dto);
        Task<bool> DeleteAsync(int id, string userId);
    }
}
