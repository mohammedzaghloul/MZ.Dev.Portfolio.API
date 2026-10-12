using AutoMapper;
using Link.Dev.Profolie.BLL.Dto.ProjectSkillDto;
using Link.Dev.Profolie.BLL.ErrorException;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.UnitOfWorks;
using Microsoft.EntityFrameworkCore;
using Link.Dev.Profolie.BLL.interfaces;

namespace Link.Dev.Profolie.BLL.Services
{
    public class ProjectSkillService : IProjectSkillService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IMapper _mapper;

        public ProjectSkillService(IUnitOfWork unitOfWork, IMapper mapper)
        {
            _unitOfWork = unitOfWork;
            _mapper = mapper;
        }

        public async Task<IReadOnlyList<ProjectSkillResponse>> GetAllAsync()
        {
            var projectSkills = await _unitOfWork.Repository<ProjectSkill>().GetAllAsync();
            return _mapper.Map<IReadOnlyList<ProjectSkillResponse>>(projectSkills);
        }

        public async Task<ProjectSkillResponse> GetByIdAsync(int id)
        {
            var projectSkill = await _unitOfWork.Repository<ProjectSkill>().GetByIdAsync(id);
            if (projectSkill == null)
                throw new NotFoundException($"ProjectSkill with ID {id} not found");

            return _mapper.Map<ProjectSkillResponse>(projectSkill);
        }

        public async Task<IReadOnlyList<ProjectSkillResponse>> GetByProjectIdAsync(int projectId)
        {
            // Filtered in SQL. These two methods pulled the entire join table over the
            // wire and discarded most of it in memory.
            var projectSkills = await _unitOfWork.Repository<ProjectSkill>()
                .FindAsync(ps => ps.ProjectId == projectId);
            return _mapper.Map<IReadOnlyList<ProjectSkillResponse>>(projectSkills);
        }

        public async Task<IReadOnlyList<ProjectSkillResponse>> GetBySkillIdAsync(int skillId)
        {
            var projectSkills = await _unitOfWork.Repository<ProjectSkill>()
                .FindAsync(ps => ps.SkillId == skillId);
            return _mapper.Map<IReadOnlyList<ProjectSkillResponse>>(projectSkills);
        }

        public async Task<ProjectSkillResponse> AddAsync(CreateProjectSkillDto dto, string callerId)
        {
            if (dto == null)
                throw new BadRequestException("ProjectSkill data cannot be null");

            // The project being tagged must belong to the caller, otherwise any
            // authenticated user could attach links to somebody else's project.
            var project = await _unitOfWork.Repository<Project>().GetByIdAsync(dto.ProjectId);
            if (project == null)
                throw new NotFoundException($"Project with ID {dto.ProjectId} not found");

            if (project.UserId != callerId)
                throw new UnauthorizedAccessException("You can only tag your own projects.");

            var projectSkill = _mapper.Map<ProjectSkill>(dto);
            await _unitOfWork.Repository<ProjectSkill>().AddAsync(projectSkill);
            await _unitOfWork.CompleteAsync();

            return _mapper.Map<ProjectSkillResponse>(projectSkill);
        }

        public async Task<bool> DeleteAsync(int id, string callerId)
        {
            var projectSkill = await _unitOfWork.Repository<ProjectSkill>().GetByIdAsync(id);
            if (projectSkill == null)
                throw new NotFoundException($"ProjectSkill with ID {id} not found");

            var project = await _unitOfWork.Repository<Project>().GetByIdAsync(projectSkill.ProjectId);
            if (project == null || project.UserId != callerId)
                throw new UnauthorizedAccessException("You can only edit your own projects.");

            await _unitOfWork.Repository<ProjectSkill>().DeleteAsync(projectSkill);
            await _unitOfWork.CompleteAsync();
            return true;
        }
    }
}
