using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Locacoes;
using AutoVia.Core.Options;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Locacoes
{
    /// <summary>
    /// Consulta da plataforma na locacao (B2): a leitura da retirada na visao da equipe nao consulta o gateway da caucao, e o
    /// JSON da locadora (IdLocadora, NomeLocadora) sai so quando preenchido, ou seja, fora da visao nao aparece.
    /// </summary>
    public class ConsultaPlataformaLocacaoB2Tests
    {
        private const int IdEmpresaAutovia = 1;
        private const decimal ValorDaCaucaoDeTeste = 50m;
        private const int IdLocadoraDeTeste = 7;
        private const string NomeLocadoraDeTeste = "Locadora Teste";

        [Fact]
        public async Task PreencherRetirada_NaVisaoDaPlataforma_NaoConsultaOGatewayENaoLiberaACaucao()
        {
            FakeCaucaoGateway gateway = new FakeCaucaoGateway();
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdEmpresaAutovia, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            contexto.DefinirVisaoPlataforma(null);
            CaucaoRetiradaService servico = CriarServico(gateway, contexto);
            ReturnRetiradaVO retorno = new ReturnRetiradaVO { IdReserva = 1 };

            await servico.PreencherRetiradaAsync(retorno);

            Assert.Equal(0, gateway.ChamadasConfiguracao);
            Assert.Equal(0, gateway.TotalDeChamadas);
            Assert.True(retorno.CaucaoExigida);
            Assert.Equal(ValorDaCaucaoDeTeste, retorno.ValorCaucao);
            Assert.False(retorno.CaucaoDisponivel);
            Assert.False(retorno.CaucaoModoSimulacao);
        }

        [Fact]
        public async Task PreencherRetirada_ForaDaVisao_ConsultaOGatewayComoAntes()
        {
            FakeCaucaoGateway gateway = new FakeCaucaoGateway();
            IContextoEmpresa contexto = ContextoEmpresaDeTeste.Criar(IdEmpresaAutovia, CargoFuncionario.ATENDENTE, false, TipoFuncionario.LOCADORA);
            CaucaoRetiradaService servico = CriarServico(gateway, contexto);
            ReturnRetiradaVO retorno = new ReturnRetiradaVO { IdReserva = 1 };

            await servico.PreencherRetiradaAsync(retorno);

            Assert.Equal(1, gateway.ChamadasConfiguracao);
        }

        [Fact]
        public void ReturnRetiradaVO_ForaDaVisao_NaoSerializaOsCamposDeLocadora()
        {
            ReturnRetiradaVO retorno = new ReturnRetiradaVO { IdReserva = 1 };

            string json = JsonSerializer.Serialize(retorno);

            Assert.DoesNotContain("IdLocadora", json);
            Assert.DoesNotContain("NomeLocadora", json);
        }

        [Fact]
        public void ReturnRetiradaVO_NaVisao_SerializaOsCamposDeLocadora()
        {
            ReturnRetiradaVO retorno = new ReturnRetiradaVO { IdReserva = 1, IdLocadora = IdLocadoraDeTeste, NomeLocadora = NomeLocadoraDeTeste };

            string json = JsonSerializer.Serialize(retorno);

            Assert.Contains("\"IdLocadora\":" + IdLocadoraDeTeste, json);
            Assert.Contains("\"NomeLocadora\":\"" + NomeLocadoraDeTeste + "\"", json);
        }

        [Fact]
        public void ReturnLocacaoVO_ForaDaVisao_NaoSerializaOsCamposDeLocadora()
        {
            ReturnLocacaoVO locacao = new ReturnLocacaoVO { IdLocacao = 1 };

            string json = JsonSerializer.Serialize(locacao);

            Assert.DoesNotContain("IdLocadora", json);
            Assert.DoesNotContain("NomeLocadora", json);
        }

        [Fact]
        public void ReturnDevolucaoPendenteVO_ForaDaVisao_NaoSerializaOsCamposDeLocadora()
        {
            ReturnDevolucaoPendenteVO item = new ReturnDevolucaoPendenteVO { IdLocacao = 1 };

            string json = JsonSerializer.Serialize(item);

            Assert.DoesNotContain("IdLocadora", json);
            Assert.DoesNotContain("NomeLocadora", json);
        }

        private static CaucaoRetiradaService CriarServico(FakeCaucaoGateway gateway, IContextoEmpresa contexto)
        {
            return new CaucaoRetiradaService(gateway, new FakeLocacaoRepository(), new CaucaoRetiradaOptions(ValorDaCaucaoDeTeste), new FakeLogService(), contexto);
        }
    }
}
