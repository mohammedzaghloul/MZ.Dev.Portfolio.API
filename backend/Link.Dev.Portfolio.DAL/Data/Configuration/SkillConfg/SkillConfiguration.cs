using Link.Dev.Profolie.DAL.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Link.Dev.Profolie.DAL.Data.Configuration.SkillConfg
{
    public class SkillConfiguration : IEntityTypeConfiguration<Skill>
    {
        public void Configure(EntityTypeBuilder<Skill> builder)
        {
            builder.HasKey(s => s.Id);

            builder.Property(s => s.Name)
                .IsRequired()
                .HasMaxLength(100);

            builder.Property(s => s.UserId)
                .IsRequired()
                .HasMaxLength(450);

            // Restrict (NO ACTION) instead of Cascade: Skills and Projects both
            // cascade towards ProjectSkills, and SQL Server refuses a table that
            // is reachable by two cascade paths from the same delete. User
            // deletion flows remove skills explicitly instead.
            builder.HasOne(s => s.User)
                .WithMany(u => u.Skills)
                .HasForeignKey(s => s.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        }
    }
}
