using Link.Dev.Profolie.BLL.Dto.VisitorMessageDto;
using Link.Dev.Profolie.BLL.ErrorException;
using Link.Dev.Profolie.BLL.interfaces;
using Link.Dev.Profolie.DAL.Model;
using Link.Dev.Profolie.DAL.UnitOfWorks;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using System.Net;

namespace Link.Dev.Profolie.BLL.Services
{
    public class VisitorMessageService : IVisitorMessageService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IEmailSender _emailSender;
        private readonly ILogger<VisitorMessageService> _logger;

        public VisitorMessageService(
            IUnitOfWork unitOfWork,
            UserManager<ApplicationUser> userManager,
            IEmailSender emailSender,
            ILogger<VisitorMessageService> logger)
        {
            _unitOfWork = unitOfWork;
            _userManager = userManager;
            _emailSender = emailSender;
            _logger = logger;
        }

        public async Task<VisitorMessageResponse> AddAsync(CreateVisitorMessageDto dto)
        {
            if (dto is null)
                throw new BadRequestException("Message data cannot be null");

            var userId = dto.UserId?.Trim();
            if (string.IsNullOrEmpty(userId))
                throw new BadRequestException("UserId is required");

            // Reject messages aimed at unknown or hidden portfolios instead of
            // letting the FK constraint blow up as a 500 later.
            var owner = await _userManager.FindByIdAsync(userId);
            if (owner == null || !owner.IsActive)
                throw new NotFoundException($"Portfolio owner '{userId}' not found");

            var message = new VisitorMessage
            {
                Name = dto.Name?.Trim() ?? string.Empty,
                Email = dto.Email?.Trim() ?? string.Empty,
                Subject = dto.Subject?.Trim() ?? string.Empty,
                Message = dto.Message?.Trim() ?? string.Empty,
                UserId = userId,
                IsRead = false
            };

            await _unitOfWork.Repository<VisitorMessage>().AddAsync(message);
            await _unitOfWork.CompleteAsync();

            var notificationEmailSent = await SendOwnerNotificationAsync(owner, message);
            return ToResponse(message, notificationEmailSent);
        }

        public async Task<IReadOnlyList<VisitorMessageResponse>> GetByUserAsync(string userId)
        {
            var messages = await _unitOfWork.Repository<VisitorMessage>()
                .FindAsync(m => m.UserId == userId, q => q.OrderByDescending(m => m.CreatedOn));

            return messages.Select(message => ToResponse(message)).ToList();
        }

        private async Task<bool> SendOwnerNotificationAsync(ApplicationUser owner, VisitorMessage message)
        {
            if (string.IsNullOrWhiteSpace(owner.Email))
            {
                _logger.LogWarning(
                    "Visitor message {MessageId} was saved for portfolio owner {UserId}, but the owner has no email address.",
                    message.Id,
                    owner.Id);
                return false;
            }

            if (!_emailSender.IsConfigured)
            {
                _logger.LogWarning(
                    "Visitor message {MessageId} was saved for portfolio owner {UserId}, but email delivery is not configured.",
                    message.Id,
                    owner.Id);
                return false;
            }

            var safeName = WebUtility.HtmlEncode(message.Name);
            var safeEmail = WebUtility.HtmlEncode(message.Email);
            var safeSubject = WebUtility.HtmlEncode(message.Subject);
            var safeMessage = WebUtility.HtmlEncode(message.Message).Replace("\r\n", "<br>").Replace("\n", "<br>");
            var emailSubject = $"New portfolio message: {message.Subject.Replace("\r", " ").Replace("\n", " ").Trim()}";
            var htmlBody = $"""
                <html>
                  <body style="font-family:Arial,sans-serif;line-height:1.6;color:#172033">
                    <h2>New message from your portfolio</h2>
                    <p><strong>From:</strong> {safeName} (<a href="mailto:{safeEmail}">{safeEmail}</a>)</p>
                    <p><strong>Subject:</strong> {safeSubject}</p>
                    <p><strong>Message:</strong></p>
                    <p>{safeMessage}</p>
                  </body>
                </html>
                """;

            try
            {
                await _emailSender.SendEmailAsync(owner.Email, emailSubject, htmlBody);
                return true;
            }
            catch (Exception exception)
            {
                _logger.LogWarning(
                    exception,
                    "Visitor message {MessageId} was saved for portfolio owner {UserId}, but its notification email could not be sent.",
                    message.Id,
                    owner.Id);
                return false;
            }
        }

        private static VisitorMessageResponse ToResponse(VisitorMessage m, bool? notificationEmailSent = null) => new VisitorMessageResponse
        {
            Id = m.Id,
            Name = m.Name,
            Email = m.Email,
            Subject = m.Subject,
            Message = m.Message,
            IsRead = m.IsRead,
            CreatedOn = m.CreatedOn,
            NotificationEmailSent = notificationEmailSent
        };
    }
}
