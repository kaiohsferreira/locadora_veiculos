using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Core.ServicesInterface;
using AutoVia.Helpers;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Linq.Expressions;
using System.Threading.Tasks;

namespace AutoVia.Infrastructure.Repositories
{
    /// <summary>
    /// Persistencia das vendas de seminovos e das propostas de compra da area da plataforma (consulta do administrador geral, so
    /// leitura). Vendas e propostas de todas as locadoras, menos a operadora, com registro e locadora ativos. Duas bases privadas
    /// (uma por entidade) sao as unicas que deixam o filtro de locadora de fora; cada uma filtra a operadora, a locadora sem
    /// exclusao logica e o registro sem exclusao logica. Os metodos publicos so filtram, ordenam e projetam: a projecao para o
    /// tipo fechado da linha acontece no banco, sem entidade, sem cliente, vendedor ou pagamento, e sem nota fiscal. A ordem tem
    /// desempate pelo id.
    /// </summary>
    public class PlataformaVendaRepository : IPlataformaVendaRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public PlataformaVendaRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        /// <summary>Quantas vendas atendem a consulta (total real, sem o corte de pagina).</summary>
        public async Task<int> ContarVendasAsync(PlataformaVendaConsulta consulta)
        {
            try
            {
                int total = await AplicarFiltroVendas(ConsultaVendasParaPlataforma(), consulta, true).CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaVendas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Pagina das vendas, por data da venda decrescente e id decrescente.</summary>
        public async Task<List<PlataformaVendaLinha>> ListarVendasAsync(PlataformaVendaConsulta consulta)
        {
            try
            {
                List<PlataformaVendaLinha> linhas = await AplicarFiltroVendas(ConsultaVendasParaPlataforma(), consulta, true)
                    .OrderByDescending(x => x.DataVenda)
                    .ThenByDescending(x => x.IdVenda)
                    .Skip(consulta.Deslocamento)
                    .Take(consulta.Quantidade)
                    .Select(ProjetarVendaLinha())
                    .ToListAsync();

                return linhas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaVendas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe de uma venda (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        public async Task<PlataformaVendaDetalheLinha?> ObterVendaAsync(int idVenda)
        {
            try
            {
                PlataformaVendaDetalheLinha? linha = await ConsultaVendasParaPlataforma()
                    .Where(x => x.IdVenda == idVenda)
                    .Select(ProjetarVendaDetalhe())
                    .FirstOrDefaultAsync();

                return linha;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaVenda, GetType().ToString());
                throw;
            }
        }

        /// <summary>Quantas vendas ha por estagio da documentacao, com a consulta sem o filtro de estagio. Devolve todas as chaves, com zero quando nao ha registro.</summary>
        public async Task<Dictionary<StatusDocumentacaoVenda, int>> ContarVendasPorEstagioAsync(PlataformaVendaConsulta consulta)
        {
            try
            {
                List<KeyValuePair<StatusDocumentacaoVenda, int>> linhas = await AplicarFiltroVendas(ConsultaVendasParaPlataforma(), consulta, false)
                    .GroupBy(x => x.StatusDocumentacao)
                    .Select(grupo => new KeyValuePair<StatusDocumentacaoVenda, int>(grupo.Key, grupo.Count()))
                    .ToListAsync();

                Dictionary<StatusDocumentacaoVenda, int> contagens = new Dictionary<StatusDocumentacaoVenda, int>();

                foreach (StatusDocumentacaoVenda estagio in Enum.GetValues<StatusDocumentacaoVenda>())
                {
                    contagens[estagio] = 0;
                }

                foreach (KeyValuePair<StatusDocumentacaoVenda, int> par in linhas)
                {
                    contagens[par.Key] = par.Value;
                }

                return contagens;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaVendas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Quantas propostas atendem a consulta (total real, sem o corte de pagina).</summary>
        public async Task<int> ContarPropostasAsync(PlataformaPropostaConsulta consulta)
        {
            try
            {
                int total = await AplicarFiltroPropostas(ConsultaPropostasParaPlataforma(), consulta, true).CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaPropostas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Pagina das propostas, por data de criacao decrescente e id decrescente.</summary>
        public async Task<List<PlataformaPropostaLinha>> ListarPropostasAsync(PlataformaPropostaConsulta consulta)
        {
            try
            {
                List<PlataformaPropostaLinha> linhas = await AplicarFiltroPropostas(ConsultaPropostasParaPlataforma(), consulta, true)
                    .OrderByDescending(x => x.CreatedAt)
                    .ThenByDescending(x => x.IdPropostaCompra)
                    .Skip(consulta.Deslocamento)
                    .Take(consulta.Quantidade)
                    .Select(ProjetarPropostaLinha())
                    .ToListAsync();

                return linhas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaPropostas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe de uma proposta (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        public async Task<PlataformaPropostaDetalheLinha?> ObterPropostaAsync(int idProposta)
        {
            try
            {
                PlataformaPropostaDetalheLinha? linha = await ConsultaPropostasParaPlataforma()
                    .Where(x => x.IdPropostaCompra == idProposta)
                    .Select(ProjetarPropostaDetalhe())
                    .FirstOrDefaultAsync();

                return linha;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaProposta, GetType().ToString());
                throw;
            }
        }

        /// <summary>Quantas propostas ha por situacao, com a consulta sem o filtro de situacao. Devolve todas as quatro chaves, com zero quando nao ha registro.</summary>
        public async Task<Dictionary<StatusPropostaCompra, int>> ContarPropostasPorSituacaoAsync(PlataformaPropostaConsulta consulta)
        {
            try
            {
                List<KeyValuePair<StatusPropostaCompra, int>> linhas = await AplicarFiltroPropostas(ConsultaPropostasParaPlataforma(), consulta, false)
                    .GroupBy(x => x.Status)
                    .Select(grupo => new KeyValuePair<StatusPropostaCompra, int>(grupo.Key, grupo.Count()))
                    .ToListAsync();

                Dictionary<StatusPropostaCompra, int> contagens = new Dictionary<StatusPropostaCompra, int>();

                foreach (StatusPropostaCompra situacao in Enum.GetValues<StatusPropostaCompra>())
                {
                    contagens[situacao] = 0;
                }

                foreach (KeyValuePair<StatusPropostaCompra, int> par in linhas)
                {
                    contagens[par.Key] = par.Value;
                }

                return contagens;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaPropostas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base privada das vendas: operadora fora, locadora e registro sem exclusao logica. Unico bypass de escopo desta base.</summary>
        private IQueryable<Venda> ConsultaVendasParaPlataforma()
        {
            try
            {
                IQueryable<Venda> consulta = _db.Vendas
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null && x.Veiculo.Empresa.Operadora == false && x.Veiculo.Empresa.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaVendas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base privada das propostas: operadora fora, locadora e registro sem exclusao logica. Unico bypass de escopo desta base.</summary>
        private IQueryable<PropostaCompra> ConsultaPropostasParaPlataforma()
        {
            try
            {
                IQueryable<PropostaCompra> consulta = _db.PropostasCompra
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null && x.Veiculo.Empresa.Operadora == false && x.Veiculo.Empresa.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaPropostas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Filtro das vendas (locadora, estagio opcional, forma e periodo pela data da venda, dia inteiro incluso). A mesma funcao serve a lista, ao total e a contagem por estagio.</summary>
        private static IQueryable<Venda> AplicarFiltroVendas(IQueryable<Venda> consulta, PlataformaVendaConsulta filtro, bool incluirEstagio)
        {
            IQueryable<Venda> filtrada = consulta;

            if (filtro.IdLocadora.HasValue)
            {
                int idLocadora = filtro.IdLocadora.Value;

                filtrada = filtrada.Where(x => x.Veiculo.IdEmpresa == idLocadora);
            }

            if (incluirEstagio && filtro.Estagio.HasValue)
            {
                StatusDocumentacaoVenda estagio = filtro.Estagio.Value;

                filtrada = filtrada.Where(x => x.StatusDocumentacao == estagio);
            }

            if (filtro.Forma.HasValue)
            {
                FormaPagamentoVenda forma = filtro.Forma.Value;

                filtrada = filtrada.Where(x => x.FormaPagamento == forma);
            }

            if (filtro.De.HasValue && filtro.Ate.HasValue)
            {
                DateOnly inicio = filtro.De.Value;
                DateOnly fim = filtro.Ate.Value;

                filtrada = filtrada.Where(x => x.DataVenda >= inicio && x.DataVenda <= fim);
            }

            return filtrada;
        }

        /// <summary>Filtro das propostas (locadora, situacao opcional e periodo pela data de criacao: de 00:00 ate o fim do dia final). A mesma funcao serve a lista, ao total e a contagem por situacao.</summary>
        private static IQueryable<PropostaCompra> AplicarFiltroPropostas(IQueryable<PropostaCompra> consulta, PlataformaPropostaConsulta filtro, bool incluirSituacao)
        {
            IQueryable<PropostaCompra> filtrada = consulta;

            if (filtro.IdLocadora.HasValue)
            {
                int idLocadora = filtro.IdLocadora.Value;

                filtrada = filtrada.Where(x => x.Veiculo.IdEmpresa == idLocadora);
            }

            if (incluirSituacao && filtro.Situacao.HasValue)
            {
                StatusPropostaCompra situacao = filtro.Situacao.Value;

                filtrada = filtrada.Where(x => x.Status == situacao);
            }

            if (filtro.De.HasValue && filtro.Ate.HasValue)
            {
                DateTime inicio = filtro.De.Value.ToDateTime(TimeOnly.MinValue);
                DateTime fimExclusivo = filtro.Ate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

                filtrada = filtrada.Where(x => x.CreatedAt >= inicio && x.CreatedAt < fimExclusivo);
            }

            return filtrada;
        }

        /// <summary>Projecao da linha da venda no banco (tipo fechado da lista: sem placa, sem cliente, sem nota fiscal, sem pagamento).</summary>
        private static Expression<Func<Venda, PlataformaVendaLinha>> ProjetarVendaLinha()
        {
            return x => new PlataformaVendaLinha
            {
                IdLocadora = x.Veiculo.IdEmpresa,
                NomeLocadora = x.Veiculo.Empresa.NomeFantasia,
                CidadeLocadora = x.Veiculo.Empresa.Cidade,
                UfLocadora = x.Veiculo.Empresa.Uf,
                LocadoraDesativada = !x.Veiculo.Empresa.Ativo,
                MarcaVeiculo = x.Veiculo.Marca,
                ModeloVeiculo = x.Veiculo.Modelo,
                IdVenda = x.IdVenda,
                AnoModelo = x.Veiculo.AnoModelo,
                DataVenda = x.DataVenda,
                FormaPagamento = x.FormaPagamento,
                StatusDocumentacao = x.StatusDocumentacao,
                ValorVenda = x.ValorVenda
            };
        }

        /// <summary>Projecao do detalhe da venda no banco: a linha mais cor, placa e a situacao atual do veiculo (a placa so existe no detalhe).</summary>
        private static Expression<Func<Venda, PlataformaVendaDetalheLinha>> ProjetarVendaDetalhe()
        {
            return x => new PlataformaVendaDetalheLinha
            {
                IdLocadora = x.Veiculo.IdEmpresa,
                NomeLocadora = x.Veiculo.Empresa.NomeFantasia,
                CidadeLocadora = x.Veiculo.Empresa.Cidade,
                UfLocadora = x.Veiculo.Empresa.Uf,
                LocadoraDesativada = !x.Veiculo.Empresa.Ativo,
                MarcaVeiculo = x.Veiculo.Marca,
                ModeloVeiculo = x.Veiculo.Modelo,
                IdVenda = x.IdVenda,
                AnoModelo = x.Veiculo.AnoModelo,
                DataVenda = x.DataVenda,
                FormaPagamento = x.FormaPagamento,
                StatusDocumentacao = x.StatusDocumentacao,
                ValorVenda = x.ValorVenda,
                Placa = x.Veiculo.Placa,
                Cor = x.Veiculo.Cor,
                StatusVeiculo = x.Veiculo.Status
            };
        }

        /// <summary>Projecao da linha da proposta no banco (tipo fechado da lista: sem placa, sem cliente, sem vendedor, sem pagamento).</summary>
        private static Expression<Func<PropostaCompra, PlataformaPropostaLinha>> ProjetarPropostaLinha()
        {
            return x => new PlataformaPropostaLinha
            {
                IdLocadora = x.Veiculo.IdEmpresa,
                NomeLocadora = x.Veiculo.Empresa.NomeFantasia,
                CidadeLocadora = x.Veiculo.Empresa.Cidade,
                UfLocadora = x.Veiculo.Empresa.Uf,
                LocadoraDesativada = !x.Veiculo.Empresa.Ativo,
                MarcaVeiculo = x.Veiculo.Marca,
                ModeloVeiculo = x.Veiculo.Modelo,
                IdPropostaCompra = x.IdPropostaCompra,
                AnoModelo = x.Veiculo.AnoModelo,
                DataProposta = x.CreatedAt,
                Situacao = x.Status,
                ValorVenda = x.ValorVenda,
                ValorEntrada = x.ValorEntrada,
                NumeroParcelas = x.NumeroParcelas,
                ValorParcela = x.ValorParcela
            };
        }

        /// <summary>Projecao do detalhe da proposta no banco: a linha mais placa, cor, valor da ultima parcela e a situacao atual do veiculo.</summary>
        private static Expression<Func<PropostaCompra, PlataformaPropostaDetalheLinha>> ProjetarPropostaDetalhe()
        {
            return x => new PlataformaPropostaDetalheLinha
            {
                IdLocadora = x.Veiculo.IdEmpresa,
                NomeLocadora = x.Veiculo.Empresa.NomeFantasia,
                CidadeLocadora = x.Veiculo.Empresa.Cidade,
                UfLocadora = x.Veiculo.Empresa.Uf,
                LocadoraDesativada = !x.Veiculo.Empresa.Ativo,
                MarcaVeiculo = x.Veiculo.Marca,
                ModeloVeiculo = x.Veiculo.Modelo,
                IdPropostaCompra = x.IdPropostaCompra,
                AnoModelo = x.Veiculo.AnoModelo,
                DataProposta = x.CreatedAt,
                Situacao = x.Status,
                ValorVenda = x.ValorVenda,
                ValorEntrada = x.ValorEntrada,
                NumeroParcelas = x.NumeroParcelas,
                ValorParcela = x.ValorParcela,
                Placa = x.Veiculo.Placa,
                Cor = x.Veiculo.Cor,
                ValorUltimaParcela = x.ValorUltimaParcela,
                StatusVeiculo = x.Veiculo.Status
            };
        }
    }
}
