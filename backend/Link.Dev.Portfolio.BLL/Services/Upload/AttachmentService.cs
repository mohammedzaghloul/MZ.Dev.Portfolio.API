using Link.Dev.Profolie.BLL.interfaces.Upload;
using Microsoft.AspNetCore.Http;
using Link.Dev.Profolie.BLL.ErrorException;

namespace Link.Dev.Profolie.BLL.Services.Upload
{
    public class AttachmentService : IAttachmentService
    {
        private readonly List<string> AllowedExtensions = new() { ".jpg", ".jpeg", ".png", ".gif", ".webp", ".pdf" };
        private readonly long MaxFileSize = 5 * 1024 * 1024; // 5MB

        /// <summary>
        /// The only kinds of upload the API accepts. folderPath used to be an
        /// arbitrary query string value combined straight into a filesystem path, so
        /// "..\..\inetpub\wwwroot" — or a rooted "C:\Windows\Temp", which makes
        /// Path.Combine discard every earlier segment — wrote files anywhere the
        /// process could reach, and the paired delete endpoint removed them.
        /// </summary>
        public const string KindAvatars  = "avatars";
        public const string KindProjects = "projects";
        public const string KindResumes  = "resumes";
        public const string KindUploads  = "uploads";
        public const string KindVideos   = "videos";
        public const long MaxVideoFileSize = 100 * 1024 * 1024;
        public static readonly List<string> AllowedVideoExtensions = new() { ".mp4", ".webm" };

        private static readonly HashSet<string> AllowedKinds = new(StringComparer.OrdinalIgnoreCase)
        {
            KindAvatars, KindProjects, KindResumes, KindUploads, KindVideos
        };

        /// <summary>
        /// Builds the storage folder for an upload: a known kind plus the owner's id.
        ///
        /// Namespacing by owner is what makes DeleteFile safe to expose. Files are
        /// GUID-named, so without this any authenticated user could pass another
        /// user's GUID and delete their avatar or résumé.
        /// </summary>
        private static string BuildFolder(string kind, string? ownerId)
        {
            if (string.IsNullOrWhiteSpace(kind) || !AllowedKinds.Contains(kind))
                throw new BadRequestException($"Invalid upload kind. Allowed: {string.Join(", ", AllowedKinds)}.");

            // An unowned folder is still confined to its kind, so nothing escapes
            // wwwroot; it just carries no per-user segment.
            var owner = string.IsNullOrWhiteSpace(ownerId)
                ? string.Empty
                : ownerId.Trim().Replace(Path.DirectorySeparatorChar, '_').Replace('/', '_');

            return string.IsNullOrEmpty(owner) ? kind : $"{kind}/{owner}";
        }

        /// <summary>
        /// Resolves a folder to an absolute path and re-checks containment, so the
        /// guarantee holds even if the allow-list above is ever relaxed.
        /// </summary>
        private static string ResolveFolderPath(string folderPath)
        {
            var root = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "wwwroot"));
            var full = Path.GetFullPath(Path.Combine(root, folderPath));

            if (!full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new BadRequestException("Invalid upload folder.");

            return full;
        }

        /// <summary>
        /// Rejects any path that carries a directory component, so a stored URL can
        /// never escape its folder on the way to File.Delete.
        /// </summary>
        private static string ResolveFileName(string fileName)
        {
            var name = Path.GetFileName(fileName);

            if (string.IsNullOrWhiteSpace(name) || !string.Equals(name, fileName, StringComparison.Ordinal))
                throw new BadRequestException("Invalid file name.");

            return name;
        }

        /// <summary>
        /// Confirms the bytes match the extension being claimed. Previously the only
        /// check was the client-supplied name, and every accepted extension is served
        /// back by the static file middleware.
        /// </summary>
        private static async Task EnsureContentMatchesAsync(IFormFile file, string extension)
        {
            await using var stream = file.OpenReadStream();
            var header = new byte[12];
            var read = await stream.ReadAsync(header.AsMemory(0, header.Length));

            bool LooksLike(byte[] signature) =>
                read >= signature.Length && header.AsSpan(0, signature.Length).SequenceEqual(signature);

            var valid = extension switch
            {
                ".jpg" or ".jpeg" => LooksLike(new byte[] { 0xFF, 0xD8, 0xFF }),
                ".png"            => LooksLike(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
                ".gif"            => LooksLike("GIF87a"u8.ToArray()) || LooksLike("GIF89a"u8.ToArray()),
                ".webp"           => read >= 12 &&
                                     header.AsSpan(0, 4).SequenceEqual("RIFF"u8) &&
                                     header.AsSpan(8, 4).SequenceEqual("WEBP"u8),
                ".pdf"            => LooksLike("%PDF-"u8.ToArray()),
                ".mp4"            => string.Equals(file.ContentType, "video/mp4", StringComparison.OrdinalIgnoreCase) &&
                                     read >= 12 && header.AsSpan(4, 4).SequenceEqual("ftyp"u8),
                ".webm"           => string.Equals(file.ContentType, "video/webm", StringComparison.OrdinalIgnoreCase) &&
                                     LooksLike(new byte[] { 0x1A, 0x45, 0xDF, 0xA3 }),
                _ => true
            };

            if (!valid)
                throw new BadRequestException("The file contents do not match the file type.");
        }

        public async Task<string> UploadFileAsync(IFormFile file, string kind, string? ownerId = null, List<string>? allowedExtensions = null, long? maxFileSize = null)
        {
            if (file == null || file.Length == 0)
                throw new BadRequestException("File is required.");

            var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

            var extensions = allowedExtensions ?? AllowedExtensions;
            if (!extensions.Contains(extension))
                throw new BadRequestException($"Invalid file type. Allowed: {string.Join(", ", extensions)}");

            var sizeLimit = maxFileSize ?? MaxFileSize;
            if (file.Length > sizeLimit)
                throw new BadRequestException($"File size exceeds limit ({sizeLimit / 1024 / 1024}MB).");

            var folder = BuildFolder(kind, ownerId);
            var fullPath = ResolveFolderPath(folder);

            if (!Directory.Exists(fullPath))
                Directory.CreateDirectory(fullPath);

            await EnsureContentMatchesAsync(file, extension);

            var fileName = $"{Guid.NewGuid()}{extension}";
            var filePath = Path.Combine(fullPath, fileName);

            await using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            return $"/{folder}/{fileName}";
        }

        public async Task<List<string>> UploadImagesAsync(IEnumerable<IFormFile> files, string kind, string? ownerId = null, List<string>? allowedExtensions = null, long? maxFileSize = null)
        {
            var result = new List<string>();

            foreach (var file in files)
            {
                var url = await UploadFileAsync(file, kind, ownerId, allowedExtensions, maxFileSize);
                result.Add(url);
            }

            return result;
        }

        public async Task<string> UpdateFileAsync(IFormFile file, string oldUrl, string kind, string? ownerId = null, List<string>? allowedExtensions = null, long? maxFileSize = null)
        {
            // Write the replacement before removing the original. The previous order
            // deleted the old file first, so an upload rejected for type or size left
            // the record pointing at a file that no longer existed.
            var url = await UploadFileAsync(file, kind, ownerId, allowedExtensions, maxFileSize);

            if (!string.IsNullOrEmpty(oldUrl))
                DeleteFile(oldUrl, kind, ownerId);

            return url;
        }

        public bool DeleteFile(string fileNameOrUrl, string kind, string? ownerId = null)
        {
            if (string.IsNullOrWhiteSpace(fileNameOrUrl)) return false;

            try
            {
                var folder = BuildFolder(kind, ownerId);
                var name = ResolveFileName(fileNameOrUrl);

                var fullPath = Path.Combine(ResolveFolderPath(folder), name);

                if (!File.Exists(fullPath))
                    return false;

                File.Delete(fullPath);
                return true;
            }
            catch (BadRequestException)
            {
                // A rejected path is a refused request, not a failed cleanup.
                return false;
            }
            catch
            {
                return false;
            }
        }

        /// <summary>
        /// Best-effort cleanup for a URL stored before per-user folders existed. Only
        /// removes files that sit directly inside a known kind folder; anything with a
        /// directory component is left alone.
        /// </summary>
        public bool DeleteStoredUrl(string url)
        {
            if (string.IsNullOrWhiteSpace(url)) return false;

            try
            {
                var relative = url.TrimStart('/').Replace('\\', '/');
                var segments = relative.Split('/', StringSplitOptions.RemoveEmptyEntries);

                if (segments.Length != 2)
                    return false;

                if (!AllowedKinds.Contains(segments[0]))
                    return false;

                var fullPath = Path.Combine(ResolveFolderPath(segments[0]), ResolveFileName(segments[1]));

                if (!File.Exists(fullPath))
                    return false;

                File.Delete(fullPath);
                return true;
            }
            catch
            {
                return false;
            }
        }

        public bool DeleteOwnedStoredUrl(string url, string kind, string ownerId)
        {
            if (string.IsNullOrWhiteSpace(url) || string.IsNullOrWhiteSpace(ownerId))
                return false;

            try
            {
                var folder = BuildFolder(kind, ownerId);
                var relative = url.TrimStart('/').Replace('\\', '/');
                var prefix = folder + "/";
                if (!relative.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    return false;

                var fileName = relative[prefix.Length..];
                if (fileName.Contains('/'))
                    return false;

                var path = Path.Combine(ResolveFolderPath(folder), ResolveFileName(fileName));
                if (!File.Exists(path))
                    return false;

                File.Delete(path);
                return true;
            }
            catch
            {
                return false;
            }
        }
    }
}
