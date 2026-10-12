using Microsoft.AspNetCore.Identity;
using System;
using System.Collections.Generic;
using System.Text;

namespace Link.Dev.Profolie.BLL.Dto
{
    public class Response<T>
    {
        public bool IsSuccess { get; set; }
        public string Message { get; set; } = null!;
        public List<string> Errors { get; set; } = null!;
        public string? Token { get; set; }
        public DateTime Expiration { get; set; }
        public string? Role { get; set; }

        /// <summary>
        /// Set by register when a verification step is actually pending:
        /// "phone" (WhatsApp OTP), "email" (confirmation link) or "both".
        /// The client uses it to show the right next step instead of guessing.
        /// </summary>
        public string? PendingVerification { get; set; }

        /// <summary>
        /// Optional payload for flows that return more than a token
        /// (e.g. Facebook sign-in returning a one-time link token).
        /// Null for every flow that does not set it.
        /// </summary>
        public T? Data { get; set; }
    }
}
