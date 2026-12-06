using AutoMapper;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Clientes;
using AutoVia.Core.Profiles;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using FluentValidation;
using Microsoft.Extensions.Logging.Abstractions;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.ClienteLocadora
{
    /// <summary>
    /// Verificacao de cadastro na visao da plataforma (B2): o detalhe e os documentos exigem a locadora (400 com
    /// ErroClienteExigeLocadora) quando a equipe nao informa idLocadora; a fila e o detalhe fora da visao nao trazem o campo
    /// novo no JSON. A leitura com idLocadora (SQL e corte pelo vinculo) fica na prova SQL: o fake de vinculos filtra pela
    /// locadora do contexto e nao representa a visao.
    /// </summary>
    public class ClienteVerificacaoVisaoB2Tests
    {
        private const int IdEmpresaDoContexto = 1;
        private const int IdOperadoraDoContexto = 4242;
        private const int IdCliente = 3;
        private const string NomeDoCampoIdLocadora = "IdLocadora";

        [Fact]
        public async Task Detalhe_NaVisaoSemIdLocadora_Devolve400ComMensagemDeLocadoraObrigatoria()
        {
            IContextoEmpresa contexto = ContextoDaVisao();
            ClienteVerificacaoService servico = CriarServico(contexto);

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.ObterVerificacaoAsync(IdCliente));

            Assert.Equal(ConstantsMessage.ErroClienteExigeLocadora, excecao.Errors.Single().ErrorMessage);
            Assert.Equal(ConstantsValues.NomeParametroIdLocadora, excecao.Errors.Single().PropertyName);
        }

        [Fact]
        public async Task Documentos_NaVisaoSemIdLocadora_Devolve400ComMensagemDeLocadoraObrigatoria()
        {
            IContextoEmpresa contexto = ContextoDaVisao();
            ClienteVerificacaoService servico = CriarServico(contexto);

            ValidationException excecao = await Assert.ThrowsAsync<ValidationException>(() => servico.ListarDocumentosAsync(IdCliente));

            Assert.Equal(ConstantsMessage.ErroClienteExigeLocadora, excecao.Errors.Single().ErrorMessage);
            Assert.Equal(ConstantsValues.NomeParametroIdLocadora, excecao.Errors.Single().PropertyName);
        }

        [Fact]
        public void ItemDaFila_ForaDaVisao_NaoSerializaIdLocadoraNemNomeLocadora()
        {
            ReturnClienteFilaVO item = new ReturnClienteFilaVO { IdCliente = IdCliente };

            string json = JsonSerializer.Serialize(item);

            Assert.DoesNotContain(NomeDoCampoIdLocadora, json);
            Assert.DoesNotContain("NomeLocadora", json);
        }

        [Fact]
        public void ItemDaFila_NaVisao_SerializaIdLocadoraEscolhida()
        {
            ReturnClienteFilaVO item = new ReturnClienteFilaVO { IdCliente = IdCliente, IdLocadora = IdEmpresaDoContexto, NomeLocadora = "Locadora" };

            string json = JsonSerializer.Serialize(item);

            Assert.Contains("\"IdLocadora\":" + IdEmpresaDoContexto, json);
        }

        /// <summary>Contexto da equipe com a visao ligada e sem locadora pedida (o caso que exige o idLocadora).</summary>
        private static IContextoEmpresa ContextoDaVisao()
        {
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdOperadoraDoContexto, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            contexto.DefinirVisaoPlataforma(null);

            return contexto;
        }

        private static ClienteVerificacaoService CriarServico(IContextoEmpresa contexto)
        {
            MapperConfiguration configuracao = new MapperConfiguration(opcoes => opcoes.AddProfile<ClienteVerificacaoProfile>(), NullLoggerFactory.Instance);
            IMapper mapper = configuracao.CreateMapper();
            FakeClienteLocadoraRepository repositorio = new FakeClienteLocadoraRepository(contexto, new ArmazenamentoClienteLocadora());

            return new ClienteVerificacaoService(repositorio, null!, contexto, mapper, new FakeLogService());
        }
    }
}
