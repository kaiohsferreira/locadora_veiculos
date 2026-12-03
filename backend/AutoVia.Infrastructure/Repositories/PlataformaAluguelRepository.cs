using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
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
    /// Persistencia dos alugueis da area da plataforma (consulta do administrador geral, so leitura). Reservas e locacoes de todas
    /// as locadoras, menos a operadora, com registro e locadora ativos. Duas bases privadas (uma por entidade) sao as unicas que
    /// deixam o filtro de locadora de fora; cada uma filtra a operadora, a locadora sem exclusao logica e o registro sem exclusao
    /// logica. Os metodos publicos so filtram, ordenam e projetam: a projecao para o tipo fechado da linha acontece no banco, sem
    /// entidade, sem cliente, funcionario ou pagamento. A ordem tem desempate pelo id.
    /// </summary>
    public class PlataformaAluguelRepository : IPlataformaAluguelRepository
    {
        private readonly AutoViaDbContext _db;
        private readonly ILogService _logService;

        public PlataformaAluguelRepository(AutoViaDbContext db, ILogService logService)
        {
            _db = db;
            _logService = logService;
        }

        /// <summary>Quantas reservas atendem a consulta (total real, sem o corte de pagina).</summary>
        public async Task<int> ContarReservasAsync(PlataformaReservaConsulta consulta)
        {
            try
            {
                int total = await AplicarFiltroReservas(ConsultaReservasParaPlataforma(), consulta, true).CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaReservas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Pagina das reservas, por data da reserva decrescente e id decrescente.</summary>
        public async Task<List<PlataformaReservaLinha>> ListarReservasAsync(PlataformaReservaConsulta consulta)
        {
            try
            {
                List<PlataformaReservaLinha> linhas = await AplicarFiltroReservas(ConsultaReservasParaPlataforma(), consulta, true)
                    .OrderByDescending(x => x.DataReserva)
                    .ThenByDescending(x => x.IdReserva)
                    .Skip(consulta.Deslocamento)
                    .Take(consulta.Quantidade)
                    .Select(ProjetarReservaLinha())
                    .ToListAsync();

                return linhas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaReservas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe de uma reserva (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        public async Task<PlataformaReservaDetalheLinha?> ObterReservaAsync(int idReserva)
        {
            try
            {
                PlataformaReservaDetalheLinha? linha = await ConsultaReservasParaPlataforma()
                    .Where(x => x.IdReserva == idReserva)
                    .Select(ProjetarReservaDetalhe())
                    .FirstOrDefaultAsync();

                return linha;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaReserva, GetType().ToString());
                throw;
            }
        }

        /// <summary>Quantas reservas ha por situacao, com a janela e o periodo da consulta (a situacao da consulta nao entra no agrupamento). Devolve todas as chaves, com zero quando nao ha registro.</summary>
        public async Task<Dictionary<StatusReserva, int>> ContarReservasPorSituacaoAsync(PlataformaReservaConsulta consulta)
        {
            try
            {
                List<KeyValuePair<StatusReserva, int>> linhas = await AplicarFiltroReservas(ConsultaReservasParaPlataforma(), consulta, false)
                    .GroupBy(x => x.Status)
                    .Select(grupo => new KeyValuePair<StatusReserva, int>(grupo.Key, grupo.Count()))
                    .ToListAsync();

                Dictionary<StatusReserva, int> contagens = new Dictionary<StatusReserva, int>();

                foreach (StatusReserva situacao in Enum.GetValues<StatusReserva>())
                {
                    contagens[situacao] = 0;
                }

                foreach (KeyValuePair<StatusReserva, int> par in linhas)
                {
                    contagens[par.Key] = par.Value;
                }

                return contagens;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaReservas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Quantas locacoes atendem a consulta (total real, sem o corte de pagina).</summary>
        public async Task<int> ContarLocacoesAsync(PlataformaLocacaoConsulta consulta)
        {
            try
            {
                int total = await AplicarFiltroLocacoes(ConsultaLocacoesParaPlataforma(), consulta, true).CountAsync();

                return total;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Pagina das locacoes, por data de retirada decrescente e id decrescente.</summary>
        public async Task<List<PlataformaLocacaoLinha>> ListarLocacoesAsync(PlataformaLocacaoConsulta consulta)
        {
            try
            {
                List<PlataformaLocacaoLinha> linhas = await AplicarFiltroLocacoes(ConsultaLocacoesParaPlataforma(), consulta, true)
                    .OrderByDescending(x => x.DataRetirada)
                    .ThenByDescending(x => x.IdLocacao)
                    .Skip(consulta.Deslocamento)
                    .Take(consulta.Quantidade)
                    .Select(ProjetarLocacaoLinha())
                    .ToListAsync();

                return linhas;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Detalhe de uma locacao (nunca da operadora, nunca com exclusao logica). Nulo quando nao existe.</summary>
        public async Task<PlataformaLocacaoDetalheLinha?> ObterLocacaoAsync(int idLocacao)
        {
            try
            {
                PlataformaLocacaoDetalheLinha? linha = await ConsultaLocacoesParaPlataforma()
                    .Where(x => x.IdLocacao == idLocacao)
                    .Select(ProjetarLocacaoDetalhe())
                    .FirstOrDefaultAsync();

                return linha;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Locacao originada da reserva: a de maior id entre as de exclusao logica nula. Nulo quando a reserva nao tem locacao.</summary>
        public async Task<PlataformaLocacaoOriginadaLinha?> ObterLocacaoDaReservaAsync(int idReserva)
        {
            try
            {
                PlataformaLocacaoOriginadaLinha? linha = await ConsultaLocacoesParaPlataforma()
                    .Where(x => x.IdReserva == idReserva)
                    .OrderByDescending(x => x.IdLocacao)
                    .Select(ProjetarLocacaoOriginada())
                    .FirstOrDefaultAsync();

                return linha;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroConsultarPlataformaLocacao, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base privada das reservas: operadora fora, locadora e registro sem exclusao logica. Unico bypass de escopo desta base.</summary>
        private IQueryable<Reserva> ConsultaReservasParaPlataforma()
        {
            try
            {
                IQueryable<Reserva> consulta = _db.Reservas
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null && x.Veiculo.Empresa.Operadora == false && x.Veiculo.Empresa.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaReservas, GetType().ToString());
                throw;
            }
        }

        /// <summary>Base privada das locacoes: operadora fora, locadora e registro sem exclusao logica. Unico bypass de escopo desta base.</summary>
        private IQueryable<Locacao> ConsultaLocacoesParaPlataforma()
        {
            try
            {
                IQueryable<Locacao> consulta = _db.Locacoes
                    .AsNoTracking()
                    .SemEscopoEmpresa()
                    .Where(x => x.DisabledAt == null && x.Veiculo.Empresa.Operadora == false && x.Veiculo.Empresa.DisabledAt == null);

                return consulta;
            }
            catch (Exception ex)
            {
                _logService.Write(ex, ConstantsMessage.ErroListarPlataformaLocacoes, GetType().ToString());
                throw;
            }
        }

        /// <summary>Filtro das reservas (locadora, situacao opcional e periodo pela data da reserva). A mesma funcao serve a lista, ao total e a contagem por situacao.</summary>
        private static IQueryable<Reserva> AplicarFiltroReservas(IQueryable<Reserva> consulta, PlataformaReservaConsulta filtro, bool incluirSituacao)
        {
            IQueryable<Reserva> filtrada = consulta;

            if (filtro.IdLocadora.HasValue)
            {
                int idLocadora = filtro.IdLocadora.Value;

                filtrada = filtrada.Where(x => x.Veiculo.IdEmpresa == idLocadora);
            }

            if (incluirSituacao && filtro.Situacao.HasValue)
            {
                StatusReserva situacao = filtro.Situacao.Value;

                filtrada = filtrada.Where(x => x.Status == situacao);
            }

            if (filtro.De.HasValue && filtro.Ate.HasValue)
            {
                DateTime inicio = filtro.De.Value.ToDateTime(TimeOnly.MinValue);
                DateTime fimExclusivo = filtro.Ate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

                filtrada = filtrada.Where(x => x.DataReserva >= inicio && x.DataReserva < fimExclusivo);
            }

            return filtrada;
        }

        /// <summary>Filtro das locacoes (locadora, situacao opcional e periodo pela data da retirada). EM_ANDAMENTO inclui as atrasadas; ATRASADA usa o predicado da regra pronta, com o agora da consulta.</summary>
        private static IQueryable<Locacao> AplicarFiltroLocacoes(IQueryable<Locacao> consulta, PlataformaLocacaoConsulta filtro, bool incluirSituacao)
        {
            IQueryable<Locacao> filtrada = consulta;

            if (filtro.IdLocadora.HasValue)
            {
                int idLocadora = filtro.IdLocadora.Value;

                filtrada = filtrada.Where(x => x.Veiculo.IdEmpresa == idLocadora);
            }

            if (incluirSituacao && filtro.Situacao.HasValue)
            {
                StatusLocacao situacao = filtro.Situacao.Value;

                if (situacao == StatusLocacao.EM_ANDAMENTO)
                {
                    filtrada = filtrada.Where(x => x.Status == StatusLocacao.EM_ANDAMENTO || x.Status == StatusLocacao.ATRASADA);
                }
                else if (situacao == StatusLocacao.ATRASADA)
                {
                    Expression<Func<Locacao, bool>> predicadoAtrasada = RegrasDevolucoesPendentes.PredicadoAtrasada(filtro.Agora);

                    filtrada = filtrada.Where(predicadoAtrasada);
                }
                else
                {
                    filtrada = filtrada.Where(x => x.Status == situacao);
                }
            }

            if (filtro.De.HasValue && filtro.Ate.HasValue)
            {
                DateTime inicio = filtro.De.Value.ToDateTime(TimeOnly.MinValue);
                DateTime fimExclusivo = filtro.Ate.Value.AddDays(1).ToDateTime(TimeOnly.MinValue);

                filtrada = filtrada.Where(x => x.DataRetirada >= inicio && x.DataRetirada < fimExclusivo);
            }

            return filtrada;
        }

        /// <summary>Projecao da linha da reserva no banco (tipo fechado da lista: sem placa, sem cliente, sem pagamento).</summary>
        private static Expression<Func<Reserva, PlataformaReservaLinha>> ProjetarReservaLinha()
        {
            return x => new PlataformaReservaLinha
            {
                IdLocadora = x.Veiculo.IdEmpresa,
                NomeLocadora = x.Veiculo.Empresa.NomeFantasia,
                CidadeLocadora = x.Veiculo.Empresa.Cidade,
                UfLocadora = x.Veiculo.Empresa.Uf,
                LocadoraDesativada = !x.Veiculo.Empresa.Ativo,
                MarcaVeiculo = x.Veiculo.Marca,
                ModeloVeiculo = x.Veiculo.Modelo,
                IdReserva = x.IdReserva,
                DataReserva = x.DataReserva,
                DataRetiradaPrevista = x.DataRetiradaPrevista,
                DataDevolucaoPrevista = x.DataDevolucaoPrevista,
                NomeCategoria = x.Veiculo.Categoria.Nome,
                Situacao = x.Status,
                ValorEstimado = x.ValorEstimado
            };
        }

        /// <summary>Projecao do detalhe da reserva no banco: a linha mais ano, cor e placa (a placa so existe no detalhe).</summary>
        private static Expression<Func<Reserva, PlataformaReservaDetalheLinha>> ProjetarReservaDetalhe()
        {
            return x => new PlataformaReservaDetalheLinha
            {
                IdLocadora = x.Veiculo.IdEmpresa,
                NomeLocadora = x.Veiculo.Empresa.NomeFantasia,
                CidadeLocadora = x.Veiculo.Empresa.Cidade,
                UfLocadora = x.Veiculo.Empresa.Uf,
                LocadoraDesativada = !x.Veiculo.Empresa.Ativo,
                MarcaVeiculo = x.Veiculo.Marca,
                ModeloVeiculo = x.Veiculo.Modelo,
                IdReserva = x.IdReserva,
                DataReserva = x.DataReserva,
                DataRetiradaPrevista = x.DataRetiradaPrevista,
                DataDevolucaoPrevista = x.DataDevolucaoPrevista,
                NomeCategoria = x.Veiculo.Categoria.Nome,
                Situacao = x.Status,
                ValorEstimado = x.ValorEstimado,
                AnoModelo = x.Veiculo.AnoModelo,
                Cor = x.Veiculo.Cor,
                Placa = x.Veiculo.Placa
            };
        }

        /// <summary>Projecao da linha da locacao no banco (tipo fechado da lista: sem placa, sem cliente, sem caucao).</summary>
        private static Expression<Func<Locacao, PlataformaLocacaoLinha>> ProjetarLocacaoLinha()
        {
            return x => new PlataformaLocacaoLinha
            {
                IdLocadora = x.Veiculo.IdEmpresa,
                NomeLocadora = x.Veiculo.Empresa.NomeFantasia,
                CidadeLocadora = x.Veiculo.Empresa.Cidade,
                UfLocadora = x.Veiculo.Empresa.Uf,
                LocadoraDesativada = !x.Veiculo.Empresa.Ativo,
                MarcaVeiculo = x.Veiculo.Marca,
                ModeloVeiculo = x.Veiculo.Modelo,
                IdLocacao = x.IdLocacao,
                IdReserva = x.IdReserva,
                DataRetirada = x.DataRetirada,
                DataDevolucaoPrevista = x.DataDevolucaoPrevista,
                DataDevolucaoEfetiva = x.DataDevolucaoEfetiva,
                Situacao = x.Status,
                ValorDiaria = x.ValorDiaria,
                ValorTotal = x.ValorTotal
            };
        }

        /// <summary>Projecao do detalhe da locacao no banco: a linha mais ano, cor, placa e quilometragem.</summary>
        private static Expression<Func<Locacao, PlataformaLocacaoDetalheLinha>> ProjetarLocacaoDetalhe()
        {
            return x => new PlataformaLocacaoDetalheLinha
            {
                IdLocadora = x.Veiculo.IdEmpresa,
                NomeLocadora = x.Veiculo.Empresa.NomeFantasia,
                CidadeLocadora = x.Veiculo.Empresa.Cidade,
                UfLocadora = x.Veiculo.Empresa.Uf,
                LocadoraDesativada = !x.Veiculo.Empresa.Ativo,
                MarcaVeiculo = x.Veiculo.Marca,
                ModeloVeiculo = x.Veiculo.Modelo,
                IdLocacao = x.IdLocacao,
                IdReserva = x.IdReserva,
                DataRetirada = x.DataRetirada,
                DataDevolucaoPrevista = x.DataDevolucaoPrevista,
                DataDevolucaoEfetiva = x.DataDevolucaoEfetiva,
                Situacao = x.Status,
                ValorDiaria = x.ValorDiaria,
                ValorTotal = x.ValorTotal,
                AnoModelo = x.Veiculo.AnoModelo,
                Cor = x.Veiculo.Cor,
                Placa = x.Veiculo.Placa,
                KmSaida = x.KmSaida,
                KmChegada = x.KmChegada
            };
        }

        /// <summary>Projecao da locacao originada (id, situacao gravada e datas para o calculo de ATRASADA).</summary>
        private static Expression<Func<Locacao, PlataformaLocacaoOriginadaLinha>> ProjetarLocacaoOriginada()
        {
            return x => new PlataformaLocacaoOriginadaLinha
            {
                IdLocacao = x.IdLocacao,
                Situacao = x.Status,
                DataRetirada = x.DataRetirada,
                DataDevolucaoPrevista = x.DataDevolucaoPrevista
            };
        }
    }
}
