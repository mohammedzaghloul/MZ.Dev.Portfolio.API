using System.ComponentModel.DataAnnotations;

namespace Link.Dev.Profolie.BLL.Dto.VisitorMessageDto
{
    /// <summary>
    /// Payload the public contact form posts. No authentication: visitors
    /// submit messages to a portfolio owner.
    /// </summary>
    public class CreateVisitorMessageDto
    {
        [Required]
        public string? UserId { get; set; }

        [Required]
        [MaxLength(150)]
        public string? Name { get; set; }

        [Required]
        [EmailAddress]
        [MaxLength(255)]
        public string? Email { get; set; }

        [Required]
        [MaxLength(200)]
        public string? Subject { get; set; }

        [Required]
        [MaxLength(4000)]
        public string? Message { get; set; }
    }

    public class VisitorMessageResponse
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Subject { get; set; } = string.Empty;
        public string Message { get; set; } = string.Empty;
        public bool IsRead { get; set; }
        public DateTime CreatedOn { get; set; }
        public bool? NotificationEmailSent { get; set; }
    }
}
