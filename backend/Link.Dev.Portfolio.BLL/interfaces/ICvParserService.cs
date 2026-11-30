using Link.Dev.Profolie.BLL.Dto.CvDto;
using Microsoft.AspNetCore.Http;
using System.Threading.Tasks;

namespace Link.Dev.Profolie.BLL.interfaces
{
    public interface ICvParserService
    {
        Task<CvExtractedDataDto> ParseCvAsync(IFormFile file);
        Task<string> SuggestExperienceDescriptionAsync(string title, string? company);
    }
}
