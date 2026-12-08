using AutoMapper;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Vendas;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Vendas
{
    /// <summary>
    /// Testes do detalhe publico do seminovo (GET /api/veiculos/a-venda/{id}, P6-FE-02) no VeiculoService: mesmo recorte do
    /// catalogo (so DISPONIVEL, com valor de venda e ativo) e VO publico do detalhe (campos do catalogo mais fotos e
    /// erroFotos). O detalhe le pelo FindAVendaComGaleriaByIdAsync, que traz a capa e a galeria: sem foto a galeria fica
    /// vazia; com falha do armazenamento vem erroFotoCapa e erroFotos (textos diferentes) sem derrubar a resposta; falha
    /// do repositorio registra o log e relanca.
    /// </summary>
    public class VeiculoAVendaServiceTests
    {
        [Fact]
        public async Task VeiculoAVenda_DevolveOVOPublicoComOsDadosDoCartao()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.Semear(89900m, StatusVeiculo.DISPONIVEL, false);

            ReturnVeiculoCatalogoVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            Assert.Equal(veiculo.IdVeiculo, retorno.IdVeiculo);
            Assert.Equal("Jeep", retorno.Marca);
            Assert.Equal("Renegade", retorno.Modelo);
            Assert.Equal(2023, retorno.AnoModelo);
            Assert.Equal(30000, retorno.KmAtual);
            Assert.Equal(89900m, retorno.ValorVenda);
            Assert.Equal("SUV", retorno.CategoriaNome);
            Assert.Null(retorno.FotoCapa);
            Assert.Null(retorno.ErroFotoCapa);
        }

        [Theory]
        [InlineData(StatusVeiculo.MANUTENCAO)]
        [InlineData(StatusVeiculo.LOCADO)]
        [InlineData(StatusVeiculo.VENDIDO)]
        public async Task ForaDoCatalogo_Devolve404(StatusVeiculo status)
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.Semear(89900m, status, false);

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo));

            Assert.Equal(ConstantsMessage.ErroPropostaVeiculoNaoDisponivel, erro.Message);
        }

        [Fact]
        public async Task SemValorDeVenda_Devolve404()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.Semear(null, StatusVeiculo.DISPONIVEL, false);

            await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo));
        }

        [Fact]
        public async Task ArmazenamentoFalha_CapaNulaComErroFotoCapa()
        {
            Cenario cenario = new Cenario();
            cenario.Gateway.FalharAssinatura = true;
            Veiculo veiculo = cenario.Semear(89900m, StatusVeiculo.DISPONIVEL, true);

            ReturnVeiculoCatalogoVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            Assert.Null(retorno.FotoCapa);
            Assert.Equal(ConstantsMessage.ErroFotoCapaIndisponivel, retorno.ErroFotoCapa);
        }

        [Fact]
        public async Task GT1_GaleriaNaOrdemDoCadastroSemAsDesativadasECapaIgualAPrimeira()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.SemearComFotos(
                new VeiculoFoto { IdVeiculoFoto = 30, Ordem = 2, ChaveObjeto = ChaveDaFoto(30), IdFuncionarioEnvio = 1 },
                new VeiculoFoto { IdVeiculoFoto = 10, Ordem = 1, ChaveObjeto = ChaveDaFoto(10), IdFuncionarioEnvio = 1 },
                new VeiculoFoto { IdVeiculoFoto = 20, Ordem = 1, ChaveObjeto = ChaveDaFoto(20), IdFuncionarioEnvio = 1 },
                new VeiculoFoto { IdVeiculoFoto = 5, Ordem = 0, ChaveObjeto = ChaveDaFoto(5), IdFuncionarioEnvio = 1, DisabledAt = DateTime.Now });

            ReturnVeiculoAVendaVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            List<string> urls = retorno.Fotos.Select(foto => foto.Url).ToList();
            Assert.Equal(new List<string> { UrlDaChave(ChaveDaFoto(10)), UrlDaChave(ChaveDaFoto(20)), UrlDaChave(ChaveDaFoto(30)) }, urls);
            Assert.DoesNotContain(UrlDaChave(ChaveDaFoto(5)), urls);
            Assert.Equal(urls[0], retorno.FotoCapa?.Url);
            Assert.Null(retorno.ErroFotos);
        }

        [Fact]
        public async Task GT2_SemFotoGaleriaVaziaSemErroENenhumaAssinatura()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.Semear(89900m, StatusVeiculo.DISPONIVEL, false);

            ReturnVeiculoAVendaVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            Assert.Empty(retorno.Fotos);
            Assert.Null(retorno.ErroFotos);
            Assert.Null(retorno.ErroFotoCapa);
            Assert.Equal(0, cenario.Gateway.AssinaturaLoteCount);
        }

        [Fact]
        public async Task GT3_FalhaDaAssinaturaRespondeNormalComOsDoisErrosELoga()
        {
            Cenario cenario = new Cenario();
            cenario.Gateway.FalharAssinatura = true;
            Veiculo veiculo = cenario.SemearComFotos(
                new VeiculoFoto { IdVeiculoFoto = 1, Ordem = 1, ChaveObjeto = ChaveDaFoto(1), IdFuncionarioEnvio = 1 });

            ReturnVeiculoAVendaVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            Assert.Null(retorno.FotoCapa);
            Assert.Equal(ConstantsMessage.ErroFotoCapaIndisponivel, retorno.ErroFotoCapa);
            Assert.Empty(retorno.Fotos);
            Assert.Equal(ConstantsMessage.ErroCarregarGaleriaVeiculo, retorno.ErroFotos);
            Assert.Contains(cenario.LogGaleria.Erros, entrada => entrada.Contains(ConstantsMessage.ErroCarregarGaleriaVeiculo, StringComparison.Ordinal));
        }

        [Fact]
        public async Task GT4_ChaveOmitidaPeloGatewayDeixaAsOutrasFotosEMarcaOErro()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.SemearComFotos(
                new VeiculoFoto { IdVeiculoFoto = 1, Ordem = 1, ChaveObjeto = ChaveDaFoto(1), IdFuncionarioEnvio = 1 },
                new VeiculoFoto { IdVeiculoFoto = 2, Ordem = 2, ChaveObjeto = ChaveDaFoto(2), IdFuncionarioEnvio = 1 },
                new VeiculoFoto { IdVeiculoFoto = 3, Ordem = 3, ChaveObjeto = ChaveDaFoto(3), IdFuncionarioEnvio = 1 });
            cenario.Gateway.ChavesOmitidasNaAssinatura.Add(ChaveDaFoto(2));

            ReturnVeiculoAVendaVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            List<string> urls = retorno.Fotos.Select(foto => foto.Url).ToList();
            Assert.Equal(new List<string> { UrlDaChave(ChaveDaFoto(1)), UrlDaChave(ChaveDaFoto(3)) }, urls);
            Assert.Equal(ConstantsMessage.ErroCarregarGaleriaVeiculo, retorno.ErroFotos);
            Assert.Null(retorno.ErroFotoCapa);
        }

        [Fact]
        public async Task GT5_DezesseisFotosAtivasDevolvemQuinze()
        {
            Cenario cenario = new Cenario();
            List<VeiculoFoto> fotos = new List<VeiculoFoto>();
            for (int indice = 1; indice <= 16; indice++)
            {
                fotos.Add(new VeiculoFoto { IdVeiculoFoto = indice, Ordem = indice, ChaveObjeto = ChaveDaFoto(indice), IdFuncionarioEnvio = 1 });
            }

            Veiculo veiculo = cenario.SemearComFotos(fotos.ToArray());

            ReturnVeiculoAVendaVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            List<string> urls = retorno.Fotos.Select(foto => foto.Url).ToList();
            Assert.Equal(15, urls.Count);
            Assert.Equal(UrlDaChave(ChaveDaFoto(15)), urls[14]);
            Assert.DoesNotContain(UrlDaChave(ChaveDaFoto(16)), urls);
            Assert.DoesNotContain(ChaveDaFoto(16), cenario.Gateway.ChavesAssinadas);
            Assert.Equal(16, cenario.Gateway.ChavesAssinadas.Count);
            Assert.Null(retorno.ErroFotos);
        }

        [Fact]
        public async Task GT6_FotoComMiniaturaTrazUrlMiniatura()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.SemearComFotos(
                new VeiculoFoto { IdVeiculoFoto = 1, Ordem = 1, ChaveObjeto = ChaveDaFoto(1), ChaveMiniatura = ChaveDaMiniatura(1), IdFuncionarioEnvio = 1 });

            ReturnVeiculoAVendaVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            Assert.Single(retorno.Fotos);
            Assert.Equal(UrlDaChave(ChaveDaMiniatura(1)), retorno.Fotos[0].UrlMiniatura);
            Assert.Null(retorno.ErroFotos);
        }

        [Fact]
        public async Task GT7_VeiculoForaDoCatalogoContinuaDando404SemAssinar()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.Semear(89900m, StatusVeiculo.MANUTENCAO, true);

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo));

            Assert.Equal(ConstantsMessage.ErroPropostaVeiculoNaoDisponivel, erro.Message);
            Assert.Equal(0, cenario.Gateway.AssinaturaLoteCount);
        }

        [Fact]
        public async Task GT8_DetalheUsaSoOMetodoDaGaleriaNoRepositorio()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.SemearComFotos(
                new VeiculoFoto { IdVeiculoFoto = 1, Ordem = 1, ChaveObjeto = ChaveDaFoto(1), IdFuncionarioEnvio = 1 });

            await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            Assert.Equal(1, cenario.Veiculos.ChamadasFindAVendaComGaleria);
            Assert.Equal(0, cenario.Veiculos.ChamadasFindAVenda);
        }

        [Fact]
        public async Task GT9_DetalheDevolveOsCamposHerdadosDoCatalogoComOsValoresReais()
        {
            Cenario cenario = new Cenario();
            cenario.EmpresaDoVeiculo = new Empresa { NomeFantasia = "Locadora Trilha", Cidade = "Curitiba", Uf = "PR", Ativo = true };
            Veiculo veiculo = cenario.Semear(89900m, StatusVeiculo.DISPONIVEL, false);

            ReturnVeiculoAVendaVO retorno = await cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo);

            Assert.Equal("SUV", retorno.CategoriaNome);
            Assert.Equal(StaticMethods.FormateToMonetary(89900m), retorno.ValorVendaStr);
            Assert.Equal("Locadora Trilha", retorno.LocadoraNomeFantasia);
            Assert.Equal("Curitiba", retorno.LocadoraCidade);
            Assert.Equal("PR", retorno.LocadoraUf);
            Assert.Equal("Jeep", retorno.Marca);
            Assert.Equal("Renegade", retorno.Modelo);
            Assert.Equal(30000, retorno.KmAtual);
        }

        [Fact]
        public async Task GT10_FalhaDoRepositorioRegistraOErroDaBuscaERelanca()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.Semear(89900m, StatusVeiculo.DISPONIVEL, false);
            InvalidOperationException falha = new InvalidOperationException("Falha simulada do repositorio.");
            cenario.Veiculos.ExcecaoAoListarCatalogo = falha;

            InvalidOperationException relancada = await Assert.ThrowsAsync<InvalidOperationException>(() => cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo));

            Assert.Same(falha, relancada);
            Assert.Contains(cenario.LogServico.Entries, entrada => entrada.StartsWith(ConstantsMessage.ErroPropostaBuscarVeiculo, StringComparison.Ordinal));
        }

        [Fact]
        public async Task GT11_Veiculo404RegistraUmaVezAExcecaoERelanca()
        {
            Cenario cenario = new Cenario();
            Veiculo veiculo = cenario.Semear(89900m, StatusVeiculo.MANUTENCAO, false);

            NotFoundException erro = await Assert.ThrowsAsync<NotFoundException>(() => cenario.Servico.GetAVendaByIdAsync(veiculo.IdVeiculo));

            Assert.Equal(ConstantsMessage.ErroPropostaVeiculoNaoDisponivel, erro.Message);
            int registros = cenario.LogServico.Entries.Count(entrada => entrada.StartsWith(ConstantsMessage.ErroPropostaBuscarVeiculo, StringComparison.Ordinal));
            Assert.Equal(1, registros);
            Assert.Contains(cenario.LogServico.Erros, entrada => entrada.Contains(nameof(NotFoundException), StringComparison.Ordinal) && entrada.Contains(ConstantsMessage.ErroPropostaVeiculoNaoDisponivel, StringComparison.Ordinal));
            Assert.Equal(0, cenario.Gateway.AssinaturaLoteCount);
        }

        private static string ChaveDaFoto(int idVeiculoFoto)
        {
            return $"veiculos/1/fotos/{idVeiculoFoto}.jpg";
        }

        private static string ChaveDaMiniatura(int idVeiculoFoto)
        {
            return $"veiculos/1/fotos/{idVeiculoFoto}-min.jpg";
        }

        /// <summary>URL que o FakeArmazenamentoGateway devolve para a chave (mesmo formato do fake).</summary>
        private static string UrlDaChave(string chave)
        {
            return "https://storage.example/foto/" + Uri.EscapeDataString(chave);
        }

        private sealed class Cenario
        {
            public Cenario()
            {
                Veiculos = new FakeVeiculoRepository();
                Categorias = new FakeCategoriaRepository();
                Categoria = new Categoria { Nome = "SUV", ValorDiariaBase = 200m };
                Categorias.Adicionar(Categoria);
                Gateway = new FakeArmazenamentoGateway();

                IMapper mapper = new MapperConfiguration(cfg => cfg.AddProfile<VeiculoCatalogoProfile>(), NullLoggerFactory.Instance).CreateMapper();
                LogGaleria = new FakeLogService();
                LogServico = new FakeLogService();
                Servico = new VeiculoService(Veiculos, Categorias, mapper, LogServico, ContextoEmpresaDeTeste.Criar(), new FotoCapaVeiculoService(Gateway, LogGaleria));
            }

            public FakeVeiculoRepository Veiculos { get; }

            public FakeCategoriaRepository Categorias { get; }

            public Categoria Categoria { get; }

            public FakeArmazenamentoGateway Gateway { get; }

            /// <summary>Log do FotoCapaVeiculoService (capa e galeria), para conferir o registro de falha.</summary>
            public FakeLogService LogGaleria { get; }

            /// <summary>Log do VeiculoService (o registro da falha do repositorio, em GetAVendaByIdAsync).</summary>
            public FakeLogService LogServico { get; }

            /// <summary>Locadora gravada nos veiculos semeados a partir daqui (padrao: locadora ativa sem nome, como a navegacao vazia).</summary>
            public Empresa EmpresaDoVeiculo { get; set; } = new Empresa();

            public VeiculoService Servico { get; }

            /// <summary>
            /// Semeia um veiculo a venda (DISPONIVEL, com valor) com as fotos informadas. O IdVeiculo de cada foto e ajustado
            /// depois do Adicionar, porque o fake atribui o id do veiculo.
            /// </summary>
            public Veiculo SemearComFotos(params VeiculoFoto[] fotos)
            {
                Veiculo veiculo = new Veiculo
                {
                    IdCategoria = Categoria.IdCategoria,
                    Categoria = Categoria,
                    Placa = "ABC1D23",
                    Chassi = "9BWZZZ377VT004251",
                    Renavam = "12345678901",
                    Marca = "Jeep",
                    Modelo = "Renegade",
                    AnoFabricacao = 2022,
                    AnoModelo = 2023,
                    KmAtual = 30000,
                    ValorDiaria = 150m,
                    ValorVenda = 89900m,
                    Status = StatusVeiculo.DISPONIVEL,
                    Fotos = new List<VeiculoFoto>(fotos),
                    Empresa = EmpresaDoVeiculo
                };

                Veiculos.Adicionar(veiculo);

                foreach (VeiculoFoto foto in fotos)
                {
                    foto.IdVeiculo = veiculo.IdVeiculo;
                }

                return veiculo;
            }

            public Veiculo Semear(decimal? valorVenda, StatusVeiculo status, bool comFoto)
            {
                Veiculo veiculo = new Veiculo
                {
                    IdCategoria = Categoria.IdCategoria,
                    Categoria = Categoria,
                    Placa = "ABC1D23",
                    Chassi = "9BWZZZ377VT004251",
                    Renavam = "12345678901",
                    Marca = "Jeep",
                    Modelo = "Renegade",
                    AnoFabricacao = 2022,
                    AnoModelo = 2023,
                    KmAtual = 30000,
                    ValorDiaria = 150m,
                    ValorVenda = valorVenda,
                    Status = status,
                    Empresa = EmpresaDoVeiculo
                };

                if (comFoto)
                {
                    veiculo.Fotos = new List<VeiculoFoto>
                    {
                        new VeiculoFoto { IdVeiculoFoto = 50, Ordem = 1, ChaveObjeto = "veiculos/1/fotos/50.jpg", IdFuncionarioEnvio = 1 }
                    };
                }

                Veiculos.Adicionar(veiculo);

                return veiculo;
            }
        }
    }
}
