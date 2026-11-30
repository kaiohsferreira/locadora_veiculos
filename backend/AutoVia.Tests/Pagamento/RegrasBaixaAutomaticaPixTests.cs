using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;

namespace AutoVia.Tests.Cobranca
{
    /// <summary>
    /// Regra pura da baixa automatica por aviso do Mercado Pago (P7-BE-03, RF-33; contrato pagamento-webhook v1): um caso por
    /// linha de regra_pura.ordem_dos_casos, mais a classificacao da referencia. Sem banco, sem provedor, sem log.
    /// </summary>
    public class RegrasBaixaAutomaticaPixTests
    {
        private static Pagamento CriarCobranca(StatusPagamento status, TipoPagamento tipo)
        {
            return new Pagamento
            {
                IdPagamento = 7,
                IdLocacao = 3,
                Tipo = tipo,
                Valor = 150.00m,
                DataVencimento = new DateOnly(2026, 12, 1),
                Status = status,
                IdTransacao = "123456789"
            };
        }

        private static AvisoPagamentoPixRegistro CriarAviso(bool provedorAprovou, string? referencia)
        {
            return new AvisoPagamentoPixRegistro
            {
                IdTransacao = "123456789",
                ProvedorAprovou = provedorAprovou,
                Valor = 150.00m,
                Referencia = referencia,
                PagoEm = new DateTime(2026, 11, 30, 10, 15, 0)
            };
        }

        // --- Ordem dos casos (regra_pura.ordem_dos_casos) ---

        [Fact]
        public void Decidir_CobrancaAusente_E_NaoENosso()
        {
            AvisoPagamentoPixRegistro aviso = CriarAviso(true, "PAG-7");

            Assert.Equal(DecisaoBaixaAviso.NAO_E_NOSSO, RegrasBaixaAutomaticaPix.Decidir(null, aviso));
        }

        [Fact]
        public void Decidir_CobrancaDesativada_E_NaoENosso()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            cobranca.DisabledAt = DateTime.Now;

            Assert.Equal(DecisaoBaixaAviso.NAO_E_NOSSO, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        /// <summary>
        /// Contrato A5: a origem (locacao) nao e decidida pela regra pura; quem garante a origem ativa e o EXISTS do SQL da trava.
        /// Antes esta checagem virava NAO_E_NOSSO; foi tirada porque a consulta da trava nao carrega a navegacao.
        /// </summary>
        [Fact]
        public void Decidir_OrigemLocacaoDesativadaNaoEDecididaPelaRegra_FicaParaOSqlDaTrava()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            cobranca.Locacao = new Locacao { DisabledAt = DateTime.Now };

            Assert.Equal(DecisaoBaixaAviso.BAIXAR, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        /// <summary>Contrato A5: mesma regra para a venda (origem nao decidida pela regra pura).</summary>
        [Fact]
        public void Decidir_OrigemVendaDesativadaNaoEDecididaPelaRegra_FicaParaOSqlDaTrava()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.VENDA);
            cobranca.IdLocacao = null;
            cobranca.Venda = new Venda { DisabledAt = DateTime.Now };

            Assert.Equal(DecisaoBaixaAviso.BAIXAR, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        /// <summary>Contrato A4 (par vizinho): cobranca desativada com tipo CAUCAO continua NAO_E_NOSSO (o primeiro caso vence).</summary>
        [Fact]
        public void Decidir_DesativadaEComTipoCaucao_E_NaoENosso()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.CAUCAO);
            cobranca.DisabledAt = DateTime.Now;

            Assert.Equal(DecisaoBaixaAviso.NAO_E_NOSSO, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        /// <summary>Contrato A4 (par vizinho): CAUCAO vem antes de ESTADO_DO_PROVEDOR.</summary>
        [Fact]
        public void Decidir_CaucaoComProvedorNaoAprovou_E_Caucao()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.CAUCAO);

            Assert.Equal(DecisaoBaixaAviso.CAUCAO, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(false, "PAG-7")));
        }

        /// <summary>Contrato A4: CAUCAO antes de JA_PAGO (cobranca de caucao ja paga nunca vira JA_PAGO).</summary>
        [Fact]
        public void Decidir_CaucaoJaPaga_E_CaucaoAntesDeJaPago()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PAGO, TipoPagamento.CAUCAO);

            Assert.Equal(DecisaoBaixaAviso.CAUCAO, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        /// <summary>Contrato A4 (par vizinho): provedor nao aprovou antes de id diferente.</summary>
        [Fact]
        public void Decidir_ProvedorNaoAprovouEIdDiferente_E_EstadoDoProvedor()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            AvisoPagamentoPixRegistro aviso = CriarAviso(false, "PAG-7");
            aviso.IdTransacao = "999999999";

            Assert.Equal(DecisaoBaixaAviso.ESTADO_DO_PROVEDOR, RegrasBaixaAutomaticaPix.Decidir(cobranca, aviso));
        }

        /// <summary>Contrato A4 (par vizinho): id diferente antes de referencia de outra cobranca.</summary>
        [Fact]
        public void Decidir_IdDiferenteEReferenciaDeOutra_E_IdentificadorDivergente()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            AvisoPagamentoPixRegistro aviso = CriarAviso(true, "PAG-8");
            aviso.IdTransacao = "999999999";

            Assert.Equal(DecisaoBaixaAviso.IDENTIFICADOR_DIVERGENTE, RegrasBaixaAutomaticaPix.Decidir(cobranca, aviso));
        }

        /// <summary>Contrato A4 (par vizinho): referencia de outra cobranca antes de valor diferente (nao e divergencia de valor).</summary>
        [Fact]
        public void Decidir_ReferenciaDeOutraEValorDiferente_E_NaoENosso()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            AvisoPagamentoPixRegistro aviso = CriarAviso(true, "PAG-8");
            aviso.Valor = 1.00m;

            Assert.Equal(DecisaoBaixaAviso.NAO_E_NOSSO, RegrasBaixaAutomaticaPix.Decidir(cobranca, aviso));
        }

        /// <summary>Contrato A4 (par vizinho): valor diferente antes de JA_PAGO (segundo PIX com valor errado vira divergencia).</summary>
        [Fact]
        public void Decidir_PagoComValorDiferente_E_ValorDivergente()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PAGO, TipoPagamento.DIARIA);
            AvisoPagamentoPixRegistro aviso = CriarAviso(true, "PAG-7");
            aviso.Valor = 149.99m;

            Assert.Equal(DecisaoBaixaAviso.VALOR_DIVERGENTE, RegrasBaixaAutomaticaPix.Decidir(cobranca, aviso));
        }

        [Fact]
        public void Decidir_TipoCaucao_E_Caucao()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.CAUCAO);

            Assert.Equal(DecisaoBaixaAviso.CAUCAO, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        [Fact]
        public void Decidir_StatusPago_E_JaPago()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PAGO, TipoPagamento.DIARIA);

            Assert.Equal(DecisaoBaixaAviso.JA_PAGO, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        [Fact]
        public void Decidir_StatusCancelado_E_EstadoDaCobranca()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.CANCELADO, TipoPagamento.DIARIA);

            Assert.Equal(DecisaoBaixaAviso.ESTADO_DA_COBRANCA, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        [Fact]
        public void Decidir_ProvedorNaoAprovou_E_EstadoDoProvedor()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);

            Assert.Equal(DecisaoBaixaAviso.ESTADO_DO_PROVEDOR, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(false, "PAG-7")));
        }

        /// <summary>
        /// Contrato A4 (par vizinho): cobranca CANCELADA com o provedor que NAO aprovou devolve ESTADO_DO_PROVEDOR, e nao
        /// ESTADO_DA_COBRANCA: o provedor vem antes do status da cobranca na ordem nova.
        /// </summary>
        [Fact]
        public void Decidir_CanceladaComProvedorNaoAprovou_E_EstadoDoProvedorNaoEstadoDaCobranca()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.CANCELADO, TipoPagamento.DIARIA);

            Assert.Equal(DecisaoBaixaAviso.ESTADO_DO_PROVEDOR, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(false, "PAG-7")));
        }

        [Fact]
        public void Decidir_IdTransacaoDiferente_E_IdentificadorDivergente()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            AvisoPagamentoPixRegistro aviso = CriarAviso(true, "PAG-7");
            aviso.IdTransacao = "999999999";

            Assert.Equal(DecisaoBaixaAviso.IDENTIFICADOR_DIVERGENTE, RegrasBaixaAutomaticaPix.Decidir(cobranca, aviso));
        }

        [Fact]
        public void Decidir_IdTransacaoGravadaNula_E_IdentificadorDivergente()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            cobranca.IdTransacao = null;

            Assert.Equal(DecisaoBaixaAviso.IDENTIFICADOR_DIVERGENTE, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        [Fact]
        public void Decidir_IdTransacaoComDiferencaDeMaiusculas_E_IdentificadorDivergente()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            cobranca.IdTransacao = "abc";
            AvisoPagamentoPixRegistro aviso = CriarAviso(true, "PAG-7");
            aviso.IdTransacao = "ABC";

            Assert.Equal(DecisaoBaixaAviso.IDENTIFICADOR_DIVERGENTE, RegrasBaixaAutomaticaPix.Decidir(cobranca, aviso));
        }

        [Theory]
        [InlineData(null)]
        [InlineData("PAG-8")]
        [InlineData("CAUCAO-RES-7")]
        [InlineData("XYZ-7")]
        public void Decidir_ReferenciaDeOutroPagamentoOuNaoNossa_E_NaoENosso(string? referencia)
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);

            Assert.Equal(DecisaoBaixaAviso.NAO_E_NOSSO, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, referencia)));
        }

        [Fact]
        public void Decidir_ValorDiferente_E_ValorDivergente()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);
            AvisoPagamentoPixRegistro aviso = CriarAviso(true, "PAG-7");
            aviso.Valor = 149.99m;

            Assert.Equal(DecisaoBaixaAviso.VALOR_DIVERGENTE, RegrasBaixaAutomaticaPix.Decidir(cobranca, aviso));
        }

        [Theory]
        [InlineData(StatusPagamento.PENDENTE)]
        [InlineData(StatusPagamento.ATRASADO)]
        public void Decidir_TudoConfereEStatusAberto_E_Baixar(StatusPagamento status)
        {
            Pagamento cobranca = CriarCobranca(status, TipoPagamento.DIARIA);

            Assert.Equal(DecisaoBaixaAviso.BAIXAR, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7")));
        }

        [Fact]
        public void Decidir_ReferenciaComSufixoDeValidade_E_Baixar()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PENDENTE, TipoPagamento.DIARIA);

            Assert.Equal(DecisaoBaixaAviso.BAIXAR, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(true, "PAG-7-20261130101500")));
        }

        /// <summary>
        /// Contrato A4 (ordem nova): o provedor que nao aprovou responde ANTES de PAGO. Antes a ordem era a inversa; o
        /// teste foi ajustado para a regra nova (de JA_PAGO para ESTADO_DO_PROVEDOR).
        /// </summary>
        [Fact]
        public void Decidir_ProvedorNaoAprovadoTemPrioridadeSobrePago_E_EstadoDoProvedor()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.PAGO, TipoPagamento.DIARIA);

            Assert.Equal(DecisaoBaixaAviso.ESTADO_DO_PROVEDOR, RegrasBaixaAutomaticaPix.Decidir(cobranca, CriarAviso(false, "PAG-7")));
        }

        /// <summary>
        /// Contrato A4 (ordem nova): valor diferente responde ANTES de CANCELADO. Antes a ordem era a inversa; o teste foi
        /// ajustado para a regra nova (de ESTADO_DA_COBRANCA para VALOR_DIVERGENTE). Cancelada com valor certo continua
        /// ESTADO_DA_COBRANCA (teste Decidir_StatusCancelado_E_EstadoDaCobranca).
        /// </summary>
        [Fact]
        public void Decidir_ValorDivergenteTemPrioridadeSobreCancelado_E_ValorDivergente()
        {
            Pagamento cobranca = CriarCobranca(StatusPagamento.CANCELADO, TipoPagamento.DIARIA);
            AvisoPagamentoPixRegistro aviso = CriarAviso(true, "PAG-7");
            aviso.Valor = 1.00m;

            Assert.Equal(DecisaoBaixaAviso.VALOR_DIVERGENTE, RegrasBaixaAutomaticaPix.Decidir(cobranca, aviso));
        }

        // --- Classificacao da referencia ---

        [Theory]
        [InlineData("PAG-7", ReferenciaDoAviso.PIX_NOSSO, 7)]
        [InlineData("PAG-7-20261130101500", ReferenciaDoAviso.PIX_NOSSO, 7)]
        [InlineData("PAG-123456789", ReferenciaDoAviso.PIX_NOSSO, 123456789)]
        [InlineData("CAUCAO-RES-9", ReferenciaDoAviso.CAUCAO, 0)]
        [InlineData("PAG-", ReferenciaDoAviso.OUTRA, 0)]
        [InlineData("PAG-7-1", ReferenciaDoAviso.OUTRA, 0)]
        [InlineData("PAG-1234567890", ReferenciaDoAviso.OUTRA, 0)]
        [InlineData("PAG-7\n", ReferenciaDoAviso.OUTRA, 0)]
        [InlineData("", ReferenciaDoAviso.OUTRA, 0)]
        public void ClassificarReferencia_CasosDeBorda(string referencia, ReferenciaDoAviso esperado, int idEsperado)
        {
            ReferenciaDoAviso tipo = RegrasBaixaAutomaticaPix.ClassificarReferencia(referencia, out int idPagamento);

            Assert.Equal(esperado, tipo);
            Assert.Equal(idEsperado, idPagamento);
        }

        [Fact]
        public void ClassificarReferencia_Nula_E_Outra()
        {
            ReferenciaDoAviso tipo = RegrasBaixaAutomaticaPix.ClassificarReferencia(null, out int idPagamento);

            Assert.Equal(ReferenciaDoAviso.OUTRA, tipo);
            Assert.Equal(0, idPagamento);
        }
    }
}
