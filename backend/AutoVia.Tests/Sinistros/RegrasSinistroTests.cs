using AutoVia.Communication.Enums;
using AutoVia.Communication.Validators.Seguros;
using AutoVia.Communication.ViewObjects.Seguros;
using AutoVia.Core.Regras;
using AutoVia.Helpers;
using AutoVia.Integrations.Helpers.Seguradora;
using FluentValidation.Results;
using System;
using System.Linq;
using Xunit;

namespace AutoVia.Tests.Sinistros
{
    /// <summary>
    /// Regras puras e validadores do sinistro (P9-BE-02 e P9-BE-03): vigência da apólice com as bordas, locação em curso na
    /// data, referência para a seguradora, caminhos do status e validação de entrada.
    /// </summary>
    public class RegrasSinistroTests
    {
        private static readonly DateOnly Inicio = new DateOnly(2026, 1, 1);
        private static readonly DateOnly Fim = new DateOnly(2026, 12, 31);

        [Theory]
        [InlineData(2026, 1, 1, true)]
        [InlineData(2026, 12, 31, true)]
        [InlineData(2026, 6, 15, true)]
        [InlineData(2025, 12, 31, false)]
        [InlineData(2027, 1, 1, false)]
        public void ApoliceCobreData_InicioEFimContam(int ano, int mes, int dia, bool esperado)
        {
            Assert.Equal(esperado, RegrasSinistro.ApoliceCobreData(Inicio, Fim, new DateOnly(ano, mes, dia)));
        }

        [Fact]
        public void LocacaoEmCursoNaData_RetiradaAteODiaEDevolucaoNoDiaOuDepois()
        {
            DateTime retirada = new DateTime(2026, 11, 10, 15, 0, 0);
            DateTime devolucao = new DateTime(2026, 11, 20, 9, 0, 0);

            Assert.True(RegrasSinistro.LocacaoEmCursoNaData(StatusLocacao.FINALIZADA, retirada, devolucao, new DateOnly(2026, 11, 10)));
            Assert.True(RegrasSinistro.LocacaoEmCursoNaData(StatusLocacao.FINALIZADA, retirada, devolucao, new DateOnly(2026, 11, 20)));
            Assert.False(RegrasSinistro.LocacaoEmCursoNaData(StatusLocacao.FINALIZADA, retirada, devolucao, new DateOnly(2026, 11, 9)));
            Assert.False(RegrasSinistro.LocacaoEmCursoNaData(StatusLocacao.FINALIZADA, retirada, devolucao, new DateOnly(2026, 11, 21)));
        }

        [Fact]
        public void LocacaoEmCursoNaData_SemDevolucaoSegueEmCursoECanceladaNuncaConta()
        {
            DateTime retirada = new DateTime(2026, 11, 10, 15, 0, 0);

            Assert.True(RegrasSinistro.LocacaoEmCursoNaData(StatusLocacao.ATRASADA, retirada, null, new DateOnly(2026, 11, 28)));
            Assert.False(RegrasSinistro.LocacaoEmCursoNaData(StatusLocacao.CANCELADA, retirada, null, new DateOnly(2026, 11, 12)));
        }

        [Fact]
        public void ReferenciaExterna_UsaOPrefixoEOId()
        {
            Assert.Equal("SIN-123", RegrasSinistro.ReferenciaExterna(123));
        }

        [Fact]
        public void Transicoes_SoOsCaminhosDoAceite()
        {
            StatusSinistro[] todos = Enum.GetValues<StatusSinistro>();
            (StatusSinistro, StatusSinistro)[] permitidos =
            {
                (StatusSinistro.ABERTO, StatusSinistro.EM_ANALISE),
                (StatusSinistro.EM_ANALISE, StatusSinistro.APROVADO),
                (StatusSinistro.EM_ANALISE, StatusSinistro.NEGADO),
                (StatusSinistro.APROVADO, StatusSinistro.ENCERRADO),
                (StatusSinistro.NEGADO, StatusSinistro.ENCERRADO)
            };

            foreach (StatusSinistro atual in todos)
            {
                foreach (StatusSinistro novo in todos)
                {
                    Assert.Equal(permitidos.Contains((atual, novo)), TransicoesSinistro.Permitida(atual, novo));
                }
            }
        }

        // --- Validadores ---

        [Fact]
        public void SinistroVO_Valido_PassaEOpcionaisPodemFaltar()
        {
            SinistroVO vo = new SinistroVO { IdVeiculo = 1, DataOcorrencia = new DateOnly(2026, 11, 20), Tipo = TipoSinistro.ROUBO };

            Assert.True(new SinistroVOValidator().Validate(vo).IsValid);
        }

        [Fact]
        public void SinistroVO_SemVeiculoDataETipo_DaUmErroEmCada()
        {
            ValidationResult resultado = new SinistroVOValidator().Validate(new SinistroVO());

            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.IdVeiculo) && x.ErrorMessage == ConstantsMessage.ErroSinistroVeiculoObrigatorio);
            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.DataOcorrencia) && x.ErrorMessage == ConstantsMessage.ErroSinistroDataObrigatoria);
            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.Tipo) && x.ErrorMessage == ConstantsMessage.ErroSinistroTipoInvalido);
        }

        [Fact]
        public void SinistroVO_LimitesDeTextoPrejuizoEIds()
        {
            SinistroVO vo = new SinistroVO
            {
                IdVeiculo = 1,
                IdSeguro = 0,
                IdLocacao = -1,
                DataOcorrencia = new DateOnly(2026, 11, 20),
                Tipo = (TipoSinistro)99,
                Descricao = new string('x', ConstantsValues.TamanhoMaximoDescricaoSinistro + 1),
                ValorPrejuizo = 0m
            };

            ValidationResult resultado = new SinistroVOValidator().Validate(vo);

            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.IdSeguro));
            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.IdLocacao));
            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.Tipo));
            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.Descricao));
            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.ValorPrejuizo) && x.ErrorMessage == ConstantsMessage.ErroSinistroPrejuizo);
        }

        [Fact]
        public void SinistroVO_PrejuizoComTresCasasEDescricaoComNul_Recusa()
        {
            SinistroVO vo = new SinistroVO { IdVeiculo = 1, DataOcorrencia = new DateOnly(2026, 11, 20), Tipo = TipoSinistro.FURTO, ValorPrejuizo = 10.555m, Descricao = "a\0b" };

            ValidationResult resultado = new SinistroVOValidator().Validate(vo);

            Assert.Contains(resultado.Errors, x => x.ErrorMessage == ConstantsMessage.ErroSinistroPrejuizoPrecisao);
            Assert.Contains(resultado.Errors, x => x.PropertyName == nameof(SinistroVO.Descricao));
        }

        [Fact]
        public void AlteracaoStatus_SemStatusOuObservacaoLonga_Recusa()
        {
            AlteracaoStatusSinistroVOValidator validador = new AlteracaoStatusSinistroVOValidator();

            Assert.False(validador.Validate(new AlteracaoStatusSinistroVO()).IsValid);
            Assert.False(validador.Validate(new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE, Observacao = new string('x', 501) }).IsValid);
            Assert.True(validador.Validate(new AlteracaoStatusSinistroVO { Status = StatusSinistro.EM_ANALISE, Observacao = "ok" }).IsValid);
        }

        [Fact]
        public void Filtro_VeiculoZeroEStatusInvalido_Recusa()
        {
            FiltroSinistroVOValidator validador = new FiltroSinistroVOValidator();

            Assert.False(validador.Validate(new FiltroSinistroVO { IdVeiculo = 0 }).IsValid);
            Assert.False(validador.Validate(new FiltroSinistroVO { Status = (StatusSinistro)42 }).IsValid);
            Assert.True(validador.Validate(new FiltroSinistroVO { IdVeiculo = 3, Status = StatusSinistro.ABERTO }).IsValid);
        }
    }
}
