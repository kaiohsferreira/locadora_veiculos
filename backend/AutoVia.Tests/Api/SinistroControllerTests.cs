using AutoMapper;
using AutoVia.Api.Controllers;
using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Profiles;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Services;
using AutoVia.Tests.Fakes;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Threading.Tasks;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Testes do SinistroController chamado direto (sem servidor HTTP): política de funcionário na classe, POST devolve 201
    /// com Location para o GET, PATCH de status devolve 200, a linha do tempo devolve a lista e o 409 da vigência é
    /// propagado para o ErrorHandlingMiddleware.
    /// </summary>
    public class SinistroControllerTests
    {
        private static readonly DateTime AgoraFixa = new DateTime(2026, 11, 29, 10, 0, 0);
        private static readonly DateOnly Hoje = DateOnly.FromDateTime(AgoraFixa);

        [Fact]
        public void Classe_ExigeAPoliticaDeFuncionario()
        {
            AuthorizeAttribute? autorizacao = typeof(SinistroController).GetCustomAttribute<AuthorizeAttribute>();

            Assert.NotNull(autorizacao);
            Assert.Equal(ConstantsValues.PoliticaFuncionario, autorizacao!.Policy);
        }

        [Fact]
        public async Task Insert_Valido_DevolveCreatedAtApontandoParaGetById()
        {
            Cenario cenario = new Cenario();

            IActionResult resultado = await cenario.Controller.Insert(new SinistroVO { IdVeiculo = cenario.IdVeiculo, DataOcorrencia = Hoje, Tipo = TipoSinistro.FURTO });

            CreatedAtActionResult criado = Assert.IsType<CreatedAtActionResult>(resultado);
            Assert.Equal(nameof(SinistroController.GetById), criado.ActionName);
            ReturnSinistroVO corpo = Assert.IsType<ReturnSinistroVO>(criado.Value);
            Assert.Equal(corpo.IdSinistro, criado.RouteValues!["id"]);
        }

        [Fact]
        public async Task Insert_ComApoliceForaDaVigencia_PropagaBusinessException()
        {
            Cenario cenario = new Cenario();
            Seguro seguro = new Seguro { IdSeguro = 5, IdVeiculo = cenario.IdVeiculo, Seguradora = "Porto", NumeroApolice = "AP-5", DataInicio = Hoje.AddDays(-400), DataFim = Hoje.AddDays(-35), ValorPremio = 900m };
            cenario.Seguros.Adicionar(seguro);

            await Assert.ThrowsAsync<BusinessException>(() => cenario.Controller.Insert(new SinistroVO { IdVeiculo = cenario.IdVeiculo, IdSeguro = 5, DataOcorrencia = Hoje, Tipo = TipoSinistro.COLISAO }));
        }

        [Fact]
        public async Task AlterarStatusEHistorico_DevolvemOk()
        {
            Cenario cenario = new Cenario();
            CreatedAtActionResult criado = Assert.IsType<CreatedAtActionResult>(await cenario.Controller.Insert(new SinistroVO { IdVeiculo = cenario.IdVeiculo, DataOcorrencia = Hoje, Tipo = TipoSinistro.COLISAO }));
            int id = ((ReturnSinistroVO)criado.Value!).IdSinistro;

            OkObjectResult alterado = Assert.IsType<OkObjectResult>(await cenario.Controller.AlterarStatus(id, new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE }));
            OkObjectResult historico = Assert.IsType<OkObjectResult>(await cenario.Controller.GetHistorico(id));

            Assert.Equal("EM_ANALISE", Assert.IsType<ReturnSinistroVO>(alterado.Value).Status);
            List<ReturnSinistroHistoricoVO> linha = Assert.IsType<List<ReturnSinistroHistoricoVO>>(historico.Value);
            Assert.Equal(new[] { "ABERTO", "EM_ANALISE" }, linha.Select(x => x.StatusNovo));
        }

        [Fact]
        public async Task GetById_Inexistente_PropagaNotFound()
        {
            Cenario cenario = new Cenario();

            await Assert.ThrowsAsync<NotFoundException>(() => cenario.Controller.GetById(404));
        }

        private sealed class Cenario
        {
            public Cenario()
            {
                FakeSinistroRepository sinistros = new FakeSinistroRepository();
                FakeVeiculoRepository veiculos = new FakeVeiculoRepository();
                Seguros = new FakeSeguroRepository();
                veiculos.Adicionar(new Veiculo { IdCategoria = 1, Placa = "ABC1D23", Chassi = "9BWZZZ377VT004251", Renavam = "12345678901", Marca = "Fiat", Modelo = "Toro", AnoFabricacao = 2022, AnoModelo = 2023, ValorDiaria = 150m });
                Veiculo veiculo = veiculos.Veiculos.Last();
                sinistros.AdicionarVeiculo(veiculo);
                IdVeiculo = veiculo.IdVeiculo;

                IMapper mapper = new MapperConfiguration(cfg => cfg.AddProfile<SinistroProfile>(), NullLoggerFactory.Instance).CreateMapper();
                SinistroService servico = new SinistroService(sinistros, veiculos, Seguros, new FakeSeguradoraGateway(), ContextoEmpresaDeTeste.Criar(), new FakeRelogio(AgoraFixa), mapper, new FakeLogService());
                Controller = new SinistroController(servico, new FakeLogService());
            }

            public FakeSeguroRepository Seguros { get; }

            public int IdVeiculo { get; }

            public SinistroController Controller { get; }
        }
    }
}
