namespace Link.Dev.Profolie.DAL.Model
{
    /// <summary>
    /// A message a visitor sent through the public portfolio contact form.
    /// </summary>
    public class VisitorMessage : ModelBase
    {
        public string Name { get; set; } = null!;
        public string Email { get; set; } = null!;
        public string Subject { get; set; } = null!;
        public string Message { get; set; } = null!;
        public bool IsRead { get; set; }

        // FK — the portfolio owner the message was sent to
        public string UserId { get; set; } = null!;
        public virtual ApplicationUser User { get; set; } = null!;
    }
}
