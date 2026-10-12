using Link.Dev.Profolie.BLL.Dto.UserProfileDto;

namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface IUserProfileService
    {
        Task<UserProfileResponse> GetByIdAsync(string userId, bool incrementViews = false);
        Task<UserProfileResponse> GetPublicByIdAsync(string userId, bool incrementViews = false);
        Task<UserProfileResponse> GetByIdentifierAsync(string identifier, bool incrementViews = false);
        Task<UserProfileResponse> GetDefaultAsync(bool incrementViews = false);
        Task<UserProfileResponse> UpdateAsync(string userId, UpdateUserProfileDto dto);
        Task<bool> DeleteAsync(string userId);
    }
}
