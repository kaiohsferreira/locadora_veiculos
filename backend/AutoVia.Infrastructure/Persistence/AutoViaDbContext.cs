using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Integrations.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Conventions;
using System;
using System.Threading;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Persistence
{
    /// <summary>
    /// Contexto unico do banco da AutoVia: as 14 tabelas de negocio (Apendice A),
    /// a tabela redefinicao_senha (desvio de 12/11/2026, RF-49), a tabela empresa (multi-locadora,
    /// T-BE-03a), a tabela sinistro_historico (desvio aprovado por Kaio em 16/11/2026, P9-INT-01)
    /// e as 2 tabelas da biblioteca de integracoes (Apendice B).
    ///
    /// O esquema nasce daqui (code-first). Cada entidade tem a sua classe
    /// IEntityTypeConfiguration em Persistence/Configurations, aplicada por
    /// ApplyConfigurationsFromAssembly. O isolamento por locadora e o filtro global
    /// nomeado "Empresa" (EscopoEmpresa.cs), que le IdEmpresaContexto deste contexto.
    /// </summary>
    public partial class AutoViaDbContext : DbContext
    {
        private readonly IContextoEmpresa _contextoEmpresa;

        public AutoViaDbContext(DbContextOptions<AutoViaDbContext> options, IContextoEmpresa contextoEmpresa)
            : base(options)
        {
            _contextoEmpresa = contextoEmpresa;
        }

        /// <summary>Id da empresa do contexto da requisicao (0 = sem contexto: o filtro "Empresa" nao devolve nada).</summary>
        public int IdEmpresaContexto
        {
            get
            {
                return _contextoEmpresa.IdEmpresa;
            }
        }

        /// <summary>Id do cliente do contexto da requisicao (0 = sem cliente). Lido pelo filtro "Empresa" do vinculo cliente x locadora.</summary>
        public int IdClienteContexto
        {
            get
            {
                return _contextoEmpresa.IdCliente;
            }
        }

        /// <summary>Verdadeiro quando a consulta da plataforma esta em modo visao: nenhuma gravacao passa por este contexto.</summary>
        public bool VisaoPlataformaAtiva
        {
            get
            {
                return _contextoEmpresa.VisaoPlataforma;
            }
        }

        /// <summary>Locadora escolhida na visao da plataforma; nulo quando a visao e de todas as locadoras.</summary>
        public int? IdLocadoraVisaoPlataforma
        {
            get
            {
                return _contextoEmpresa.IdLocadoraConsulta;
            }
        }

        // --- Locadora (multi-locadora, T-BE-03a): empresa cadastrada na plataforma ---
        public DbSet<Empresa> Empresas { get; set; } = null!;

        // --- Cadastros basicos ---
        public DbSet<Cliente> Clientes { get; set; } = null!;
        public DbSet<Funcionario> Funcionarios { get; set; } = null!;
        public DbSet<Categoria> Categorias { get; set; } = null!;

        // --- Aprovacao do cadastro do cliente por locadora (cliente_locadora, T-BE-05) ---
        public DbSet<ClienteLocadora> ClientesLocadoras { get; set; } = null!;

        /// <summary>Documentos do cliente (cliente_documento, RF-08; desvio aprovado por Kaio em 19/11/2026). Global: sem filtro "Empresa".</summary>
        public DbSet<ClienteDocumento> ClientesDocumentos { get; set; } = null!;

        // --- Acesso: recuperacao de senha (RF-49) ---
        public DbSet<RedefinicaoSenha> RedefinicaoSenhas { get; set; } = null!;

        // --- Frota ---
        public DbSet<Veiculo> Veiculos { get; set; } = null!;

        /// <summary>Fotos do veiculo (veiculo_foto, desvio aprovado por Kaio em 16/11/2026). Filtro "Empresa" pelo Veiculo.</summary>
        public DbSet<VeiculoFoto> VeiculoFotos { get; set; } = null!;

        // --- Reserva e locacao ---
        public DbSet<Reserva> Reservas { get; set; } = null!;
        public DbSet<Locacao> Locacoes { get; set; } = null!;
        public DbSet<Vistoria> Vistorias { get; set; } = null!;
        public DbSet<Avaria> Avarias { get; set; } = null!;
        public DbSet<CobrancaExtra> CobrancasExtras { get; set; } = null!;
        public DbSet<ConfiguracaoCobrancaExtra> ConfiguracoesCobrancasExtras { get; set; } = null!;
        public DbSet<ApuracaoCobrancaExtra> ApuracoesCobrancasExtras { get; set; } = null!;

        /// <summary>Contrato digital da locacao (contrato_locacao, desvio D10 do contrato-locacao v5). Filtro "Empresa" pela Locacao.</summary>
        public DbSet<ContratoLocacao> ContratosLocacao { get; set; } = null!;

        // --- Venda e pagamentos ---
        public DbSet<Venda> Vendas { get; set; } = null!;

        /// <summary>Propostas de compra de seminovos (proposta_compra, P6-BE-02, desvio aprovado por Kaio em 21/11/2026). Filtro "Empresa" pelo Veiculo.</summary>
        public DbSet<PropostaCompra> PropostasCompra { get; set; } = null!;
        public DbSet<Pagamento> Pagamentos { get; set; } = null!;

        // --- Manutencao, seguros e sinistros ---
        public DbSet<Manutencao> Manutencoes { get; set; } = null!;
        public DbSet<Seguro> Seguros { get; set; } = null!;
        public DbSet<Sinistro> Sinistros { get; set; } = null!;

        /// <summary>Linha do tempo do sinistro (RF-43). Desvio aprovado por Kaio em 16/11/2026 (registro original de 13/11/2026).</summary>
        public DbSet<SinistroHistorico> SinistroHistoricos { get; set; } = null!;

        // --- Biblioteca de integracoes ---
        public DbSet<Integration> Integrations { get; set; } = null!;
        public DbSet<IntegrationSetting> IntegrationSettings { get; set; } = null!;

        /// <summary>Grava as alteracoes do contexto. Com a visao da plataforma ligada, lanca InvalidOperationException antes de qualquer escrita.</summary>
        public override int SaveChanges()
        {
            VerificarGravacaoPermitida();

            return base.SaveChanges();
        }

        /// <summary>Grava as alteracoes do contexto. Com a visao da plataforma ligada, lanca InvalidOperationException antes de qualquer escrita.</summary>
        public override int SaveChanges(bool acceptAllChangesOnSuccess)
        {
            VerificarGravacaoPermitida();

            return base.SaveChanges(acceptAllChangesOnSuccess);
        }

        /// <summary>Grava as alteracoes do contexto de forma assincrona. Com a visao da plataforma ligada, lanca InvalidOperationException antes de qualquer escrita.</summary>
        public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            VerificarGravacaoPermitida();

            return base.SaveChangesAsync(cancellationToken);
        }

        /// <summary>Grava as alteracoes do contexto de forma assincrona. Com a visao da plataforma ligada, lanca InvalidOperationException antes de qualquer escrita.</summary>
        public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
        {
            VerificarGravacaoPermitida();

            return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
        }

        /// <summary>Barreira da visao da plataforma: a equipe so le. Qualquer gravacao com o modo ligado lanca antes de tocar no banco.</summary>
        private void VerificarGravacaoPermitida()
        {
            if (VisaoPlataformaAtiva)
            {
                throw new InvalidOperationException(ConstantsMessage.ErroGravacaoVisaoPlataforma);
            }
        }

        protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
        {
            // Por convencao o EF cria um indice para TODA chave estrangeira
            // (IX_reserva_id_veiculo, IX_vistoria_id_funcionario...). A
            // especificacao define exatamente quais indices existem, entao a
            // convencao sai e cada indice e declarado na configuracao da entidade.
            configurationBuilder.Conventions.Remove(typeof(ForeignKeyIndexConvention));
        }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            // A especificacao usa SERIAL. Sem isto o Npgsql geraria
            // "GENERATED BY DEFAULT AS IDENTITY", que e outro tipo de coluna.
            modelBuilder.UseSerialColumns();

            modelBuilder.ApplyConfigurationsFromAssembly(typeof(AutoViaDbContext).Assembly);

            // Isolamento por locadora: filtro global nomeado "Empresa" (ver EscopoEmpresa.cs).
            AplicarEscopoEmpresa(modelBuilder);
        }
    }
}
