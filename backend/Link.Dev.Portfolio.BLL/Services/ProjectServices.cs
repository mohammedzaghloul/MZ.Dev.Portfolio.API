using AutoMapper;
using Link.Dev.Profolie.BLL.Dto.ProjectDto;
using Link.Dev.Profolie.BLL.ErrorException;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.UnitOfWorks;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.BLL.interfaces.Upload;
using Link.Dev.Profolie.BLL.Services.Upload;

namespace Link.Dev.Profolie.BLL.Services
{
    public class ProjectServices : IProjectServices
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IMapper _mapper;
        private readonly IAttachmentService _attachmentService;

        public ProjectServices(IUnitOfWork unitOfWork, IMapper mapper, IAttachmentService attachmentService)
        {
            _unitOfWork = unitOfWork;
            _mapper = mapper;
            _attachmentService = attachmentService;
        }

        public async Task<IReadOnlyList<GetAllProject>> GetAllAsync()
        {
            var projects = await _unitOfWork.Repository<Project>().GetAllAsync();
            return _mapper.Map<IReadOnlyList<GetAllProject>>(projects);
        }

        public async Task<IReadOnlyList<GetAllProject>> GetByUserIdAsync(string userId)
        {
            var userProjects = await _unitOfWork.Repository<Project>()
                .FindAsync(p => p.UserId == userId, q => q.OrderByDescending(p => p.StartDate ?? p.CreatedOn));
            return _mapper.Map<IReadOnlyList<GetAllProject>>(userProjects);
        }

        public async Task<GetByIdProject> GetByIdAsync(int id)
        {
            var project = await _unitOfWork.Repository<Project>().GetByIdAsync(id);
            if (project == null)
                throw new NotFoundException($"Project with ID {id} not found");

            return _mapper.Map<GetByIdProject>(project);
        }

        public async Task AddAsync(CreateProjectDto dto, string callerId)
        {
            if (dto == null)
                throw new BadRequestException("Project data cannot be null");

            // Ownership comes from the token, never from the request body. The DTO's
            // UserId is client-supplied, so honouring it let any authenticated user
            // file a project under someone else's profile.
            var project = _mapper.Map<Project>(dto);
            project.UserId = callerId;

            if (dto.Image != null)
            {
                project.Image = await _attachmentService.UploadFileAsync(dto.Image, AttachmentService.KindProjects, callerId);
            }

            // Handle multiple images
            if (dto.Images != null && dto.Images.Count > 0)
            {
                var imageUrls = await _attachmentService.UploadImagesAsync(dto.Images, AttachmentService.KindProjects, callerId);
                project.Images = string.Join(",", imageUrls);
            }

            var uploadedVideos = await UploadProjectVideosAsync(dto.VideoFiles, callerId);
            project.Videos = uploadedVideos.Count == 0 ? null : string.Join(",", uploadedVideos);

            await _unitOfWork.Repository<Project>().AddAsync(project);
            await _unitOfWork.CompleteAsync();
        }

        public async Task UpdateAsync(ProjectUpdateDto dto, string callerId)
        {
            if (dto == null)
                throw new BadRequestException("Project data cannot be null");

            var existingProject = await _unitOfWork.Repository<Project>().GetByIdAsync(dto.Id);
            if (existingProject == null)
                throw new NotFoundException($"Project with ID {dto.Id} not found");

            // The id in the route was the only authorization input, so any
            // authenticated user could edit any project by guessing its number.
            if (existingProject.UserId != callerId)
                throw new UnauthorizedAccessException("You can only edit your own projects.");

            var existingVideos = ParseVideoUrls(existingProject.Videos);
            var retainedVideos = dto.VideosSpecified
                ? ParseVideoUrls(dto.Videos)
                : existingVideos;

            if (retainedVideos.Any(video => !existingVideos.Contains(video, StringComparer.Ordinal)))
                throw new BadRequestException("A project can only retain its existing video files.");

            if (retainedVideos.Count + (dto.VideoFiles?.Count ?? 0) > 5)
                throw new BadRequestException("A project can contain up to 5 videos.");

            var uploadedVideos = await UploadProjectVideosAsync(dto.VideoFiles, callerId);

            if (dto.ImageFile != null)
            {
                existingProject.Image = await _attachmentService.UpdateFileAsync(dto.ImageFile, existingProject.Image ?? "", AttachmentService.KindProjects, callerId);
            }

            _mapper.Map(dto, existingProject);

            // MapFrom(src => src.UserId) in the profile would otherwise re-parent the
            // project to whatever id the caller sent.
            existingProject.UserId = callerId;
            existingProject.Videos = retainedVideos.Concat(uploadedVideos).Any()
                ? string.Join(",", retainedVideos.Concat(uploadedVideos))
                : null;

            _unitOfWork.Repository<Project>().Update(existingProject);
            await _unitOfWork.CompleteAsync();

            foreach (var removedVideo in existingVideos.Except(retainedVideos, StringComparer.Ordinal))
                _attachmentService.DeleteOwnedStoredUrl(removedVideo, AttachmentService.KindVideos, callerId);
        }

        public async Task<bool> DeleteAsync(int id, string callerId)
        {
            var project = await _unitOfWork.Repository<Project>().GetByIdAsync(id);
            if (project == null)
                throw new NotFoundException($"Project with ID {id} not found");

            if (project.UserId != callerId)
                throw new UnauthorizedAccessException("You can only delete your own projects.");

            // Delete associated image if exists
            if (!string.IsNullOrEmpty(project.Image))
                _attachmentService.DeleteStoredUrl(project.Image);

            foreach (var video in ParseVideoUrls(project.Videos))
                _attachmentService.DeleteOwnedStoredUrl(video, AttachmentService.KindVideos, callerId);

            await _unitOfWork.Repository<Project>().DeleteAsync(project);
            await _unitOfWork.CompleteAsync();
            return true;
        }

        private async Task<List<string>> UploadProjectVideosAsync(List<Microsoft.AspNetCore.Http.IFormFile>? files, string callerId)
        {
            if (files == null || files.Count == 0)
                return new List<string>();

            if (files.Count > 5)
                throw new BadRequestException("A project can contain up to 5 videos.");

            var uploaded = new List<string>();
            try
            {
                foreach (var file in files)
                {
                    uploaded.Add(await _attachmentService.UploadFileAsync(
                        file,
                        AttachmentService.KindVideos,
                        callerId,
                        AttachmentService.AllowedVideoExtensions,
                        AttachmentService.MaxVideoFileSize));
                }

                return uploaded;
            }
            catch
            {
                foreach (var url in uploaded)
                    _attachmentService.DeleteOwnedStoredUrl(url, AttachmentService.KindVideos, callerId);
                throw;
            }
        }

        private static List<string> ParseVideoUrls(string? videos) =>
            string.IsNullOrWhiteSpace(videos)
                ? new List<string>()
                : videos.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .Distinct(StringComparer.Ordinal)
                    .ToList();
    }
}
