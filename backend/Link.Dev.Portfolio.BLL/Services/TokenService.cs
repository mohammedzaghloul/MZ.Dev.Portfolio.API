using Link.Dev.Profolie.BLL.Dto.OAuth;
using Link.Dev.Profolie.BLL.Helper;
using Link.Dev.Profolie.BLL.interfaces;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace Link.Dev.Profolie.BLL.Services
{
    public class TokenService : ITokenService
    {
        private readonly JwtOptions _jwt;
        private readonly SymmetricSecurityKey _key;

        public TokenService(IOptions<JwtOptions> options)
        {
            _jwt = options.Value;

            // No fallback secret. IdentityServices already fails fast at startup
            // when the key is missing; a second, silent default here would only
            // matter if this service were ever reused in another host — and then
            // it would sign tokens with a key that is published on GitHub.
            if (string.IsNullOrWhiteSpace(_jwt.Secret))
                throw new InvalidOperationException(
                    "Jwt:Secret is not configured. Set it via user-secrets or an environment variable.");

            _key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.Secret));
        }

        public ResponseToken CreateToken(CreateTokenFormate createTokenFormate, TimeSpan? customLifetime = null)
        {
            var claims = new List<Claim>
            {
                new Claim(ClaimTypes.NameIdentifier, createTokenFormate.userId),
                new Claim(ClaimTypes.Email, createTokenFormate.email),
                new Claim(ClaimTypes.Role, createTokenFormate.role),
                new Claim(ClaimTypes.Name, createTokenFormate.Name)
            };

            var creds = new SigningCredentials(_key, SecurityAlgorithms.HmacSha512Signature);

            var expires = customLifetime.HasValue
                ? DateTime.UtcNow.Add(customLifetime.Value)
                : DateTime.UtcNow.AddDays(Math.Clamp(_jwt.ExpiryDays, 1, 30));

            var tokenDescriptor = new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity(claims),
                Expires = expires,
                SigningCredentials = creds,
                // Same values the validator checks — they come from one options
                // instance, so they can never drift apart.
                Issuer = _jwt.ValidIssuer,
                Audience = _jwt.ValidAudience,
                TokenType = "JWT",
                IncludeKeyIdInHeader = true
            };

            var tokenHandler = new JwtSecurityTokenHandler();
            var token = tokenHandler.CreateToken(tokenDescriptor);

            return new ResponseToken
            {
                Token = tokenHandler.WriteToken(token),
                Expiration = tokenDescriptor.Expires ?? DateTime.UtcNow,
            };
        }
    }
}
