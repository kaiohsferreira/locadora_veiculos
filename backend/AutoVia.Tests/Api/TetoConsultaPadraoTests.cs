using AutoVia.Api.Extensions;
using AutoVia.Helpers;
using Microsoft.Extensions.Configuration;
using System.Collections.Generic;
using Xunit;

namespace AutoVia.Tests.Api
{
    /// <summary>
    /// Teto da consulta padrao da plataforma (TetoConsultaPadrao): quatro janelas em ordem (minuto e dia do funcionario, minuto
    /// e dia da operadora inteira). A consulta recusada nao gasta nenhuma janela; a ordem diz qual teto aparece quando mais de um
    /// esta esgotado; chaves de funcionarios diferentes nao se afetam; e configuracao ausente ou zero cai no padrao.
    /// </summary>
    public class TetoConsultaPadraoTests
    {
        private const string FuncionarioA = "funcionario-a";
        private const string FuncionarioB = "funcionario-b";
        private const string EmpresaUm = "empresa-1";
        private const string EmpresaDois = "empresa-2";
        private const int Folgado = 1000;

        [Fact]
        public void TentarConsulta_DentroDosLimites_Aceita()
        {
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(Folgado, Folgado, Folgado, Folgado);

            string? recusa = teto.TentarConsulta(FuncionarioA, EmpresaUm);

            Assert.Null(recusa);
        }

        [Fact]
        public void TentarConsulta_MinutoDoFuncionarioEsgotado_DevolveOTetoDoMinutoDoFuncionario()
        {
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(1, Folgado, Folgado, Folgado);
            teto.TentarConsulta(FuncionarioA, EmpresaUm);

            string? recusa = teto.TentarConsulta(FuncionarioA, EmpresaUm);

            Assert.Equal(ConstantsValues.NomeTetoConsultaPadraoOperadorMinuto, recusa);
        }

        [Fact]
        public void TentarConsulta_MinutoDaOperadoraEsgotado_DevolveOTetoDoMinutoDaOperadora()
        {
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(Folgado, Folgado, 1, Folgado);
            teto.TentarConsulta(FuncionarioA, EmpresaUm);

            string? recusa = teto.TentarConsulta(FuncionarioB, EmpresaUm);

            Assert.Equal(ConstantsValues.NomeTetoConsultaPadraoOperadoraMinuto, recusa);
        }

        [Fact]
        public void TentarConsulta_DoisTetosEsgotados_DevolveOPrimeiroDaOrdem()
        {
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(1, Folgado, 1, Folgado);
            teto.TentarConsulta(FuncionarioA, EmpresaUm);

            string? recusa = teto.TentarConsulta(FuncionarioA, EmpresaUm);

            Assert.Equal(ConstantsValues.NomeTetoConsultaPadraoOperadorMinuto, recusa);
        }

        [Fact]
        public void TentarConsulta_RecusadaPelaOperadora_NaoGastaAJanelaDoFuncionario()
        {
            // Funcionario (minuto) com 2 permissoes; empresa operadora (minuto) com 1. A primeira consulta gasta uma do funcionario
            // e a da empresa. A segunda e recusada pela empresa e nao pode gastar a segunda do funcionario: a terceira, com outra
            // empresa, ainda passa pelo funcionario.
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(2, Folgado, 1, Folgado);
            Assert.Null(teto.TentarConsulta(FuncionarioA, EmpresaUm));

            string? recusa = teto.TentarConsulta(FuncionarioA, EmpresaUm);
            Assert.Equal(ConstantsValues.NomeTetoConsultaPadraoOperadoraMinuto, recusa);

            string? terceira = teto.TentarConsulta(FuncionarioA, EmpresaDois);
            Assert.Null(terceira);
        }

        [Fact]
        public void TentarConsulta_RecusadaPeloFuncionario_NaoGastaAJanelaDaOperadora()
        {
            // Funcionario (minuto) com 1 permissao; operadora com 2. A segunda consulta do mesmo funcionario e recusada pelo
            // funcionario e nao pode gastar a segunda permissao da operadora: um funcionario novo ainda passa.
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(1, Folgado, 2, Folgado);
            Assert.Null(teto.TentarConsulta(FuncionarioA, EmpresaUm));
            Assert.Equal(ConstantsValues.NomeTetoConsultaPadraoOperadorMinuto, teto.TentarConsulta(FuncionarioA, EmpresaUm));

            string? outroFuncionario = teto.TentarConsulta(FuncionarioB, EmpresaUm);

            Assert.Null(outroFuncionario);
        }

        [Fact]
        public void TentarConsulta_FuncionariosDiferentes_TemJanelasSeparadas()
        {
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(1, Folgado, Folgado, Folgado);
            Assert.Null(teto.TentarConsulta(FuncionarioA, EmpresaUm));

            string? outro = teto.TentarConsulta(FuncionarioB, EmpresaUm);

            Assert.Null(outro);
        }

        [Fact]
        public void ConstrutorPorConfiguracao_ChaveZeroOuAusente_CaiNoPadrao()
        {
            Dictionary<string, string?> valores = new Dictionary<string, string?>
            {
                { ConstantsValues.ChaveLimiteConsultaPadraoPorOperadorMinuto, "0" }
            };
            IConfiguration configuracao = new ConfigurationBuilder().AddInMemoryCollection(valores).Build();
            using TetoConsultaPadrao teto = new TetoConsultaPadrao(configuracao);

            string? recusa = teto.TentarConsulta(FuncionarioA, EmpresaUm);

            Assert.Null(recusa);
        }
    }
}
