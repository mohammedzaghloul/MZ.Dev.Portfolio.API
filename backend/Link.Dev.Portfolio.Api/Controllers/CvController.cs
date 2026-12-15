using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Link.Dev.Profolie.BLL.Dto.CvDto;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.BLL.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Link.Dev.Profolie.Api.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class CvController : ControllerBase
    {
        private readonly ICvParserService _cvParserService;
        private readonly ICvService _cvService;
        private readonly IPdfService _pdfService;

        public CvController(ICvParserService cvParserService, ICvService cvService, IPdfService pdfService)
        {
            _cvParserService = cvParserService;
            _cvService = cvService;
            _pdfService = pdfService;
        }

        [HttpPost("upload")]
        [EnableRateLimiting("UploadPolicy")]
        public async Task<ActionResult<CvExtractedDataDto>> UploadCv(IFormFile file)
        {
            if (file == null || file.Length == 0)
                return BadRequest("Please upload a valid CV file.");

            try
            {
                var result = await _cvParserService.ParseCvAsync(file);
                return Ok(result);
            }
            catch (NotSupportedException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex) when (ex.Message.Contains("readable text"))
            {
                // The upload itself was fine, the document just has nothing to read.
                // The user needs that reason, not a generic server error.
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                //  This bypassed ExceptionMiddleware's sanitisation by catching here, and
                //  CvParserService builds its messages from the upstream AI provider's
                //  response body — so `details` handed the raw provider error to any
                //  authenticated user. Log it server-side instead.
                Console.Error.WriteLine($"CV parsing failed: {ex}");
                return StatusCode(StatusCodes.Status500InternalServerError,
                    new { message = "An error occurred while parsing the CV." });
            }
        }

        [HttpGet]
        [HttpGet("my-cvs")]
        public async Task<ActionResult<IReadOnlyList<CvResponseDto>>> GetMyCvs()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var cvs = await _cvService.GetMyCvsAsync(userId);
            return Ok(cvs);
        }

        [HttpGet("{id}")]
        public async Task<ActionResult<CvResponseDto>> GetById(int id)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var cv = await _cvService.GetByIdAsync(id, userId);
            if (cv == null) return NotFound("CV not found or unauthorized.");

            return Ok(cv);
        }

        [HttpPost]
        public async Task<ActionResult<CvResponseDto>> Create([FromBody] CreateCvDto dto)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            if (!ModelState.IsValid) return BadRequest(ModelState);

            var cv = await _cvService.CreateAsync(userId, dto);
            return CreatedAtAction(nameof(GetById), new { id = cv.Id }, cv);
        }

        [HttpPut("{id}")]
        public async Task<ActionResult<CvResponseDto>> Update(int id, [FromBody] CreateCvDto dto)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            if (!ModelState.IsValid) return BadRequest(ModelState);

            var updated = await _cvService.UpdateAsync(id, userId, dto);
            if (updated == null) return NotFound("CV not found or unauthorized.");

            return Ok(updated);
        }

        [HttpDelete("{id}")]
        public async Task<ActionResult> Delete(int id)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var deleted = await _cvService.DeleteAsync(id, userId);
            if (!deleted) return NotFound("CV not found or unauthorized.");

            return NoContent();
        }

        /// <summary>
        /// Streams a single-page A4 PDF of the CV.
        ///
        /// The PDF is rendered from the same template the editor previews, so it
        /// matches the on-screen document rather than approximating it. Owner-only:
        /// a CV that is not the caller's returns the same 404 as a missing one.
        /// </summary>
        [HttpGet("{id}/pdf")]
        [EnableRateLimiting("UploadPolicy")]
        public async Task<ActionResult> DownloadPdf(int id, [FromQuery] string template = "classic", CancellationToken cancellationToken = default)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            try
            {
                var authorization = Request.Headers["Authorization"].ToString();
                var accessToken = authorization.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)
                    ? authorization[7..].Trim()
                    : string.Empty;
                var bytes = await _pdfService.RenderCvPdfAsync(id.ToString(), userId, accessToken, template, cancellationToken);

                // A stable, filesystem-safe file name. The slug is generated on the
                // server and is already slug-safe; the title is not, so it is only
                // used after the unsafe characters are dropped.
                var cv = await _cvService.GetByIdAsync(id, userId);
                var name = SanitizeFileName(cv?.Title ?? cv?.FullName ?? "cv");
                var bytesToWrite = bytes;

                return File(bytesToWrite, "application/pdf", $"{name}.pdf");
            }
            catch (PdfRenderException ex)
            {
                Console.Error.WriteLine($"PDF render failed for CV {id}: {ex}");
                return StatusCode(StatusCodes.Status500InternalServerError,
                    new { message = "The PDF could not be generated." });
            }
        }

        /// <summary>Strips characters Windows and browsers reject in a file name.</summary>
        private static string SanitizeFileName(string value)
        {
            var invalid = System.IO.Path.GetInvalidFileNameChars();
            var cleaned = new string((value ?? "cv")
                .Trim()
                .Select(c => invalid.Contains(c) ? '-' : c)
                .ToArray());

            // Long titles would be truncated inconsistently across platforms.
            return cleaned.Length > 80 ? cleaned.Substring(0, 80).Trim() : cleaned;
        }

        [HttpGet("/api/public/resume/{slug}")]
        [AllowAnonymous]
        public async Task<ActionResult<CvResponseDto>> GetBySlugPublic(string slug)
        {
            var cv = await _cvService.GetBySlugPublicAsync(slug);
            if (cv == null) return NotFound("Public resume not found.");

            return Ok(cv);
        }

        [HttpPost("suggest-experience")]
        [Authorize]
        public async Task<IActionResult> SuggestExperience([FromBody] SuggestExperienceRequest request)
        {
            var text = await _cvParserService.SuggestExperienceDescriptionAsync(request?.Title ?? string.Empty, request?.Company);
            return Ok(new { description = text });
        }
    }

    public class SuggestExperienceRequest
    {
        public string Title { get; set; } = string.Empty;
        public string? Company { get; set; }
    }
}
