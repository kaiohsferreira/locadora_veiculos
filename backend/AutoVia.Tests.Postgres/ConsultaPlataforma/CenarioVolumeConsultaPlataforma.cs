using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>
    /// Cenario de volume da medicao da B6c (prova 8). Uma operadora com a equipe AUTOVIA (promovida por SQL), cinco locadoras
    /// ativas, uma locadora excluida com dados e uma operadora com dados. Doze meses de locacoes, cada uma com pagamento
    /// (PAGO, e um em atraso a cada dez). No dia de hoje, a locadora A tem 210 reservas com retirada e 210 locacoes com
    /// devolucao prevista, para que as listas do painel do dia passem de 200 e sejam cortadas.
    /// Os dados entram em lote pelo DbContext sem escopo (AddRange, um SaveChanges por tabela), com os campos NOT NULL e as
    /// chaves das entidades. Nenhum indice e criado aqui.
    /// </summary>
    public sealed class CenarioVolumeConsultaPlataforma
    {
        /// <summary>Quantidade de locadoras ativas do volume de fumaca (volume pequeno; o cenario nao e prova de escala).</summary>
        public const int QuantidadeLocadoras = 5;

        /// <summary>Locacoes por locadora por mes (12 meses de historico): 360 por locadora no total, em volume pequeno.</summary>
        public const int LocacoesPorLocadoraPorMes = 30;

        /// <summary>Meses de historico.</summary>
        public const int MesesDeHistorico = 12;

        /// <summary>Veiculos por locadora ativa.</summary>
        public const int VeiculosPorLocadora = 40;

        /// <summary>Itens do dia por lista (reservas com retirada e locacoes com devolucao prevista na locadora A).</summary>
        public const int ItensDoDiaPorLista = 210;

        /// <summary>Um pagamento em atraso a cada quantos pagamentos.</summary>
        public const int IntervaloPagamentoEmAtraso = 10;

        /// <summary>CPF do funcionario AUTOVIA (equipe da plataforma) criado pelo cenario.</summary>
        public const string CpfEquipe = "98765432100";

        /// <summary>CPF do funcionario ATENDENTE de cada empresa do volume (a senha e a do Semente).</summary>
        public const string CpfAtendenteVolume = "12345678909";

        /// <summary>CPF do cliente de cada locadora (um cliente vinculado por locadora).</summary>
        public const string CpfClienteVolume = "52998224725";

        private const string NomeEquipe = "Equipe Plataforma Volume";
        private const string NomeAtendente = "Atendente Volume";
        private const string NomeCliente = "Cliente Volume";
        private const string NomeOperadora = "Operadora Volume";
        private const string NomeLocadoraPadrao = "Locadora Volume ";
        private const string NomeLocadoraExcluida = "Locadora Volume Excluida";
        private const string NomeCategoria = "Categoria Volume";
        private const string PrefixoChassi = "9BWZZZ377VT";
        private const string RenavamDeTeste = "12345678901";
        private const string MarcaDeTeste = "Fiat";
        private const string ModeloDeTeste = "Argo";
        private const string CorDeTeste = "Prata";
        private const string SufixoPlaca = "1Z01";
        private const string DataInicioHistorico = "2025-12-01";
        private const int AnoFabricacaoDeTeste = 2020;
        private const int AnoModeloDeTeste = 2021;
        private const int KmDeTeste = 30000;
        private const int HoraInicioDoDia = 6;
        private const int HoraRetiradaHistorica = 9;
        private const decimal ValorDiariaDeTeste = 150m;
        private const decimal ValorEstimadoDeTeste = 300m;
        private const decimal ValorCategoriaDeTeste = 150m;
        private const string CnpjOperadora = "00000000000001";
        private const long PrimeiroCnpjLocadora = 10;
        private const long CnpjLocadoraExcluida = 99;

        /// <summary>Ids da operadora (com a equipe AUTOVIA).</summary>
        public int IdOperadora { get; private set; }

        /// <summary>Id da locadora excluida (DisabledAt preenchido, com dados).</summary>
        public int IdLocadoraExcluida { get; private set; }

        /// <summary>Id do ADMINISTRADOR AUTOVIA da operadora (equipe da plataforma).</summary>
        public int IdEquipe { get; private set; }

        /// <summary>Ids das cinco locadoras ativas, na ordem A a E. A primeira (A) recebe os itens do dia.</summary>
        public List<int> IdsLocadoras { get; } = new List<int>();

        /// <summary>Monta o cenario de volume a partir do modelo e do relogio do cenario (hoje).</summary>
        public static async Task<CenarioVolumeConsultaPlataforma> CriarAsync(CenarioPostgres cenario, DateTime hoje)
        {
            CenarioVolumeConsultaPlataforma volume = new CenarioVolumeConsultaPlataforma();
            ISenhaHasher hasher = cenario.Fabrica.Services.GetRequiredService<ISenhaHasher>();
            string senhaHash = Semente.HashSenha(hasher);
            List<Veiculo> veiculos = new List<Veiculo>();
            List<Locacao> locacoes = new List<Locacao>();
            List<int> idsClientes = new List<int>();
            List<int> idsFuncionarios = new List<int>();
            List<int> idsVeiculosPorLocadora = new List<int>();

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                int idCategoria = await Semente.CategoriaAsync(db, NomeCategoria, ValorCategoriaDeTeste, hoje);

                volume.IdOperadora = await Semente.EmpresaAsync(db, CnpjOperadora, NomeOperadora, hoje);
                Empresa operadora = await db.Empresas.SingleAsync(x => x.IdEmpresa == volume.IdOperadora);
                operadora.Operadora = true;
                await db.SaveChangesAsync();

                for (int i = 0; i < QuantidadeLocadoras; i++)
                {
                    int idLocadora = await Semente.EmpresaAsync(db, CnpjDaLocadora(i), NomeLocadoraPadrao + (char)('A' + i), hoje);
                    volume.IdsLocadoras.Add(idLocadora);
                }

                volume.IdLocadoraExcluida = await Semente.EmpresaAsync(db, CnpjDaLocadoraExcluida(), NomeLocadoraExcluida, hoje);
                Empresa excluida = await db.Empresas.IgnoreQueryFilters().SingleAsync(x => x.IdEmpresa == volume.IdLocadoraExcluida);
                excluida.DisabledAt = hoje;
                await db.SaveChangesAsync();

                volume.IdEquipe = await Semente.FuncionarioAsync(db, volume.IdOperadora, CargoFuncionario.ADMINISTRADOR, CpfEquipe, NomeEquipe, senhaHash, hoje);

                List<int> todasAsEmpresas = new List<int>(volume.IdsLocadoras);
                todasAsEmpresas.Add(volume.IdLocadoraExcluida);
                todasAsEmpresas.Add(volume.IdOperadora);

                foreach (int idEmpresa in todasAsEmpresas)
                {
                    idsFuncionarios.Add(await Semente.FuncionarioAsync(db, idEmpresa, CargoFuncionario.ATENDENTE, CpfAtendenteVolume, NomeAtendente, senhaHash, hoje));
                    idsClientes.Add(await Semente.ClienteAprovadoAsync(db, idEmpresa, CpfClienteVolume, NomeCliente, senhaHash, hoje));
                }

                int numeroDaPlaca = 0;

                foreach (int idEmpresa in todasAsEmpresas)
                {
                    int quantidade = idEmpresa == volume.IdOperadora || idEmpresa == volume.IdLocadoraExcluida ? 3 : VeiculosPorLocadora;

                    for (int v = 0; v < quantidade; v++)
                    {
                        veiculos.Add(NovoVeiculo(idEmpresa, idCategoria, PlacaDe(numeroDaPlaca), hoje));
                        numeroDaPlaca++;
                    }
                }

                db.Veiculos.AddRange(veiculos);
                await db.SaveChangesAsync();

                for (int i = 0; i < todasAsEmpresas.Count; i++)
                {
                    int idEmpresa = todasAsEmpresas[i];
                    int idCliente = idsClientes[i];
                    int idFuncionario = idsFuncionarios[i];
                    List<Veiculo> desta = veiculos.Where(x => x.IdEmpresa == idEmpresa).ToList();
                    int quantidadeLocacoes = idEmpresa == volume.IdOperadora || idEmpresa == volume.IdLocadoraExcluida ? 3 : LocacoesPorLocadoraPorMes * MesesDeHistorico;

                    for (int k = 0; k < quantidadeLocacoes; k++)
                    {
                        DateTime retirada = new DateTime(2025, 12, 1).AddMonths(k % MesesDeHistorico).AddDays(k % 27).AddHours(HoraRetiradaHistorica + k % 6);
                        locacoes.Add(NovaLocacao(desta[k % desta.Count].IdVeiculo, idCliente, idFuncionario, retirada, retirada.AddDays(2), StatusLocacao.EM_ANDAMENTO, hoje));
                    }
                }

                // Itens do dia na locadora A: 210 reservas com retirada hoje e 210 locacoes com devolucao prevista hoje.
                int idClienteA = idsClientes[0];
                int idFuncionarioA = idsFuncionarios[0];
                List<Veiculo> veiculosA = veiculos.Where(x => x.IdEmpresa == volume.IdsLocadoras[0]).ToList();
                List<Reserva> reservasDoDia = new List<Reserva>();

                for (int i = 0; i < ItensDoDiaPorLista; i++)
                {
                    DateTime retiradaPrevista = hoje.Date.AddHours(HoraInicioDoDia).AddSeconds(i);
                    reservasDoDia.Add(NovaReserva(veiculosA[i % veiculosA.Count].IdVeiculo, idClienteA, retiradaPrevista, hoje));
                    DateTime devolucaoPrevista = hoje.Date.AddHours(HoraInicioDoDia).AddSeconds(i);
                    locacoes.Add(NovaLocacao(veiculosA[i % veiculosA.Count].IdVeiculo, idClienteA, idFuncionarioA, hoje.Date.AddDays(-1).AddHours(HoraRetiradaHistorica), devolucaoPrevista, StatusLocacao.EM_ANDAMENTO, hoje));
                }

                db.Reservas.AddRange(reservasDoDia);
                db.Locacoes.AddRange(locacoes);
                await db.SaveChangesAsync();

                List<Pagamento> pagamentos = new List<Pagamento>();
                int contador = 0;

                foreach (Locacao locacao in locacoes)
                {
                    contador++;
                    bool emAtraso = contador % IntervaloPagamentoEmAtraso == 0;
                    DateOnly vencimento = DateOnly.FromDateTime(locacao.DataRetirada);

                    pagamentos.Add(new Pagamento
                    {
                        IdLocacao = locacao.IdLocacao,
                        Tipo = TipoPagamento.DIARIA,
                        Valor = ValorDiariaDeTeste,
                        DataVencimento = vencimento,
                        DataPagamento = emAtraso ? (DateOnly?)null : vencimento,
                        Status = emAtraso ? StatusPagamento.PENDENTE : StatusPagamento.PAGO,
                        CreatedAt = hoje,
                        UpdatedAt = hoje
                    });
                }

                db.Pagamentos.AddRange(pagamentos);
                await db.SaveChangesAsync();
            }

            await PromocaoAutovia.PromoverAsync(cenario, volume.IdEquipe);

            return volume;
        }

        private static string CnpjDaLocadora(int indice)
        {
            return (PrimeiroCnpjLocadora + indice).ToString("D14");
        }

        private static string CnpjDaLocadoraExcluida()
        {
            return CnpjLocadoraExcluida.ToString("D14");
        }

        /// <summary>Placa de 7 caracteres, unica para o numero (3 letras, digito, letra e dois digitos, no formato do Semente).</summary>
        private static string PlacaDe(int numero)
        {
            char primeira = (char)('A' + numero / 676 % 26);
            char segunda = (char)('A' + numero / 26 % 26);
            char terceira = (char)('A' + numero % 26);

            return new string(new char[] { primeira, segunda, terceira }) + SufixoPlaca;
        }

        private static Veiculo NovoVeiculo(int idEmpresa, int idCategoria, string placa, DateTime agora)
        {
            return new Veiculo
            {
                IdCategoria = idCategoria,
                IdEmpresa = idEmpresa,
                Placa = placa,
                Chassi = PrefixoChassi + placa.Substring(0, 6),
                Renavam = RenavamDeTeste,
                Marca = MarcaDeTeste,
                Modelo = ModeloDeTeste,
                AnoFabricacao = AnoFabricacaoDeTeste,
                AnoModelo = AnoModeloDeTeste,
                Cor = CorDeTeste,
                KmAtual = KmDeTeste,
                ValorDiaria = ValorDiariaDeTeste,
                ValorVenda = null,
                Status = StatusVeiculo.DISPONIVEL,
                CreatedAt = agora,
                UpdatedAt = agora
            };
        }

        private static Locacao NovaLocacao(int idVeiculo, int idCliente, int idFuncionario, DateTime retirada, DateTime devolucaoPrevista, StatusLocacao status, DateTime agora)
        {
            return new Locacao
            {
                IdVeiculo = idVeiculo,
                IdCliente = idCliente,
                IdFuncionario = idFuncionario,
                DataRetirada = retirada,
                DataDevolucaoPrevista = devolucaoPrevista,
                KmSaida = KmDeTeste,
                ValorDiaria = ValorDiariaDeTeste,
                ValorCaucao = 0m,
                Status = status,
                CreatedAt = agora,
                UpdatedAt = agora
            };
        }

        private static Reserva NovaReserva(int idVeiculo, int idCliente, DateTime retiradaPrevista, DateTime agora)
        {
            return new Reserva
            {
                IdCliente = idCliente,
                IdVeiculo = idVeiculo,
                DataReserva = agora.AddHours(-2),
                DataRetiradaPrevista = retiradaPrevista,
                DataDevolucaoPrevista = retiradaPrevista.AddDays(2),
                ValorEstimado = ValorEstimadoDeTeste,
                Status = StatusReserva.ATIVA,
                CreatedAt = agora,
                UpdatedAt = agora
            };
        }
    }
}
