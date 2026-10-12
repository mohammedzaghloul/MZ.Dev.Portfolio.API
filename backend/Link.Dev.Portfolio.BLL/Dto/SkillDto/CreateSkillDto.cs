using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.SkillDto
{
    public class CreateSkillDto
    {
        public string Name { get; set; } = null!;
        [Range(1, 100)]
        public int Level { get; set; } = 85;
        public string UserId { get; set; } = null!;
    }
}
