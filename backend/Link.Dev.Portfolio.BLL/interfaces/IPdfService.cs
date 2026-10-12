using System.Threading;
using System.Threading.Tasks;

namespace Link.Dev.Profolie.BLL.interfaces
{
    /// <summary>
    /// Renders an owned CV to a single-page A4 PDF.
    /// </summary>
    public interface IPdfService
    {
        Task<byte[]> RenderCvPdfAsync(
            string cvId,
            string ownerId,
            string accessToken = "",
            string template = "classic",
            CancellationToken cancellationToken = default);
    }
}
