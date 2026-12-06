using AutoMapper;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Communication.ViewObjects.Utils;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.Extensions.Logging.Abstractions;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Frota
{
    /// <summary>
    /// Testes do campo idLocadora de ReturnVeiculoVO na listagem e no detalhe (VeiculoService). So a equipe da plataforma
    /// com a visao ligada recebe o campo preenchido com a locadora do veiculo; fora da visao ele fica nulo e nao sai no JSON.
    /// Usa o repositorio em memoria (que nao filtra por locadora: o corte por locadora fica na prova SQL), o mapper real e o contexto real.
    /// </summary>
    public class VeiculoServiceVisaoTests
    {
        private const int IdOperadora = 4242;
        private const int IdLocadoraA = 5;
        private const int IdLocadoraB = 7;
        private const string PlacaDaLocadoraA = "AAA1A11";
        private const string PlacaDaLocadoraB = "BBB2B22";

        [Fact]
        public async Task Listagem_EquipeComVisao_PreencheIdLocadoraDeCadaVeiculo()
        {
            FakeVeiculoRepository repositorio = CriarRepositorioComDuasLocadoras();
            VeiculoService servico = CriarServico(repositorio, CriarEquipe(null));

            PaginaVO<ReturnVeiculoVO> pagina = await servico.GetAllAsync(new FiltroVeiculoVO { Pagina = 1, TamanhoPagina = 20 });

            Assert.Equal(IdLocadoraA, pagina.Itens.Single(x => x.Placa == PlacaDaLocadoraA).IdLocadora);
            Assert.Equal(IdLocadoraB, pagina.Itens.Single(x => x.Placa == PlacaDaLocadoraB).IdLocadora);
        }

        [Fact]
        public async Task Listagem_LocadoraSemVisao_IdLocadoraFicaNulo()
        {
            FakeVeiculoRepository repositorio = CriarRepositorioComDuasLocadoras();
            VeiculoService servico = CriarServico(repositorio, ContextoEmpresaDeTeste.Criar(IdLocadoraA));

            PaginaVO<ReturnVeiculoVO> pagina = await servico.GetAllAsync(new FiltroVeiculoVO { Pagina = 1, TamanhoPagina = 20 });

            Assert.All(pagina.Itens, item => Assert.Null(item.IdLocadora));
        }

        [Fact]
        public async Task GetById_EquipeComVisao_PreencheIdLocadora()
        {
            FakeVeiculoRepository repositorio = CriarRepositorioComDuasLocadoras();
            int idDaLocadoraB = repositorio.Veiculos.Single(x => x.Placa == PlacaDaLocadoraB).IdVeiculo;
            VeiculoService servico = CriarServico(repositorio, CriarEquipe(null));

            ReturnVeiculoVO veiculo = await servico.GetByIdAsync(idDaLocadoraB);

            Assert.Equal(IdLocadoraB, veiculo.IdLocadora);
        }

        [Fact]
        public async Task GetById_LocadoraSemVisao_IdLocadoraFicaNulo()
        {
            FakeVeiculoRepository repositorio = CriarRepositorioComDuasLocadoras();
            int idDaLocadoraA = repositorio.Veiculos.Single(x => x.Placa == PlacaDaLocadoraA).IdVeiculo;
            VeiculoService servico = CriarServico(repositorio, ContextoEmpresaDeTeste.Criar(IdLocadoraA));

            ReturnVeiculoVO veiculo = await servico.GetByIdAsync(idDaLocadoraA);

            Assert.Null(veiculo.IdLocadora);
        }

        [Fact]
        public void Json_SemIdLocadora_NaoSaiOCampo()
        {
            ReturnVeiculoVO veiculo = new ReturnVeiculoVO { IdVeiculo = 1, Placa = PlacaDaLocadoraA, IdLocadora = null };

            string json = JsonSerializer.Serialize(veiculo, OpcoesCamelCase());

            Assert.DoesNotContain("\"idLocadora\"", json);
        }

        [Fact]
        public void Json_ComIdLocadora_SaiOCampo()
        {
            ReturnVeiculoVO veiculo = new ReturnVeiculoVO { IdVeiculo = 1, Placa = PlacaDaLocadoraA, IdLocadora = IdLocadoraA };

            string json = JsonSerializer.Serialize(veiculo, OpcoesCamelCase());

            Assert.Contains("\"idLocadora\":" + IdLocadoraA.ToString(System.Globalization.CultureInfo.InvariantCulture), json);
        }

        private static JsonSerializerOptions OpcoesCamelCase()
        {
            return new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };
        }

        /// <summary>Contexto da equipe AutoVia (operadora) com a visao ligada para a locadora informada (null = todas).</summary>
        private static IContextoEmpresa CriarEquipe(int? idLocadora)
        {
            ContextoEmpresa contexto = new ContextoEmpresa(new FakeLogService());
            contexto.Definir(IdOperadora, ContextoEmpresaDeTeste.IdFuncionarioPadrao, CargoFuncionario.ADMINISTRADOR, true, TipoFuncionario.AUTOVIA);
            contexto.DefinirVisaoPlataforma(idLocadora);

            return contexto;
        }

        /// <summary>Repositorio com um veiculo de cada locadora (ids 5 e 7), com a categoria e a locadora que o detalhe carrega.</summary>
        private static FakeVeiculoRepository CriarRepositorioComDuasLocadoras()
        {
            FakeVeiculoRepository repositorio = new FakeVeiculoRepository();
            Categoria suv = new Categoria { IdCategoria = 1, Nome = "SUV", ValorDiariaBase = 200m };
            Empresa locadoraA = new Empresa { IdEmpresa = IdLocadoraA, NomeFantasia = "Locadora A", Ativo = true, Operadora = false };
            Empresa locadoraB = new Empresa { IdEmpresa = IdLocadoraB, NomeFantasia = "Locadora B", Ativo = true, Operadora = false };
            repositorio.RegistrarCategoria(suv);
            repositorio.RegistrarEmpresa(locadoraA);
            repositorio.RegistrarEmpresa(locadoraB);
            repositorio.Adicionar(CriarVeiculo(suv, PlacaDaLocadoraA, IdLocadoraA));
            repositorio.Adicionar(CriarVeiculo(suv, PlacaDaLocadoraB, IdLocadoraB));

            return repositorio;
        }

        private static Veiculo CriarVeiculo(Categoria categoria, string placa, int idEmpresa)
        {
            Veiculo veiculo = new Veiculo
            {
                IdCategoria = categoria.IdCategoria,
                IdEmpresa = idEmpresa,
                Placa = placa,
                Chassi = "9BWZZZ377VT004251",
                Renavam = "12345678901",
                Marca = "Fiat",
                Modelo = "Toro",
                AnoFabricacao = 2022,
                AnoModelo = 2023,
                KmAtual = 1000,
                ValorDiaria = 150m,
                Status = StatusVeiculo.DISPONIVEL
            };

            return veiculo;
        }

        private static VeiculoService CriarServico(FakeVeiculoRepository repositorio, IContextoEmpresa contexto)
        {
            MapperConfiguration configuracao = new MapperConfiguration(cfg => cfg.AddProfile<VeiculoProfile>(), NullLoggerFactory.Instance);
            IMapper mapper = configuracao.CreateMapper();

            return new VeiculoService(repositorio, new FakeCategoriaRepository(), mapper, new FakeLogService(), contexto, new FotoCapaVeiculoService(new FakeArmazenamentoGateway(), new FakeLogService()));
        }
    }
}
