using AutoVia.Communication.Enums;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Npgsql;
using System.Net;
using Xunit;
using VendaEntidade = AutoVia.Core.Entities.PgSql.Venda;

namespace AutoVia.Tests.Postgres.Venda
{
    /// <summary>
    /// D3 em PostgreSQL real: a nota fiscal e comparada e gravada NORMALIZADA (aparada, espacos internos juntados,
    /// maiusculas). Uma linha antiga gravada em minusculas ("nf-1", inserida direto no banco) bloqueia a venda com
    /// "NF-1" e com " nf-1 " (409). A nota nova sai do banco normalizada. A mesma nota em locadora diferente passa.
    /// </summary>
    [Trait("Categoria", "Postgres")]
    [Collection(AutoVia.Tests.Postgres.Arcabouco.ColecaoPostgres.Nome)]
    public class VendaNotaFiscalNormalizadaPgTests
    {
        /// <summary>Nota antiga gravada em minusculas direto no banco (linha que o codigo novo precisa achar).</summary>
        public const string NotaAntigaEmMinusculas = "nf-1";

        /// <summary>Nota digitada em maiusculas que deve casar com a antiga.</summary>
        public const string NotaEmMaiusculas = "NF-1";

        /// <summary>Nota digitada com espacos nas bordas que deve casar com a antiga.</summary>
        public const string NotaComEspacos = " nf-1 ";

        /// <summary>Nota nova com espacos internos repetidos e minusculas: deve ser gravada como "NF 7".</summary>
        public const string NotaNovaComRuido = "  nf   7  ";

        /// <summary>Forma como a nota nova deve ficar gravada.</summary>
        public const string NotaNovaNormalizada = "NF 7";

        /// <summary>Consulta: numero da nota gravada numa venda do veiculo.</summary>
        public const string SqlNotaDaVenda = "SELECT numero_nota_fiscal FROM venda WHERE id_veiculo = @v AND disabled_at IS NULL";

        /// <summary>Instante fixo do cenario.</summary>
        public static readonly DateTime MomentoDoCenario = new DateTime(2026, 11, 30, 10, 0, 0);

        /// <summary>Linha antiga em minusculas bloqueia a venda com a mesma nota em maiusculas e com espacos nas bordas.</summary>
        [FatoPostgres]
        public async Task LinhaAntigaEmMinusculas_BloqueiaNotaEmMaiusculasEComEspacos()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            int veiculoAntigo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9400), StatusVeiculo.VENDIDO, AuxiliaresVenda.ValorVendaReferencia);
            await InserirVendaAntigaAsync(cenario, mundo, veiculoAntigo, NotaAntigaEmMinusculas);

            int veiculoMaiusculas = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9401), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int propostaMaiusculas = await AuxiliaresVenda.CriarPropostaAsync(cenario, veiculoMaiusculas, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            using HttpResponseMessage maiusculas = await AuxiliaresVenda.EfetivarAsync(http, token, propostaMaiusculas, NotaEmMaiusculas);

            Assert.Equal(HttpStatusCode.Conflict, maiusculas.StatusCode);
            Assert.Equal(ConstantsMessage.ErroVendaNotaFiscalDuplicada, await AuxiliaresVenda.DetalheDoProblemaAsync(maiusculas));

            int veiculoEspacos = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9402), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int propostaEspacos = await AuxiliaresVenda.CriarPropostaAsync(cenario, veiculoEspacos, mundo.IdClienteA2, AuxiliaresVenda.ValorVendaReferencia);

            using HttpResponseMessage comEspacos = await AuxiliaresVenda.EfetivarAsync(http, token, propostaEspacos, NotaComEspacos);

            Assert.Equal(HttpStatusCode.Conflict, comEspacos.StatusCode);
            Assert.Equal(ConstantsMessage.ErroVendaNotaFiscalDuplicada, await AuxiliaresVenda.DetalheDoProblemaAsync(comEspacos));
        }

        /// <summary>A nota nova sai do banco normalizada ("NF 7" para "  nf   7  ").</summary>
        [FatoPostgres]
        public async Task NotaNovaEGravadaNormalizada()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string token = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorA, Semente.SenhaDeTeste);

            int veiculo = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9410), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int proposta = await AuxiliaresVenda.CriarPropostaAsync(cenario, veiculo, mundo.IdClienteA1, AuxiliaresVenda.ValorVendaReferencia);

            using HttpResponseMessage criada = await AuxiliaresVenda.EfetivarAsync(http, token, proposta, NotaNovaComRuido);

            Assert.Equal(HttpStatusCode.Created, criada.StatusCode);
            Assert.Equal(NotaNovaNormalizada, await cenario.ConsultarEscalarAsync<string>(SqlNotaDaVenda, new NpgsqlParameter("v", veiculo)));
        }

        /// <summary>A mesma nota (linha antiga em minusculas) em OUTRA locadora passa: as duas vendas existem.</summary>
        [FatoPostgres]
        public async Task MesmaNotaEmLocadoraDiferente_Passa()
        {
            await using CenarioPostgres cenario = await CenarioPostgres.CriarAsync(MomentoDoCenario);
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            HttpClient http = cenario.Fabrica.CreateClient();
            string tokenB = await ClienteHttp.LoginFuncionarioAsync(http, Semente.CpfVendedorB, Semente.SenhaDeTeste);

            int veiculoA = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraA, mundo.IdCategoria, AuxiliaresVenda.Placa(9420), StatusVeiculo.VENDIDO, AuxiliaresVenda.ValorVendaReferencia);
            await InserirVendaAntigaAsync(cenario, mundo, veiculoA, NotaAntigaEmMinusculas);

            int veiculoB = await AuxiliaresVenda.CriarVeiculoAsync(cenario, mundo.IdLocadoraB, mundo.IdCategoria, AuxiliaresVenda.Placa(9421), StatusVeiculo.DISPONIVEL, AuxiliaresVenda.ValorVendaReferencia);
            int propostaB = await AuxiliaresVenda.CriarPropostaAsync(cenario, veiculoB, mundo.IdClienteB1, AuxiliaresVenda.ValorVendaReferencia);

            using HttpResponseMessage daLocadoraB = await AuxiliaresVenda.EfetivarAsync(http, tokenB, propostaB, NotaEmMaiusculas);

            Assert.Equal(HttpStatusCode.Created, daLocadoraB.StatusCode);
        }

        /// <summary>Insere direto no banco uma venda antiga com a nota gravada como veio (minusculas), sem normalizacao.</summary>
        private static async Task InserirVendaAntigaAsync(CenarioPostgres cenario, MundoVenda mundo, int idVeiculo, string nota)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();
            VendaEntidade venda = new VendaEntidade
            {
                IdVeiculo = idVeiculo,
                IdCliente = mundo.IdClienteA1,
                IdFuncionario = mundo.IdVendedorA,
                DataVenda = new DateOnly(2026, 11, 1),
                ValorVenda = AuxiliaresVenda.ValorVendaReferencia,
                FormaPagamento = FormaPagamentoVenda.A_VISTA,
                NumeroNotaFiscal = nota,
                StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE,
                CreatedAt = cenario.Relogio.Agora,
                UpdatedAt = cenario.Relogio.Agora
            };

            db.Vendas.Add(venda);
            await db.SaveChangesAsync();
        }
    }
}
