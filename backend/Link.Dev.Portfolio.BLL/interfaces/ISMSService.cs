using System.Threading.Tasks;

namespace Link.Dev.Portfolio.BLL.interfaces
{
    public interface ISMSService
    {
        /// <summary>
        /// True when real Twilio credentials are present. Callers use it to degrade
        /// the flow gracefully instead of demanding an OTP that can never be delivered.
        /// </summary>
        bool IsConfigured { get; }

        Task SendOtpAsync(string phoneNumber, string otp);
    }
}
