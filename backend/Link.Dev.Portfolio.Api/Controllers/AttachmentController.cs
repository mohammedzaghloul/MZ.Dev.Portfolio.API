using Link.Dev.Profolie.BLL.interfaces.Upload;
using Link.Dev.Profolie.BLL.Services.Upload;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using System.Collections.Generic;
using System.Security.Claims;
using System.Threading.Tasks;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    [EnableRateLimiting("UploadPolicy")]
    public class AttachmentController : ControllerBase
    {
        private readonly IAttachmentService _attachmentService;

        public AttachmentController(IAttachmentService attachmentService)
        {
            _attachmentService = attachmentService;
        }

        /// <summary>
        /// The caller's id, taken from the validated token. Every upload is namespaced
        /// under it, which is what stops one authenticated user from deleting another
        /// user's files — previously any GUID could be passed to the delete endpoint.
        /// </summary>
        private string CallerId => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty;

        // POST api/attachment/upload
        [HttpPost("upload")]
        public async Task<ActionResult<string>> UploadFile([FromForm] FileUploadDto dto, [FromQuery] string kind = AttachmentService.KindUploads)
        {
            if (dto?.File == null)
            {
                return BadRequest(new { message = "No file uploaded." });
            }

            var url = await _attachmentService.UploadFileAsync(dto.File, kind, CallerId);
            return Ok(new { url });
        }

        // POST api/attachment/upload-multiple
        [HttpPost("upload-multiple")]
        public async Task<ActionResult<List<string>>> UploadMultipleFiles(
            [FromForm] MultipleFilesUploadDto dto, [FromQuery] string kind = AttachmentService.KindUploads)
        {
            if (dto?.Files == null || dto.Files.Count == 0)
            {
                return BadRequest(new { message = "No files uploaded." });
            }

            var urls = await _attachmentService.UploadImagesAsync(dto.Files, kind, CallerId);
            return Ok(urls);
        }

        // PUT api/attachment/update
        [HttpPut("update")]
        public async Task<ActionResult<string>> UpdateFile(
            [FromForm] FileUploadDto dto, [FromQuery] string oldUrl, [FromQuery] string kind = AttachmentService.KindUploads)
        {
            if (dto?.File == null)
            {
                return BadRequest(new { message = "No file uploaded." });
            }

            var url = await _attachmentService.UpdateFileAsync(dto.File, oldUrl, kind, CallerId);
            return Ok(new { url });
        }

        // DELETE api/attachment/delete
        [HttpDelete("delete")]
        public ActionResult DeleteFile([FromQuery] string fileName, [FromQuery] string kind = AttachmentService.KindUploads)
        {
            if (string.IsNullOrWhiteSpace(fileName))
                return BadRequest(new { message = "A file name is required." });

            // Scoped to the caller's own folder, so a GUID belonging to someone else
            // simply is not there.
            var deleted = _attachmentService.DeleteFile(fileName, kind, CallerId);

            if (!deleted)
                return NotFound(new { message = "File not found or could not be deleted." });

            return NoContent();
        }
    }

    public class FileUploadDto
    {
        public IFormFile File { get; set; } = null!;
    }

    public class MultipleFilesUploadDto
    {
        public List<IFormFile> Files { get; set; } = [];
    }
}
