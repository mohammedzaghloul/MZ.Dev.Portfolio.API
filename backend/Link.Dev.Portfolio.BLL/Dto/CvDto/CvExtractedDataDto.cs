using System.Collections.Generic;

namespace Link.Dev.Profolie.BLL.Dto.CvDto
{
    public class CvExtractedDataDto
    {
        public string? FullName { get; set; }
        public string? Email { get; set; }
        public string? Phone { get; set; }
        public string? About { get; set; }

        public List<string> Skills { get; set; } = new();
        public List<string> Education { get; set; } = new();
        public List<string> Experience { get; set; } = new();
        public List<string> Projects { get; set; } = new();
    }
}
