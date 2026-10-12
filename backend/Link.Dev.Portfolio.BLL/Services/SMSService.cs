using Link.Dev.Portfolio.BLL.Helpers;
using Link.Dev.Portfolio.BLL.interfaces;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Text.Json;
using Twilio;
using Twilio.Rest.Api.V2010.Account;
using Twilio.Types;

namespace Link.Dev.Portfolio.BLL.Services
{
    public class SMSService : ISMSService
    {
        private readonly TwilioSettings       _twilio;
        private readonly IHostEnvironment     _environment;
        private readonly ILogger<SMSService> _logger;

        public SMSService(
            IOptions<TwilioSettings> twilio,
            IHostEnvironment environment,
            ILogger<SMSService> logger)
        {
            _twilio      = twilio.Value;
            _environment = environment;
            _logger      = logger;
        }

        /// <summary>
        /// True when real credentials are present. A placeholder token is treated as
        /// "not configured" so we never call Twilio with a value that cannot authenticate.
        /// </summary>
        public bool IsConfigured =>
            !string.IsNullOrWhiteSpace(_twilio.AccountSID) &&
            !string.IsNullOrWhiteSpace(_twilio.AuthToken) &&
            !_twilio.AuthToken.StartsWith("[") &&
            !string.IsNullOrWhiteSpace(_twilio.WhatsAppFrom);

        public Task SendOtpAsync(string phoneNumber, string otp)
        {
            if (string.IsNullOrWhiteSpace(phoneNumber))
                throw new ArgumentException("A phone number is required to send an OTP.", nameof(phoneNumber));

            if (!IsConfigured)
            {
                // No usable Twilio credentials. In Development we still log the code so the
                // verification flow stays testable; elsewhere we report a configuration fault.
                if (_environment.IsDevelopment())
                {
                    _logger.LogWarning(
                        "Twilio is not configured. OTP {Otp} for {Phone} was logged instead of sent.",
                        otp, phoneNumber);

                    return Task.CompletedTask;
                }

                throw new InvalidOperationException(
                    "WhatsApp delivery is not configured. Set Twilio:AuthToken with a valid Twilio auth token.");
            }

            TwilioClient.Init(_twilio.AccountSID, _twilio.AuthToken);

            // Format: whatsapp:+201009901702
            var to   = phoneNumber.StartsWith("whatsapp:") ? phoneNumber : $"whatsapp:{phoneNumber}";
            var from = _twilio.WhatsAppFrom;

            // Variables for the content template — {1} = OTP code
            var variables = JsonSerializer.Serialize(new Dictionary<string, string>
            {
                { "1", otp }
            });

            var messageOptions = new CreateMessageOptions(new PhoneNumber(to))
            {
                From             = new PhoneNumber(from),
                ContentSid       = _twilio.ContentSid,
                ContentVariables = variables
            };

            MessageResource.Create(messageOptions);
            return Task.CompletedTask;
        }
    }
}