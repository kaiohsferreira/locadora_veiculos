using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.Regras;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IVendaRepository em memória, com as regras do VendaRepository real: a efetivação lê o mesmo estado (venda do veículo,
    /// locação em andamento, status da proposta e do veículo, nota fiscal), pergunta a RegrasVenda e grava venda, veículo,
    /// proposta aceita e as outras recusadas. As negociações seguem a mesma regra de etapa.
    /// </summary>
    public class FakeVendaRepository : IVendaRepository
    {
        private readonly List<Venda> _vendas = new List<Venda>();
        private int _proximaVenda = 1;

        public List<PropostaCompra> Propostas { get; } = new List<PropostaCompra>();

        public List<Locacao> Locacoes { get; } = new List<Locacao>();

        public List<Veiculo> Veiculos { get; } = new List<Veiculo>();

        public List<Cliente> Clientes { get; } = new List<Cliente>();

        public List<Funcionario> Funcionarios { get; } = new List<Funcionario>();

        public IReadOnlyList<Venda> Vendas => _vendas;

        /// <summary>Quando true, a próxima efetivação lança o 409 de venda ao mesmo tempo (simula o 40001 do PostgreSQL).</summary>
        public bool SimularVendaAoMesmoTempo { get; set; }

        public Venda AdicionarVenda(Venda venda)
        {
            venda.IdVenda = _proximaVenda++;
            _vendas.Add(venda);

            return venda;
        }

        public Task<Venda> EfetivarAsync(EfetivacaoVendaPedido pedido)
        {
            PropostaCompra? proposta = Propostas.FirstOrDefault(x => x.IdPropostaCompra == pedido.IdPropostaCompra && x.DisabledAt == null);

            if (proposta == null)
            {
                throw new NotFoundException(ConstantsMessage.ErroPropostaNaoEncontrada);
            }

            if (SimularVendaAoMesmoTempo)
            {
                SimularVendaAoMesmoTempo = false;
                throw new BusinessException(ConstantsMessage.ErroVendaVendidoAoMesmoTempo);
            }

            Veiculo veiculo = Veiculos.Single(x => x.IdVeiculo == proposta.IdVeiculo);
            bool jaVendido = _vendas.Any(x => x.IdVeiculo == veiculo.IdVeiculo && x.DisabledAt == null);
            bool locacaoEmAndamento = Locacoes.Any(x => x.IdVeiculo == veiculo.IdVeiculo && x.DisabledAt == null && RegrasVenda.LocacaoEmAndamento(x.Status));
            bool notaDuplicada = pedido.NumeroNotaFiscal != null && _vendas.Any(x => x.NumeroNotaFiscal == pedido.NumeroNotaFiscal && x.DisabledAt == null);

            string? motivo = RegrasVenda.MotivoRecusaEfetivacao(jaVendido, locacaoEmAndamento, proposta.Status, veiculo.Status, notaDuplicada);

            if (motivo != null)
            {
                throw new BusinessException(motivo);
            }

            Venda venda = AdicionarVenda(new Venda
            {
                IdVeiculo = veiculo.IdVeiculo,
                IdCliente = proposta.IdCliente,
                IdFuncionario = pedido.IdFuncionario,
                DataVenda = pedido.DataVenda,
                ValorVenda = proposta.ValorVenda,
                FormaPagamento = pedido.FormaPagamento,
                NumeroNotaFiscal = pedido.NumeroNotaFiscal,
                StatusDocumentacao = StatusDocumentacaoVenda.PENDENTE
            });

            veiculo.Status = StatusVeiculo.VENDIDO;
            proposta.Status = StatusPropostaCompra.ACEITA;

            foreach (PropostaCompra outra in Propostas.Where(x => x.IdVeiculo == veiculo.IdVeiculo && x != proposta && x.Status == StatusPropostaCompra.ENVIADA))
            {
                outra.Status = StatusPropostaCompra.RECUSADA;
            }

            return Task.FromResult(venda);
        }

        public Task<Venda?> FindByIdAsync(int idVenda)
        {
            Venda? venda = _vendas.FirstOrDefault(x => x.IdVenda == idVenda && x.DisabledAt == null);

            if (venda != null)
            {
                venda.Veiculo = Veiculos.Single(x => x.IdVeiculo == venda.IdVeiculo);
                venda.Cliente = Clientes.Single(x => x.IdCliente == venda.IdCliente);
                venda.Funcionario = Funcionarios.Single(x => x.IdFuncionario == venda.IdFuncionario);
            }

            return Task.FromResult(venda);
        }

        public Task<bool> UpdateDocumentacaoAsync(int idVenda, StatusDocumentacaoVenda esperado, StatusDocumentacaoVenda novo)
        {
            Venda? venda = _vendas.FirstOrDefault(x => x.IdVenda == idVenda && x.DisabledAt == null);

            if (venda == null || venda.StatusDocumentacao != esperado)
            {
                return Task.FromResult(false);
            }

            venda.StatusDocumentacao = novo;

            return Task.FromResult(true);
        }

        public Task<List<NegociacaoVendaRegistro>> FindNegociacoesAsync(EtapaNegociacaoVenda? etapa, int deslocamento, int quantidade)
        {
            List<NegociacaoVendaRegistro> pagina = Negociacoes(etapa)
                .OrderByDescending(x => x.DataProposta)
                .ThenByDescending(x => x.IdPropostaCompra)
                .Skip(deslocamento)
                .Take(quantidade)
                .ToList();

            return Task.FromResult(pagina);
        }

        public Task<int> CountNegociacoesAsync(EtapaNegociacaoVenda? etapa)
        {
            return Task.FromResult(Negociacoes(etapa).Count());
        }

        public Task<ResumoNegociacoesRegistro> ResumoAsync(DateOnly inicioDoMes)
        {
            List<PropostaCompra> abertas = Propostas.Where(x => x.Status == StatusPropostaCompra.ENVIADA && x.DisabledAt == null).ToList();

            return Task.FromResult(new ResumoNegociacoesRegistro(
                abertas.Count,
                abertas.Sum(x => x.ValorVenda),
                _vendas.Count(x => x.StatusDocumentacao == StatusDocumentacaoVenda.EM_TRANSFERENCIA && x.DisabledAt == null),
                _vendas.Count(x => x.DataVenda >= inicioDoMes && x.DisabledAt == null)));
        }

        private IEnumerable<NegociacaoVendaRegistro> Negociacoes(EtapaNegociacaoVenda? etapa)
        {
            foreach (PropostaCompra proposta in Propostas.Where(x => x.DisabledAt == null && (x.Status == StatusPropostaCompra.ENVIADA || x.Status == StatusPropostaCompra.ACEITA)))
            {
                Venda? venda = proposta.Status == StatusPropostaCompra.ACEITA
                    ? _vendas.FirstOrDefault(x => x.IdVeiculo == proposta.IdVeiculo && x.DisabledAt == null)
                    : null;

                if (etapa.HasValue && RegrasVenda.Etapa(venda?.StatusDocumentacao) != etapa.Value)
                {
                    continue;
                }

                Veiculo veiculo = Veiculos.Single(x => x.IdVeiculo == proposta.IdVeiculo);
                Cliente cliente = Clientes.Single(x => x.IdCliente == proposta.IdCliente);
                string? vendedor = venda == null ? null : Funcionarios.Single(x => x.IdFuncionario == venda.IdFuncionario).Nome;

                yield return new NegociacaoVendaRegistro(
                    proposta.IdPropostaCompra, proposta.CreatedAt, veiculo.IdVeiculo, veiculo.Placa, veiculo.Marca, veiculo.Modelo,
                    (int)veiculo.AnoFabricacao, (int)veiculo.AnoModelo, veiculo.Cor, cliente.Nome, cliente.Cpf,
                    proposta.ValorVenda, proposta.ValorEntrada, proposta.NumeroParcelas, proposta.ValorParcela,
                    venda?.IdVenda, vendedor, venda?.FormaPagamento, venda?.NumeroNotaFiscal, venda?.StatusDocumentacao, venda?.DataVenda);
            }
        }
    }
}
