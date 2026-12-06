using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using AutoVia.Tests.Postgres.Venda;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Globalization;
using ManutencaoEntidade = AutoVia.Core.Entities.PgSql.Manutencao;
using VendaEntidade = AutoVia.Core.Entities.PgSql.Venda;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>Ids dos dados de uma empresa do cenario da consulta da plataforma (um de cada tipo de tela).</summary>
    public sealed record DadosDaEmpresa(
        int IdEmpresa,
        int IdVeiculoReserva,
        int IdVeiculoLocacao,
        int IdVeiculoVenda,
        int IdVeiculoManutencao,
        int IdCliente,
        int IdReserva,
        int IdLocacao,
        int IdVenda,
        int IdPagamentoLocacao,
        int IdPagamentoVenda,
        int IdManutencao,
        int IdSeguro,
        int IdSinistro);

    /// <summary>
    /// Cenario comum das provas da consulta da plataforma: operadora, locadoras A e B ativas, C desativada (Ativo falso) e
    /// D excluida (DisabledAt). Equipe AUTOVIA (ADMINISTRADOR e outro cargo), ADMINISTRADOR LOCADORA da operadora e administradores de A e de B.
    /// </summary>
    public sealed record CenarioConsultaPlataforma(
        MundoVenda Mundo,
        int IdOperadora,
        int IdLocadoraC,
        int IdLocadoraD,
        int IdEquipeAdmin,
        int IdEquipeOutroCargo,
        int IdAdminOperadoraLocadora,
        int IdAdminA,
        int IdAdminB,
        string CpfEquipeAdmin,
        string CpfEquipeOutroCargo,
        string CpfAdminOperadoraLocadora,
        string CpfAdminA,
        string CpfAdminB,
        DadosDaEmpresa Operadora,
        DadosDaEmpresa A,
        DadosDaEmpresa B,
        DadosDaEmpresa C,
        DadosDaEmpresa D);

    /// <summary>Monta o cenario comum da consulta da plataforma no banco do teste, pelo DbContext sem escopo.</summary>
    public static class CenarioConsultaPlataformaSemente
    {
        /// <summary>Base dos CPFs gerados para os usuarios do cenario (cada um recebe um numero distinto).</summary>
        public const int BaseCpf = 900000000;

        /// <summary>Prefixo das placas do cenario (sete caracteres com o numero no fim).</summary>
        public const string PrefixoPlaca = "CPL";

        /// <summary>Cargo do funcionario AUTOVIA que nao e ADMINISTRADOR (a equipe com qualquer cargo).</summary>
        public const CargoFuncionario CargoEquipeOutroCargo = CargoFuncionario.ATENDENTE;

        /// <summary>Quantidade de dias do atraso do pagamento vencido do cenario.</summary>
        public const int DiasDeAtraso = 10;

        private const string CnpjOperadora = "21212121000121";
        private const string CnpjLocadoraC = "31313131000131";
        private const string CnpjLocadoraD = "41414141000141";

        /// <summary>Cria o cenario e devolve os ids de tudo (sem consultas de tela).</summary>
        public static async Task<CenarioConsultaPlataforma> CriarAsync(CenarioPostgres cenario)
        {
            MundoVenda mundo = await MundoVendaSemente.CriarAsync(cenario);
            DateTime agora = cenario.Relogio.Agora;
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            string senhaHash = Semente.HashSenha(hasher);

            string cpfEquipeAdmin = CpfValido(1);
            string cpfEquipeOutroCargo = CpfValido(2);
            string cpfAdminOperadoraLocadora = CpfValido(3);
            string cpfAdminA = CpfValido(4);
            string cpfAdminB = CpfValido(5);
            string cpfAtendenteOperadora = CpfValido(6);
            string cpfAtendenteC = CpfValido(7);
            string cpfAtendenteD = CpfValido(8);

            int idOperadora = 0;
            int idC = 0;
            int idD = 0;
            int idEquipeAdmin = 0;
            int idEquipeOutroCargo = 0;
            int idAdminOperadoraLocadora = 0;
            int idAdminA = 0;
            int idAdminB = 0;
            int idAtendenteOperadora = 0;
            int idAtendenteC = 0;
            int idAtendenteD = 0;
            int idCategoria = mundo.IdCategoria;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                idOperadora = await Semente.EmpresaAsync(db, CnpjOperadora, "Operadora Consulta", agora);
                Empresa operadora = await db.Empresas.SingleAsync(x => x.IdEmpresa == idOperadora);
                operadora.Operadora = true;

                idC = await Semente.EmpresaAsync(db, CnpjLocadoraC, "Locadora Consulta C", agora);
                Empresa locadoraC = await db.Empresas.SingleAsync(x => x.IdEmpresa == idC);
                locadoraC.Ativo = false;

                idD = await Semente.EmpresaAsync(db, CnpjLocadoraD, "Locadora Consulta D", agora);
                Empresa locadoraD = await db.Empresas.IgnoreQueryFilters().SingleAsync(x => x.IdEmpresa == idD);
                locadoraD.DisabledAt = agora;
                await db.SaveChangesAsync();

                idEquipeAdmin = await Semente.FuncionarioAsync(db, idOperadora, CargoFuncionario.ADMINISTRADOR, cpfEquipeAdmin, "Equipe Admin", senhaHash, agora);
                idEquipeOutroCargo = await Semente.FuncionarioAsync(db, idOperadora, CargoEquipeOutroCargo, cpfEquipeOutroCargo, "Equipe Outro Cargo", senhaHash, agora);
                idAdminOperadoraLocadora = await Semente.FuncionarioAsync(db, idOperadora, CargoFuncionario.ADMINISTRADOR, cpfAdminOperadoraLocadora, "Admin Operadora Locadora", senhaHash, agora);
                idAdminA = await Semente.FuncionarioAsync(db, mundo.IdLocadoraA, CargoFuncionario.ADMINISTRADOR, cpfAdminA, "Admin Alfa", senhaHash, agora);
                idAdminB = await Semente.FuncionarioAsync(db, mundo.IdLocadoraB, CargoFuncionario.ADMINISTRADOR, cpfAdminB, "Admin Beta", senhaHash, agora);
                idAtendenteOperadora = await Semente.FuncionarioAsync(db, idOperadora, CargoFuncionario.ATENDENTE, cpfAtendenteOperadora, "Atendente Operadora", senhaHash, agora);
                idAtendenteC = await Semente.FuncionarioAsync(db, idC, CargoFuncionario.ATENDENTE, cpfAtendenteC, "Atendente C", senhaHash, agora);
                idAtendenteD = await Semente.FuncionarioAsync(db, idD, CargoFuncionario.ATENDENTE, cpfAtendenteD, "Atendente D", senhaHash, agora);

                Funcionario equipeAdmin = await db.Funcionarios.IgnoreQueryFilters().SingleAsync(x => x.IdFuncionario == idEquipeAdmin);
                equipeAdmin.Tipo = TipoFuncionario.AUTOVIA;
                Funcionario equipeOutro = await db.Funcionarios.IgnoreQueryFilters().SingleAsync(x => x.IdFuncionario == idEquipeOutroCargo);
                equipeOutro.Tipo = TipoFuncionario.AUTOVIA;
                await db.SaveChangesAsync();
            }

            // Os clientes do MundoVenda: A1 e A2 em A, B1 em B. A2 vai para a operadora, C e D; A1 vai para B.
            await VincularClienteAsync(cenario, mundo.IdClienteA1, mundo.IdLocadoraB, agora);
            await VincularClienteAsync(cenario, mundo.IdClienteA2, idOperadora, agora);
            await VincularClienteAsync(cenario, mundo.IdClienteA2, idC, agora);
            await VincularClienteAsync(cenario, mundo.IdClienteA2, idD, agora);

            DadosDaEmpresa dadosOperadora = await SemearEmpresaAsync(cenario, idOperadora, idCategoria, idAtendenteOperadora, mundo.IdClienteA2, 1, agora);
            DadosDaEmpresa dadosA = await SemearEmpresaAsync(cenario, mundo.IdLocadoraA, idCategoria, mundo.IdAtendenteA, mundo.IdClienteA1, 2, agora);
            DadosDaEmpresa dadosB = await SemearEmpresaAsync(cenario, mundo.IdLocadoraB, idCategoria, mundo.IdVendedorB, mundo.IdClienteB1, 3, agora);
            DadosDaEmpresa dadosC = await SemearEmpresaAsync(cenario, idC, idCategoria, idAtendenteC, mundo.IdClienteA2, 4, agora);
            DadosDaEmpresa dadosD = await SemearEmpresaAsync(cenario, idD, idCategoria, idAtendenteD, mundo.IdClienteA2, 5, agora);

            return new CenarioConsultaPlataforma(
                mundo,
                idOperadora,
                idC,
                idD,
                idEquipeAdmin,
                idEquipeOutroCargo,
                idAdminOperadoraLocadora,
                idAdminA,
                idAdminB,
                cpfEquipeAdmin,
                cpfEquipeOutroCargo,
                cpfAdminOperadoraLocadora,
                cpfAdminA,
                cpfAdminB,
                dadosOperadora,
                dadosA,
                dadosB,
                dadosC,
                dadosD);
        }

        /// <summary>Gera um CPF valido (digitos verificadores calculados) a partir de um numero de semente.</summary>
        public static string CpfValido(int semente)
        {
            string baseNove = (BaseCpf + semente).ToString("D9", CultureInfo.InvariantCulture);
            int primeiro = DigitoCpf(baseNove, 10);
            int segundo = DigitoCpf(baseNove + primeiro.ToString(CultureInfo.InvariantCulture), 11);

            return baseNove + primeiro.ToString(CultureInfo.InvariantCulture) + segundo.ToString(CultureInfo.InvariantCulture);
        }

        private static int DigitoCpf(string digitos, int pesoInicial)
        {
            int soma = 0;

            for (int indice = 0; indice < digitos.Length; indice++)
            {
                int valor = digitos[indice] - '0';
                soma += valor * (pesoInicial - indice);
            }

            int resto = soma % 11;

            return resto < 2 ? 0 : 11 - resto;
        }

        private static async Task VincularClienteAsync(CenarioPostgres cenario, int idCliente, int idEmpresa, DateTime agora)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            db.ClientesLocadoras.Add(new ClienteLocadora
            {
                IdCliente = idCliente,
                IdEmpresa = idEmpresa,
                Status = StatusCadastroCliente.APROVADO,
                DataSolicitacao = agora,
                DataVerificacao = agora,
                CreatedAt = agora,
                UpdatedAt = agora
            });

            await db.SaveChangesAsync();
        }

        private static async Task<DadosDaEmpresa> SemearEmpresaAsync(CenarioPostgres cenario, int idEmpresa, int idCategoria, int idFuncionario, int idCliente, int numero, DateTime agora)
        {
            await using AutoViaDbContext db = cenario.CriarContextoSemEscopo();

            int idVeiculoReserva = await Semente.VeiculoAsync(db, idEmpresa, idCategoria, PlacaDoCenario(numero, 1), StatusVeiculo.DISPONIVEL, null, agora);
            int idVeiculoLocacao = await Semente.VeiculoAsync(db, idEmpresa, idCategoria, PlacaDoCenario(numero, 2), StatusVeiculo.LOCADO, null, agora);
            int idVeiculoVenda = await Semente.VeiculoAsync(db, idEmpresa, idCategoria, PlacaDoCenario(numero, 3), StatusVeiculo.DISPONIVEL, 50000m, agora);
            int idVeiculoManutencao = await Semente.VeiculoAsync(db, idEmpresa, idCategoria, PlacaDoCenario(numero, 4), StatusVeiculo.DISPONIVEL, null, agora);

            int idReserva = await Semente.ReservaAsync(db, idCliente, idVeiculoReserva, agora);
            int idLocacao = await Semente.LocacaoEmAndamentoAsync(db, idVeiculoLocacao, idCliente, idFuncionario, agora);

            VendaEntidade venda = new VendaEntidade
            {
                IdVeiculo = idVeiculoVenda,
                IdCliente = idCliente,
                IdFuncionario = idFuncionario,
                DataVenda = DateOnly.FromDateTime(agora),
                ValorVenda = 50000m,
                FormaPagamento = FormaPagamentoVenda.A_VISTA,
                StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE,
                CreatedAt = agora,
                UpdatedAt = agora
            };
            db.Vendas.Add(venda);
            await db.SaveChangesAsync();

            Pagamento pagamentoLocacao = new Pagamento
            {
                IdLocacao = idLocacao,
                Tipo = TipoPagamento.DIARIA,
                Valor = 150m,
                DataVencimento = DateOnly.FromDateTime(agora),
                DataPagamento = DateOnly.FromDateTime(agora),
                Status = StatusPagamento.PAGO,
                CreatedAt = agora,
                UpdatedAt = agora
            };
            db.Pagamentos.Add(pagamentoLocacao);

            Pagamento pagamentoVenda = new Pagamento
            {
                IdVenda = venda.IdVenda,
                Tipo = TipoPagamento.VENDA,
                Valor = 50000m,
                DataVencimento = DateOnly.FromDateTime(agora.AddDays(-DiasDeAtraso)),
                DataPagamento = null,
                Status = StatusPagamento.ATRASADO,
                CreatedAt = agora,
                UpdatedAt = agora
            };
            db.Pagamentos.Add(pagamentoVenda);
            await db.SaveChangesAsync();

            ManutencaoEntidade manutencao = new ManutencaoEntidade
            {
                IdVeiculo = idVeiculoManutencao,
                Tipo = TipoManutencao.PREVENTIVA,
                DataEntrada = DateOnly.FromDateTime(agora),
                KmRegistrado = 30000,
                Oficina = "Oficina do Cenario",
                Descricao = "Revisao do cenario",
                Custo = 100m,
                CreatedAt = agora,
                UpdatedAt = agora
            };
            db.Manutencoes.Add(manutencao);
            await db.SaveChangesAsync();

            Seguro seguro = new Seguro
            {
                IdVeiculo = idVeiculoManutencao,
                Seguradora = "Seguradora do Cenario",
                NumeroApolice = "APO-" + numero.ToString(CultureInfo.InvariantCulture) + "-" + idEmpresa.ToString(CultureInfo.InvariantCulture),
                DataInicio = DateOnly.FromDateTime(agora.AddMonths(-1)),
                DataFim = DateOnly.FromDateTime(agora.AddYears(1)),
                ValorPremio = 1200m,
                CreatedAt = agora,
                UpdatedAt = agora
            };
            db.Seguros.Add(seguro);
            await db.SaveChangesAsync();

            Sinistro sinistro = new Sinistro
            {
                IdVeiculo = idVeiculoManutencao,
                IdSeguro = seguro.IdSeguro,
                DataOcorrencia = DateOnly.FromDateTime(agora),
                Tipo = TipoSinistro.COLISAO,
                Descricao = "Sinistro do cenario",
                ValorPrejuizo = 500m,
                Status = StatusSinistro.ABERTO,
                CreatedAt = agora,
                UpdatedAt = agora
            };
            db.Sinistros.Add(sinistro);
            await db.SaveChangesAsync();

            return new DadosDaEmpresa(
                idEmpresa,
                idVeiculoReserva,
                idVeiculoLocacao,
                idVeiculoVenda,
                idVeiculoManutencao,
                idCliente,
                idReserva,
                idLocacao,
                venda.IdVenda,
                pagamentoLocacao.IdPagamento,
                pagamentoVenda.IdPagamento,
                manutencao.IdManutencao,
                seguro.IdSeguro,
                sinistro.IdSinistro);
        }

        private static string PlacaDoCenario(int numero, int item)
        {
            return PrefixoPlaca + numero.ToString("D2", CultureInfo.InvariantCulture) + item.ToString("D2", CultureInfo.InvariantCulture);
        }
    }
}
