using Link.Dev.Portfolio.BLL.Dto.Admin;
using Link.Dev.Portfolio.BLL.interfaces;
using Link.Dev.Portfolio.DAL.Model.CV;
using Link.Dev.Profolie.DAL.Data;
using Link.Dev.Profolie.DAL.Model;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Link.Dev.Portfolio.BLL.Services
{
    public class AdminService : IAdminService
    {
        private readonly ApplicationDbContext _db;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly RoleManager<IdentityRole> _roleManager;

        public AdminService(
            ApplicationDbContext db,
            UserManager<ApplicationUser> userManager,
            RoleManager<IdentityRole> roleManager)
        {
            _db = db;
            _userManager = userManager;
            _roleManager = roleManager;
        }

        public async Task<AdminStatsDto> GetStatsAsync()
        {
            var totalUsers = await _db.Users.CountAsync();
            var activeUsers = await _db.Users.CountAsync(u => u.IsActive);
            var inactiveUsers = totalUsers - activeUsers;
            var totalProjects = await _db.Projects.CountAsync(p => !p.IsDeleted);
            var totalCvs = await _db.CvProfiles.CountAsync(c => !c.IsDeleted);
            var totalSkills = await _db.Skills.CountAsync(s => !s.IsDeleted);
            var totalMessages = await _db.VisitorMessages.CountAsync(m => !m.IsDeleted);

            // Fetch top 5 recent users
            var recentUsers = await _db.Users
                .AsNoTracking()
                .OrderByDescending(u => u.Id)
                .Take(5)
                .ToListAsync();

            var recentUserDtos = new List<AdminUserDto>();
            foreach (var user in recentUsers)
            {
                var roles = (await _userManager.GetRolesAsync(user)).ToList();
                var pCount = await _db.Projects.CountAsync(p => p.UserId == user.Id && !p.IsDeleted);
                var cvCount = await _db.CvProfiles.CountAsync(c => c.UserId == user.Id && !c.IsDeleted);

                recentUserDtos.Add(new AdminUserDto
                {
                    Id = user.Id,
                    UserName = user.UserName,
                    Email = user.Email,
                    PhoneNumber = user.PhoneNumber,
                    Title = user.Title,
                    IsActive = user.IsActive,
                    EmailConfirmed = user.EmailConfirmed,
                    PhoneNumberConfirmed = user.PhoneNumberConfirmed,
                    Views = user.Views,
                    Image = user.Image,
                    Roles = roles,
                    ProjectsCount = pCount,
                    CvsCount = cvCount
                });
            }

            return new AdminStatsDto
            {
                TotalUsers = totalUsers,
                ActiveUsers = activeUsers,
                InactiveUsers = inactiveUsers,
                TotalProjects = totalProjects,
                TotalCvs = totalCvs,
                TotalSkills = totalSkills,
                TotalMessages = totalMessages,
                RecentUsers = recentUserDtos
            };
        }

        public async Task<List<AdminUserDto>> GetAllUsersAsync()
        {
            var users = await _db.Users.AsNoTracking().ToListAsync();
            var userDtos = new List<AdminUserDto>();

            var projectsCountByUser = await _db.Projects
                .Where(p => !p.IsDeleted)
                .GroupBy(p => p.UserId)
                .Select(g => new { UserId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.UserId, x => x.Count);

            var cvsCountByUser = await _db.CvProfiles
                .Where(c => !c.IsDeleted)
                .GroupBy(c => c.UserId)
                .Select(g => new { UserId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.UserId, x => x.Count);

            // Get user roles efficiently via AspNetUserRoles join
            var userRolesQuery = from ur in _db.UserRoles
                                 join r in _db.Roles on ur.RoleId equals r.Id
                                 select new { ur.UserId, RoleName = r.Name };
            var userRolesGrouped = await userRolesQuery.ToListAsync();
            var rolesByUserId = userRolesGrouped
                .GroupBy(x => x.UserId)
                .ToDictionary(g => g.Key, g => g.Select(x => x.RoleName!).ToList());

            foreach (var u in users)
            {
                rolesByUserId.TryGetValue(u.Id, out var roles);
                projectsCountByUser.TryGetValue(u.Id, out var pCount);
                cvsCountByUser.TryGetValue(u.Id, out var cvCount);

                userDtos.Add(new AdminUserDto
                {
                    Id = u.Id,
                    UserName = u.UserName,
                    Email = u.Email,
                    PhoneNumber = u.PhoneNumber,
                    Title = u.Title,
                    IsActive = u.IsActive,
                    EmailConfirmed = u.EmailConfirmed,
                    PhoneNumberConfirmed = u.PhoneNumberConfirmed,
                    Views = u.Views,
                    Image = u.Image,
                    Roles = roles ?? new List<string>(),
                    ProjectsCount = pCount,
                    CvsCount = cvCount
                });
            }

            return userDtos;
        }

        public async Task<bool> ToggleUserStatusAsync(string userId)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            user.IsActive = !user.IsActive;
            var res = await _userManager.UpdateAsync(user);
            return res.Succeeded;
        }

        public async Task<bool> UpdateUserRoleAsync(string userId, string newRole, string currentAdminId)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            // Make sure the role exists
            if (!await _roleManager.RoleExistsAsync(newRole))
            {
                var roleRes = await _roleManager.CreateAsync(new IdentityRole(newRole));
                if (!roleRes.Succeeded) return false;
            }

            // If demoting from Admin, prevent admin from locking themselves out
            if (user.Id == currentAdminId && newRole != "Admin")
            {
                return false;
            }

            var currentRoles = await _userManager.GetRolesAsync(user);

            // Remove existing roles
            if (currentRoles.Any())
            {
                await _userManager.RemoveFromRolesAsync(user, currentRoles);
            }

            // Assign new role
            var addRes = await _userManager.AddToRoleAsync(user, newRole);
            return addRes.Succeeded;
        }

        public async Task<bool> DeleteUserAsync(string userId, string currentAdminId)
        {
            // Cannot delete yourself
            if (userId == currentAdminId) return false;

            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            // Remove user's related entities to ensure clean deletion
            var projects = await _db.Projects.Where(p => p.UserId == userId).ToListAsync();
            _db.Projects.RemoveRange(projects);

            var skills = await _db.Skills.Where(s => s.UserId == userId).ToListAsync();
            _db.Skills.RemoveRange(skills);

            var experiences = await _db.Experiences.Where(e => e.UserId == userId).ToListAsync();
            _db.Experiences.RemoveRange(experiences);

            var contacts = await _db.Contacts.Where(c => c.UserId == userId).ToListAsync();
            _db.Contacts.RemoveRange(contacts);

            var messages = await _db.VisitorMessages.Where(m => m.UserId == userId).ToListAsync();
            _db.VisitorMessages.RemoveRange(messages);

            var cvs = await _db.CvProfiles.Where(c => c.UserId == userId).ToListAsync();
            _db.CvProfiles.RemoveRange(cvs);

            await _db.SaveChangesAsync();

            var delRes = await _userManager.DeleteAsync(user);
            return delRes.Succeeded;
        }

        public async Task<List<AdminProjectDto>> GetAllProjectsAsync()
        {
            return await _db.Projects
                .Where(p => !p.IsDeleted)
                .AsNoTracking()
                .Include(p => p.User)
                .OrderByDescending(p => p.CreatedOn)
                .Select(p => new AdminProjectDto
                {
                    Id = p.Id,
                    Name = p.Name,
                    Description = p.Description,
                    Image = p.Image ?? p.Images,
                    Link = p.Link,
                    GithubLink = p.GithubLink,
                    TechStack = p.TechStack,
                    CreatedOn = p.CreatedOn,
                    UserId = p.UserId,
                    OwnerName = p.User.UserName,
                    OwnerEmail = p.User.Email
                })
                .ToListAsync();
        }

        public async Task<bool> DeleteProjectAsync(int projectId)
        {
            var project = await _db.Projects.FindAsync(projectId);
            if (project == null) return false;

            _db.Projects.Remove(project);
            await _db.SaveChangesAsync();
            return true;
        }

        public async Task<List<AdminMessageDto>> GetAllMessagesAsync()
        {
            return await _db.VisitorMessages
                .Where(m => !m.IsDeleted)
                .AsNoTracking()
                .Include(m => m.User)
                .OrderByDescending(m => m.CreatedOn)
                .Select(m => new AdminMessageDto
                {
                    Id = m.Id,
                    Name = m.Name,
                    Email = m.Email,
                    Subject = m.Subject,
                    Message = m.Message,
                    IsRead = m.IsRead,
                    CreatedOn = m.CreatedOn,
                    UserId = m.UserId,
                    RecipientName = m.User.UserName
                })
                .ToListAsync();
        }

        public async Task<bool> DeleteMessageAsync(int messageId)
        {
            var msg = await _db.VisitorMessages.FindAsync(messageId);
            if (msg == null) return false;

            _db.VisitorMessages.Remove(msg);
            await _db.SaveChangesAsync();
            return true;
        }
    }
}
