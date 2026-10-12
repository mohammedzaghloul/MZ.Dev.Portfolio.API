using AutoMapper;
using Link.Dev.Profolie.BLL.Dto.ExperienceDto;
using Link.Dev.Profolie.BLL.ErrorException;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.UnitOfWorks;

namespace Link.Dev.Profolie.BLL.Services
{
    public class ExperienceService : IExperienceService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IMapper _mapper;

        public ExperienceService(IUnitOfWork unitOfWork, IMapper mapper)
        {
            _unitOfWork = unitOfWork;
            _mapper = mapper;
        }

        public async Task<IReadOnlyList<ExperienceDto>> GetAllAsync()
        {
            var experiences = await _unitOfWork.Repository<Experience>().GetAllAsync();
            return _mapper.Map<IReadOnlyList<ExperienceDto>>(experiences);
        }

        public async Task<ExperienceDto> GetByIdAsync(int id)
        {
            var experience = await _unitOfWork.Repository<Experience>().GetByIdAsync(id);

            // This returned null through a non-nullable signature, so a bad id became
            // a NullReferenceException in the controller instead of a 404.
            if (experience == null)
                throw new NotFoundException($"Experience with ID {id} not found");

            return _mapper.Map<ExperienceDto>(experience);
        }

        public async Task<IReadOnlyList<ExperienceDto>> GetExperiencesByUserIdAsync(string userId)
        {
            var userExperiences = await _unitOfWork.Repository<Experience>()
                .FindAsync(e => e.UserId == userId, q => q.OrderByDescending(e => e.StartDate));
            return _mapper.Map<IReadOnlyList<ExperienceDto>>(userExperiences);
        }

        public async Task AddAsync(CreateExperienceDto dto, string callerId)
        {
            if (dto == null)
                throw new BadRequestException("Experience data cannot be null");

            var experience = _mapper.Map<Experience>(dto);

            // Taken from the token: CreateExperienceDto's UserId was client-supplied,
            // so anyone could write a job entry onto another user's profile.
            experience.UserId = callerId;

            await _unitOfWork.Repository<Experience>().AddAsync(experience);
            await _unitOfWork.CompleteAsync();
        }

        public async Task UpdateAsync(UpdateExperienceDto dto, string callerId)
        {
            if (dto == null)
                throw new BadRequestException("Experience data cannot be null");

            var experience = await _unitOfWork.Repository<Experience>().GetByIdAsync(dto.Id);

            // Previously a missing row fell through the `if` and reported success, so
            // the controller answered 200 "Experience updated successfully".
            if (experience == null)
                throw new NotFoundException($"Experience with ID {dto.Id} not found");

            if (experience.UserId != callerId)
                throw new UnauthorizedAccessException("You can only edit your own experience entries.");

            _mapper.Map(dto, experience);

            // The mapping profile would otherwise re-parent the row to a supplied id.
            experience.UserId = callerId;

            _unitOfWork.Repository<Experience>().Update(experience);
            await _unitOfWork.CompleteAsync();
        }

        public async Task<bool> DeleteAsync(int id, string callerId)
        {
            var experience = await _unitOfWork.Repository<Experience>().GetByIdAsync(id);
            if (experience == null)
                throw new NotFoundException($"Experience with ID {id} not found");

            if (experience.UserId != callerId)
                throw new UnauthorizedAccessException("You can only delete your own experience entries.");

            await _unitOfWork.Repository<Experience>().DeleteAsync(experience);
            await _unitOfWork.CompleteAsync();
            return true;
        }
    }
}
