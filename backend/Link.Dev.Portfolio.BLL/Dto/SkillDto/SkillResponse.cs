namespace Link.Dev.Profolie.BLL.Dto.SkillDto
{
    public class SkillResponse
    {
        public int Id { get; set; }
        public string Name { get; set; } = null!;
        public int Level { get; set; }
        public string UserId { get; set; } = null!;
    }
}
