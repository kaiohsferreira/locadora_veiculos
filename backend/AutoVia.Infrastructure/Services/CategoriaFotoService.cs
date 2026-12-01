using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Interfaces;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Services
{
    /// <summary>
    /// Foto da categoria (uma por categoria), no molde da foto do veiculo. Sessao do administrador da operadora (politica na classe).
    /// Envio: categoria ativa (404); processamento; objeto novo no armazenamento; gravacao da chave CONDICIONADA a chave lida (se outro
    /// envio venceu, relê e tenta de novo, no maximo ConstantsValues.MaximoTentativasGravacaoChaveFotoCategoria vezes); objeto que estava na
    /// chave lida removido por ultimo (falha so registra). Qualquer saida sem gravacao desfaz o objeto novo e relanca a excecao ORIGINAL.
    /// Remocao: objeto primeiro (falha = 502, nada muda), chave zerada SO se ainda for a removida (outra troca no meio: 204 sem mais nada).
    /// Chave, URL e bytes nunca vao para o log: so os ids da categoria e do funcionario.
    /// </summary>
    public sealed class CategoriaFotoService : ICategoriaFotoService
    {
        private readonly ICategoriaRepository _categoriaRepository;
        private readonly IProcessadorFotoService _processadorFotoService;
        private readonly IArmazenamentoGateway _armazenamentoGateway;
        private readonly IContextoEmpresa _contextoEmpresa;
        private readonly IMapper _mapper;
        private readonly IFotoCategoriaService _fotoCategoriaService;
        private readonly ILogService _logService;

        public CategoriaFotoService(
            ICategoriaRepository categoriaRepository,
            IProcessadorFotoService processadorFotoService,
            IArmazenamentoGateway armazenamentoGateway,
            IContextoEmpresa contextoEmpresa,
            IMapper mapper,
            IFotoCategoriaService fotoCategoriaService,
            ILogService logService)
        {
            _categoriaRepository = categoriaRepository;
            _processadorFotoService = processadorFotoService;
            _armazenamentoGateway = armazenamentoGateway;
            _contextoEmpresa = contextoEmpresa;
            _mapper = mapper;
            _fotoCategoriaService = fotoCategoriaService;
            _logService = logService;
        }

        /// <summary>
        /// Ordem: id; sessao; categoria ativa (404) e chave lida; processamento (lado 960); objeto novo; gravacao condicionada (com novas
        /// tentativas); remocao do objeto substituido (so registra se falhar). Sem gravacao, o objeto novo sai e a excecao original segue.
        /// </summary>
        public async Task<ReturnCategoriaVO> EnviarAsync(int idCategoria, byte[]? conteudo, string? contentType, CancellationToken cancellationToken = default)
        {
            try
            {
                if (idCategoria <= 0)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }

                int idFuncionario = ObterFuncionarioDoContexto();

                Categoria? categoria = await _categoriaRepository.FindByIdAsync(idCategoria);
                if (categoria == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }

                string? chaveLida = categoria.ChaveFoto;

                FotoProcessada processada = await _processadorFotoService.ProcessarAsync(conteudo, contentType, ConstantsValues.LadoMaximoFotoCategoriaPixels, cancellationToken);

                string chave = RegrasCategoriaFoto.MontarChaveObjeto(idCategoria, Guid.NewGuid());
                await _armazenamentoGateway.EnviarAsync(chave, processada.Conteudo, processada.ContentType, cancellationToken);

                string? chaveSubstituida;
                try
                {
                    chaveSubstituida = await GravarComConferenciaAsync(idCategoria, chaveLida, chave);
                }
                catch (Exception)
                {
                    await DesfazerEnvioSeNaoGravadoAsync(idCategoria, chave);
                    throw;
                }

                await RemoverArquivoSubstituidoAsync(chaveSubstituida);

                _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogCategoriaFotoEnviada, idCategoria, idFuncionario), GetType().ToString());

                categoria.ChaveFoto = chave;
                ReturnCategoriaVO retorno = _mapper.Map<ReturnCategoriaVO>(categoria);
                await _fotoCategoriaService.PreencherAsync(new List<Categoria> { categoria }, new List<ReturnCategoriaVO> { retorno }, cancellationToken);

                return retorno;
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (UnauthorizedException)
            {
                throw;
            }
            catch (FluentValidation.ValidationException)
            {
                throw;
            }
            catch (LimiteExcedidoException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroEnviarFotoCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Ordem: id; sessao; categoria ativa (404); sem chave, 204; objeto removido (falha = 502, chave intacta); chave zerada so se
        /// ainda for a removida (condicionada so ao id e a chave, sem exigir categoria ativa). Se a zeragem nao altera a linha,
        /// responde 204 e registra o informativo LogCategoriaFotoRemocaoSemEfeito com o id da categoria.
        /// </summary>
        public async Task RemoverAsync(int idCategoria, CancellationToken cancellationToken = default)
        {
            try
            {
                if (idCategoria <= 0)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }

                int idFuncionario = ObterFuncionarioDoContexto();

                Categoria? categoria = await _categoriaRepository.FindByIdAsync(idCategoria);
                if (categoria == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }

                string? chave = categoria.ChaveFoto;
                if (string.IsNullOrWhiteSpace(chave))
                {
                    return;
                }

                await _armazenamentoGateway.RemoverAsync(chave, cancellationToken);

                bool zerou = await _categoriaRepository.ZerarChaveFotoSeIgualWithDisabledsAsync(idCategoria, chave);
                if (zerou)
                {
                    _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogCategoriaFotoRemovida, idCategoria, idFuncionario), GetType().ToString());
                }
                else
                {
                    _logService.WriteInfo(string.Format(CultureInfo.InvariantCulture, ConstantsMessage.LogCategoriaFotoRemocaoSemEfeito, idCategoria), GetType().ToString());
                }
            }
            catch (BusinessException)
            {
                throw;
            }
            catch (NotFoundException)
            {
                throw;
            }
            catch (UnauthorizedException)
            {
                throw;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroRemoverFotoCategoria, GetType().ToString());
                throw;
            }
        }

        /// <summary>
        /// Grava a chave nova so se a chave da categoria ainda for a chaveEsperada. Se nao gravou, relê a categoria: inexistente ou
        /// desativada vira NotFoundException; chave mudada por outro envio vira nova tentativa com a chave lida agora. Estourado o
        /// maximo de tentativas, BusinessException (409). Devolve a chave que estava gravada no momento da gravacao (a substituida).
        /// </summary>
        private async Task<string?> GravarComConferenciaAsync(int idCategoria, string? chaveLida, string chaveNova)
        {
            string? chaveEsperada = chaveLida;

            for (int tentativa = 1; tentativa <= ConstantsValues.MaximoTentativasGravacaoChaveFotoCategoria; tentativa++)
            {
                bool gravou = await _categoriaRepository.AtualizarChaveFotoSeIgualAsync(idCategoria, chaveEsperada, chaveNova);
                if (gravou)
                {
                    return chaveEsperada;
                }

                Categoria? atual = await _categoriaRepository.FindByIdAsync(idCategoria);
                if (atual == null)
                {
                    throw new NotFoundException(ConstantsMessage.ErroCategoriaNaoEncontrada);
                }

                chaveEsperada = atual.ChaveFoto;
            }

            throw new BusinessException(ConstantsMessage.ErroSalvarCategoria);
        }

        /// <summary>
        /// Depois de uma falha na gravacao, confere a linha (inclusive desativada) antes de desfazer. So remove o objeto novo se a
        /// releitura deu certo e a chave gravada NAO e a nova (categoria inexistente ou chave antiga). Se a chave ja e a nova, ou se a
        /// releitura falhar, mantem o objeto (sem link quebrado), registra com o id e quem chama relanca a excecao original.
        /// </summary>
        private async Task DesfazerEnvioSeNaoGravadoAsync(int idCategoria, string chave)
        {
            Categoria? linha;
            try
            {
                linha = await _categoriaRepository.FindByIdWithDisabledsAsync(idCategoria);
            }
            catch (Exception ex)
            {
                _logService.Write(
                    new Exception(ex.GetType().Name),
                    string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroConferirFotoCategoriaAposFalha, idCategoria),
                    GetType().ToString());
                return;
            }

            if (linha != null && linha.ChaveFoto == chave)
            {
                _logService.Write(
                    new Exception(nameof(ConstantsMessage.ErroFotoCategoriaGravadaAposFalha)),
                    string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroFotoCategoriaGravadaAposFalha, idCategoria),
                    GetType().ToString());
                return;
            }

            await DesfazerEnvioAsync(idCategoria, chave);
        }

        /// <summary>
        /// Desfaz o envio: remove o objeto novo com CancellationToken.None. Se a remocao tambem falhar, registra o erro com o id da
        /// categoria (sem chave e sem URL); quem chama relanca a excecao ORIGINAL, nunca a desta remocao.
        /// </summary>
        private async Task DesfazerEnvioAsync(int idCategoria, string chave)
        {
            try
            {
                await _armazenamentoGateway.RemoverAsync(chave, CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logService.Write(
                    new Exception(ex.GetType().Name),
                    string.Format(CultureInfo.InvariantCulture, ConstantsMessage.ErroDesfazerEnvioFotoCategoria, idCategoria),
                    GetType().ToString());
            }
        }

        /// <summary>
        /// Apaga o objeto que estava na chave substituida. Falha so registra (a foto nova ja esta gravada); o objeto fica orfao.
        /// Sem chave substituida, nada a fazer.
        /// </summary>
        private async Task RemoverArquivoSubstituidoAsync(string? chaveSubstituida)
        {
            if (string.IsNullOrWhiteSpace(chaveSubstituida))
            {
                return;
            }

            try
            {
                await _armazenamentoGateway.RemoverAsync(chaveSubstituida, CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroRemoverArquivoAntigoFotoCategoria, GetType().ToString());
            }
        }

        /// <summary>Id do funcionario da sessao; sem empresa ou sem funcionario no contexto, sessao invalida (ramo defensivo).</summary>
        private int ObterFuncionarioDoContexto()
        {
            if (_contextoEmpresa.IdEmpresa <= 0 || _contextoEmpresa.IdFuncionario <= 0)
            {
                throw new UnauthorizedException(ConstantsMessage.ErroSessaoInvalida);
            }

            return _contextoEmpresa.IdFuncionario;
        }
    }
}
