using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;

namespace AutoVia.Infrastructure.Persistence
{
    /// <summary>
    /// Isolamento por locadora (multi-locadora, T-BE-03b): o filtro global nomeado "Empresa" e
    /// registrado UMA vez, pelo AutoViaDbContext.OnModelCreating (metodo abaixo). Caminhos: Veiculo e
    /// Funcionario e ConfiguracaoCobrancaExtra pela propria coluna id_empresa; Reserva, Locacao, Venda, PropostaCompra, Manutencao, Seguro e
    /// Sinistro pelo Veiculo; SinistroHistorico pelo Sinistro; VeiculoFoto pelo Veiculo; Vistoria, CobrancaExtra e ApuracaoCobrancaExtra pela Locacao; Avaria pela Vistoria; Pagamento
    /// pela Locacao ou pela Venda; ClienteLocadora pelo proprio id_empresa OU pelo id_cliente do contexto.
    /// Fail-closed: sem contexto de empresa (id 0) nada volta.
    /// Globais sem filtro: Cliente, ClienteDocumento (documentos do cliente, RF-08), Categoria, RedefinicaoSenha, Integration*, Empresa.
    /// Lista fechada de quem pode desligar o filtro "Empresa" (bypass nomeado, por metodo, conferida pela guarda de testes),
    /// e o motivo de cada um: autenticacao (login, sessao e administrador inicial, antes de haver contexto); redefinicao de
    /// senha (titular do link, sem contexto); unicidade do veiculo (placa, chassi e renavam na plataforma inteira); CPF na
    /// plataforma (cadastro publico de locadora e inclusao de funcionario); reservas do proprio cliente (posse pelo cliente do
    /// contexto); propostas de compra do proprio cliente (posse pelo cliente do contexto, P6-BE-02); conflito de periodo (reservas do veiculo, para a checagem de sobreposicao); veiculo de locadora ativa para
    /// reserva; trava do veiculo e da locacao (bloqueio de linha FOR UPDATE, sem leitura de dados fora do filtro); busca publica
    /// de disponiveis e catalogo publico de seminovos (so locadoras ativas e nao desativadas); consulta base das cobrancas do
    /// proprio cliente (posse pelo cliente do contexto, sem filtro de locadora) e trava de baixa de pagamento (bloqueio de
    /// linha FOR UPDATE, com o filtro de locadora ligado); trava da baixa automatica por aviso do Mercado Pago
    /// (PagamentoRepository.ConsultaTravaPagamentoDoAviso, aviso assinado e conferido no provedor, sem locadora no contexto,
    /// P7-BE-03); trava da locacao na vistoria de saida (bloqueio de linha FOR UPDATE da locacao,
    /// pela conexao crua do contexto, com consulta sob o filtro antes e depois da trava); locks parametrizados de empresa e locacao
    /// das cobrancas extras (conexao crua, com o escopo validado antes da trava); contagem de veiculos ativos por categoria, de
    /// todas as locadoras, para o administrador da operadora (CategoriaRepository: ConsultaVeiculosAtivosDaCategoria e
    /// ConsultaVeiculosAtivosPorCategoria, so numeros, sem coluna de veiculo, locadora ou cliente), e as cinco bases privadas de
    /// contagem entre locadoras da area da plataforma (PlataformaLocadoraRepository: veiculos, funcionarios, vinculos aprovados,
    /// locacoes e reservas em andamento; so numeros e ids internos de funcionario para invalidar a sessao); as bases privadas da area
    /// de alugueis da plataforma (PlataformaAluguelRepository: ConsultaReservasParaPlataforma e ConsultaLocacoesParaPlataforma, com a
    /// projecao no banco e sem dado de pessoa) e da area de vendas (PlataformaVendaRepository: ConsultaVendasParaPlataforma e
    /// ConsultaPropostasParaPlataforma, sem nota fiscal nem pagamento); a consulta de funcionarios
    /// da gestao da plataforma (PlataformaUsuarioRepository: ConsultaFuncionariosDaGestao, so colunas da lista e sem operadora nem
    /// locadora desativada); os vinculos dos clientes entre locadoras (PlataformaUsuarioRepository: ConsultaVinculosDosClientes, so
    /// contagem e ids); e a consulta das locacoes do cliente logado, que deixou de exigir locadora ativa (LocacaoRepository:
    /// ConsultaLocacoesDoClienteLogado, posse pelo cliente do contexto, locacao e locadora sem exclusao logica), e a
    /// base privada de veiculos da visao geral da plataforma (PlataformaVisaoGeralRepository:
    /// ConsultaVeiculosParaVisaoGeral, so a contagem por situacao, sem a operadora nem locadora com exclusao
    /// logica). Qualquer outro metodo que
    /// desligue o filtro reprova a guarda. Os metodos e a quantidade de cada simbolo estao em GuardaPorMetodoRepositoriosTests
    /// e em IsolamentoEmpresaGuardasTests.
    /// </summary>
    public partial class AutoViaDbContext
    {
        /// <summary>
        /// Registra o filtro "Empresa" nas 19 entidades que pertencem a uma locadora (ClienteLocadora tem a condicao dupla: locadora ou cliente; ContratoLocacao entra pela Locacao, contrato-locacao v5; PropostaCompra pelo Veiculo, P6-BE-02). As expressoes leem
        /// IdEmpresaContexto de ESTA instancia (this): o EF troca o this pelo contexto que executa a consulta,
        /// por isso o filtro nao pode capturar outra instancia nem uma variavel local.
        /// </summary>
        private void AplicarEscopoEmpresa(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Veiculo>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Funcionario>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Reserva>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Locacao>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Venda>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<PropostaCompra>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Manutencao>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Seguro>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Sinistro>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<SinistroHistorico>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Sinistro.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Vistoria>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Locacao.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<CobrancaExtra>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Locacao.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<ConfiguracaoCobrancaExtra>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<ApuracaoCobrancaExtra>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Locacao.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Avaria>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Vistoria.Locacao.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<ContratoLocacao>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Locacao.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<VeiculoFoto>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0 && x.Veiculo.IdEmpresa == IdEmpresaContexto);

            modelBuilder.Entity<Pagamento>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => IdEmpresaContexto > 0
                    && ((x.Locacao != null && x.Locacao.Veiculo.IdEmpresa == IdEmpresaContexto)
                        || (x.Venda != null && x.Venda.Veiculo.IdEmpresa == IdEmpresaContexto)));

            // Vinculo cliente x locadora: a locadora ve o seu par (id_empresa) e o cliente ve o seu (id_cliente).
            // Cada ramo so vale com o id do seu proprio contexto; sem nenhum dos dois, nada volta (fail-closed).
            modelBuilder.Entity<ClienteLocadora>().HasQueryFilter(
                ConstantsValues.NomeFiltroEmpresa,
                x => (IdEmpresaContexto > 0 && x.IdEmpresa == IdEmpresaContexto)
                    || (IdClienteContexto > 0 && x.IdCliente == IdClienteContexto));
        }
    }

    /// <summary>Extensoes do isolamento por locadora: bypass nomeado e restricao de catalogo.</summary>
    public static class EscopoEmpresa
    {
        /// <summary>
        /// Bypass nomeado: desliga SO o filtro "Empresa" desta consulta. Uso restrito aos metodos da lista fechada
        /// descrita na classe; qualquer outro uso reprova a guarda de testes. Na area do cliente, os dois caminhos
        /// com posse pelo cliente do contexto (sem locadora) sao ConsultaMeusPagamentos e ConsultaTravaPagamentoDoCliente.
        /// </summary>
        public static IQueryable<TEntidade> SemEscopoEmpresa<TEntidade>(this IQueryable<TEntidade> consulta)
            where TEntidade : class
        {
            List<string> filtrosIgnorados = new List<string> { ConstantsValues.NomeFiltroEmpresa };

            return consulta.IgnoreQueryFilters(filtrosIgnorados);
        }

        /// <summary>Restringe os veiculos as locadoras ativas (empresa ativa e nao desativada). Usado pelo catalogo publico.</summary>
        public static IQueryable<Veiculo> ApenasEmpresasAtivas(this IQueryable<Veiculo> consulta)
        {
            return consulta.Where(x => x.Empresa.Ativo && x.Empresa.DisabledAt == null);
        }
    }
}
