using Link.Dev.Profolie.BLL.Dto.VisitorMessageDto;

namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface IVisitorMessageService
    {
        Task<VisitorMessageResponse> AddAsync(CreateVisitorMessageDto dto);
        Task<IReadOnlyList<VisitorMessageResponse>> GetByUserAsync(string userId);
    }
}
