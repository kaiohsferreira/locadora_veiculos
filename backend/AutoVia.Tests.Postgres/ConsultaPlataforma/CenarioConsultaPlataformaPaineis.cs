using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Infrastructure.Persistence;
using AutoVia.Tests.Postgres.Arcabouco;
using System.Globalization;

namespace AutoVia.Tests.Postgres.ConsultaPlataforma
{
    /// <summary>Resultado do cenario de paineis: o cenario comum e a quantidade de veiculos extras criados perto da revisao.</summary>
    public sealed record CenarioConsultaPlataformaPaineisResultado(CenarioConsultaPlataforma Comum, int VeiculosExtrasCriados);

    /// <summary>
    /// Acrescenta ao cenario comum (CenarioConsultaPlataformaSemente, que nao e alterado) o que as provas de paineis e de
    /// manutencao precisam: veiculos extras perto da revisao em A, B e C (para o teto da lista de alertas ser cortado) e um
    /// pagamento PENDENTE a receber por locacao em A, B e C (para o indicador "a receber" ter valor).
    /// </summary>
    public static class CenarioConsultaPlataformaPaineis
    {
        /// <summary>Prefixo das placas dos veiculos extras (sete caracteres: prefixo mais quatro digitos).</summary>
        public const string PrefixoPlacaExtra = "ALR";

        /// <summary>Quantidade de veiculos extras por locadora (A, B e C). Com o cenario comum, o total de alertas passa do teto.</summary>
        public const int VeiculosExtrasPorLocadora = 40;

        /// <summary>Valor do pagamento a receber acrescentado em cada locadora.</summary>
        public const decimal ValorPendenteDaLocacao = 75m;

        /// <summary>Dias a frente da data do cenario para o vencimento do pagamento a receber.</summary>
        public const int DiasAteVencimentoPendente = 5;

        /// <summary>Cria o cenario comum e acrescenta os veiculos extras e os pagamentos a receber.</summary>
        public static async Task<CenarioConsultaPlataformaPaineisResultado> CriarAsync(CenarioPostgres cenario)
        {
            CenarioConsultaPlataforma comum = await CenarioConsultaPlataformaSemente.CriarAsync(cenario);
            DateTime agora = cenario.Relogio.Agora;
            int idCategoria = comum.Mundo.IdCategoria;
            DadosDaEmpresa[] locadoras = new DadosDaEmpresa[] { comum.A, comum.B, comum.C };
            int veiculosCriados = 0;

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                for (int indice = 0; indice < locadoras.Length; indice++)
                {
                    DadosDaEmpresa locadora = locadoras[indice];

                    for (int numero = 1; numero <= VeiculosExtrasPorLocadora; numero++)
                    {
                        int sequencia = ((indice + 1) * 100) + numero;
                        string placa = PrefixoPlacaExtra + sequencia.ToString("D4", CultureInfo.InvariantCulture);

                        await Semente.VeiculoAsync(db, locadora.IdEmpresa, idCategoria, placa, StatusVeiculo.DISPONIVEL, null, agora);
                        veiculosCriados++;
                    }
                }
            }

            await using (AutoViaDbContext db = cenario.CriarContextoSemEscopo())
            {
                foreach (DadosDaEmpresa locadora in locadoras)
                {
                    db.Pagamentos.Add(new Pagamento
                    {
                        IdLocacao = locadora.IdLocacao,
                        Tipo = TipoPagamento.DIARIA,
                        Valor = ValorPendenteDaLocacao,
                        DataVencimento = DateOnly.FromDateTime(agora.AddDays(DiasAteVencimentoPendente)),
                        DataPagamento = null,
                        Status = StatusPagamento.PENDENTE,
                        CreatedAt = agora,
                        UpdatedAt = agora
                    });
                }

                await db.SaveChangesAsync();
            }

            return new CenarioConsultaPlataformaPaineisResultado(comum, veiculosCriados);
        }
    }
}
