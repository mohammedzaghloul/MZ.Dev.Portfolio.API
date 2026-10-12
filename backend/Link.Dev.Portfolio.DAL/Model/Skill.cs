using System.ComponentModel.DataAnnotations.Schema;

namespace Link.Dev.Profolie.DAL.Model
{
    public class Skill : ModelBase
    {
        public string? Name { get; set; }
        public int Level { get; set; } = 100;

        // FK
        public string UserId { get; set; } = null!;
        public ApplicationUser User { get; set; } = null!;
    }
}