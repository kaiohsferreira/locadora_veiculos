using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Autenticacao;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Emite o JWT assinado em HS256 com JsonWebTokenHandler. A expiracao e calculada a
    /// partir de DateTime.Now (R5); a biblioteca converte para UTC no token. As claims
    /// sao sub (id), role (perfil), nome, cargo (so funcionario), sv (versao da sessao), jti.
    /// Nunca CPF, senha ou hash. A versao da sessao e um HMAC da senha_hash: nao reversivel.
    /// </summary>
    public class TokenService : ITokenService
    {
        private readonly JwtOptions _options;
        private readonly ILogService _logService;
        private readonly JsonWebTokenHandler _tokenHandler;

        public TokenService(JwtOptions options, ILogService logService)
        {
            _options = options;
            _logService = logService;
            _tokenHandler = new JsonWebTokenHandler();
        }

        /// <summary>
        /// Gera o token do usuario autenticado. Cargo e empresa (claim emp) so para funcionario.
        /// lembrar=true usa Jwt:ExpiracaoLembrarDias; false usa Jwt:ExpiracaoMinutos.
        /// </summary>
        public TokenGeradoVO GerarToken(PerfilUsuario perfil, int idUsuario, string nome, CargoFuncionario? cargo, string versaoSessao, bool lembrar, int? idEmpresa)
        {
            try
            {
                DateTime agora = DateTime.Now;
                DateTime expiraEm = lembrar
                    ? agora.AddDays(_options.ExpiracaoLembrarDias)
                    : agora.AddMinutes(_options.ExpiracaoMinutos);

                Dictionary<string, object> claims = new Dictionary<string, object>
                {
                    { JwtRegisteredClaimNames.Sub, idUsuario.ToString(CultureInfo.InvariantCulture) },
                    { ConstantsValues.ClaimRole, perfil.ToString() },
                    { ConstantsValues.ClaimNome, nome },
                    { ConstantsValues.ClaimVersaoSessao, versaoSessao },
                    { JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString() }
                };

                if (cargo.HasValue)
                {
                    claims[ConstantsValues.ClaimCargo] = cargo.Value.ToString();
                }

                // Empresa do funcionario (v3): conferida contra o banco na validacao do token.
                if (perfil == PerfilUsuario.FUNCIONARIO && idEmpresa.HasValue)
                {
                    claims[ConstantsValues.ClaimEmpresa] = idEmpresa.Value.ToString(CultureInfo.InvariantCulture);
                }

                SigningCredentials credenciais = new SigningCredentials(
                    new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Chave)),
                    SecurityAlgorithms.HmacSha256);

                SecurityTokenDescriptor descritor = new SecurityTokenDescriptor
                {
                    Issuer = _options.Emissor,
                    Audience = _options.Audiencia,
                    IssuedAt = agora,
                    NotBefore = agora,
                    Expires = expiraEm,
                    Claims = claims,
                    SigningCredentials = credenciais
                };

                string token = _tokenHandler.CreateToken(descritor);

                TokenGeradoVO tokenGerado = new TokenGeradoVO
                {
                    Token = token,
                    ExpiraEm = expiraEm
                };

                return tokenGerado;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroGerarToken, GetType().ToString());
                throw;
            }
        }

        /// <summary>Calcula a versao da sessao (claim sv): Base64Url dos 16 primeiros bytes de HMAC-SHA256(Jwt:Chave, senhaHash). Nunca e registrada.</summary>
        public string CalcularVersaoSessao(string senhaHash)
        {
            try
            {
                return CalcularHmacBase64Url(Encoding.UTF8.GetBytes(senhaHash));
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroCalcularVersaoSessao, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Versao da sessao do cliente. Com versao 0 devolve EXATAMENTE a forma de um parametro (quem ja tem token segue valendo na
        /// publicacao). Com outro numero, o mesmo HMAC sobre o hash e a versao, para que bloquear ou desbloquear mude a sv.
        /// </summary>
        public string CalcularVersaoSessao(string senhaHash, int versaoSessao)
        {
            try
            {
                if (versaoSessao == 0)
                {
                    return CalcularVersaoSessao(senhaHash);
                }

                string mensagem = senhaHash + ConstantsValues.SeparadorVersaoSessao + versaoSessao.ToString(CultureInfo.InvariantCulture);

                return CalcularHmacBase64Url(Encoding.UTF8.GetBytes(mensagem));
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroCalcularVersaoSessao, GetType().ToString());
                throw;
            }
        }

        /// <summary>HMAC-SHA256 com a Jwt:Chave sobre a mensagem, truncado nos 16 primeiros bytes e em Base64Url.</summary>
        private string CalcularHmacBase64Url(byte[] mensagem)
        {
            byte[] chave = Encoding.UTF8.GetBytes(_options.Chave);

            using HMACSHA256 hmac = new HMACSHA256(chave);
            byte[] hash = hmac.ComputeHash(mensagem);

            byte[] versao = new byte[ConstantsValues.TamanhoVersaoSessaoBytes];
            Array.Copy(hash, versao, versao.Length);

            return ToBase64Url(versao);
        }

        /// <summary>Base64 sem preenchimento e com os caracteres seguros para URL (RFC 4648, secao 5).</summary>
        private static string ToBase64Url(byte[] bytes)
        {
            string base64 = Convert.ToBase64String(bytes);

            return base64.TrimEnd('=').Replace('+', '-').Replace('/', '_');
        }
    }
}
