using Microsoft.AspNetCore.Http;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Link.Dev.Profolie.BLL.interfaces.Upload
{
    public interface IAttachmentService
    {
        /// <summary>
        /// Stores a file and returns its public URL.
        /// </summary>
        /// <param name="kind">One of the AttachmentService kind constants. Never a free-form path.</param>
        /// <param name="ownerId">The caller's user id; the file is namespaced under it so only that user can delete it.</param>
        Task<string> UploadFileAsync(IFormFile file, string kind, string? ownerId = null, List<string>? allowedExtensions = null, long? maxFileSize = null);

        Task<List<string>> UploadImagesAsync(IEnumerable<IFormFile> files, string kind, string? ownerId = null, List<string>? allowedExtensions = null, long? maxFileSize = null);

        Task<string> UpdateFileAsync(IFormFile file, string oldUrl, string kind, string? ownerId = null, List<string>? allowedExtensions = null, long? maxFileSize = null);

        bool DeleteFile(string fileNameOrUrl, string kind, string? ownerId = null);

        /// <summary>Best-effort removal of a URL stored before per-user folders existed.</summary>
        bool DeleteStoredUrl(string url);

        /// <summary>Removes a stored URL only when it belongs to the specified owner and upload kind.</summary>
        bool DeleteOwnedStoredUrl(string url, string kind, string ownerId);
    }
}
