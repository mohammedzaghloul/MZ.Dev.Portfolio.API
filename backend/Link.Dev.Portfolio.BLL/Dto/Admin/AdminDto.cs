using System;
using System.Collections.Generic;

namespace Link.Dev.Portfolio.BLL.Dto.Admin
{
    public class AdminStatsDto
    {
        public int TotalUsers { get; set; }
        public int ActiveUsers { get; set; }
        public int InactiveUsers { get; set; }
        public int TotalProjects { get; set; }
        public int TotalCvs { get; set; }
        public int TotalSkills { get; set; }
        public int TotalMessages { get; set; }
        public List<AdminUserDto> RecentUsers { get; set; } = new List<AdminUserDto>();
    }

    public class AdminUserDto
    {
        public string Id { get; set; } = null!;
        public string? UserName { get; set; }
        public string? Email { get; set; }
        public string? PhoneNumber { get; set; }
        public string? Title { get; set; }
        public bool IsActive { get; set; }
        public bool EmailConfirmed { get; set; }
        public bool PhoneNumberConfirmed { get; set; }
        public int Views { get; set; }
        public string? Image { get; set; }
        public List<string> Roles { get; set; } = new List<string>();
        public int ProjectsCount { get; set; }
        public int CvsCount { get; set; }
    }

    public class UpdateUserRoleDto
    {
        public string Role { get; set; } = null!;
    }

    public class AdminProjectDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = null!;
        public string? Description { get; set; }
        public string? Image { get; set; }
        public string? Link { get; set; }
        public string? GithubLink { get; set; }
        public string? TechStack { get; set; }
        public DateTime CreatedOn { get; set; }
        public string UserId { get; set; } = null!;
        public string? OwnerName { get; set; }
        public string? OwnerEmail { get; set; }
    }

    public class AdminMessageDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = null!;
        public string Email { get; set; } = null!;
        public string Subject { get; set; } = null!;
        public string Message { get; set; } = null!;
        public bool IsRead { get; set; }
        public DateTime CreatedOn { get; set; }
        public string UserId { get; set; } = null!;
        public string? RecipientName { get; set; }
    }
}
