using Link.Dev.Profolie.DAL.Model;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Link.Dev.Profolie.DAL.Data.Configuration.VisitorMessageConfg
{
    public class VisitorMessageConfiguration : IEntityTypeConfiguration<VisitorMessage>
    {
        public void Configure(EntityTypeBuilder<VisitorMessage> builder)
        {
            builder.HasKey(m => m.Id);

            builder.Property(m => m.Name)
                .IsRequired()
                .HasMaxLength(150);

            builder.Property(m => m.Email)
                .IsRequired()
                .HasMaxLength(255);

            builder.Property(m => m.Subject)
                .IsRequired()
                .HasMaxLength(200);

            builder.Property(m => m.Message)
                .IsRequired()
                .HasMaxLength(4000);

            builder.Property(m => m.UserId)
                .IsRequired()
                .HasMaxLength(450);

            builder.HasIndex(m => m.UserId);

            builder.HasOne(m => m.User)
                .WithMany()
                .HasForeignKey(m => m.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}
