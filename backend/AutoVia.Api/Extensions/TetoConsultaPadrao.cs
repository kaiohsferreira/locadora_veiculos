using AutoVia.Helpers;
using Microsoft.Extensions.Configuration;
using System;
using System.Threading.RateLimiting;

namespace AutoVia.Api.Extensions
{
    /// <summary>
    /// Teto da consulta padrao da plataforma (telas padrao da equipe AutoVia, particao consulta-padrao): um limitador proprio,
    /// separado das compras, da busca de clientes e da leitura de locadoras. Quatro janelas, nesta ordem: minuto do funcionario,
    /// dia do funcionario (24 horas), minuto da operadora inteira e dia da operadora inteira. TentarConsulta CONFERE as quatro
    /// sem consumir e so consome quando todas aceitam, sob a trava propria: a consulta recusada nao gasta nenhuma janela e devolve
    /// o nome do teto que recusou. Ausente, zero ou negativo cai no padrao de cada chave.
    /// </summary>
    public sealed class TetoConsultaPadrao : IDisposable
    {
        /// <summary>Janela fixa, em 24 horas, dos dois tetos diarios da consulta padrao.</summary>
        private static readonly TimeSpan JanelaDiaria = TimeSpan.FromHours(ConstantsValues.JanelaEmHorasLimiteConsultaPadraoPorDia);

        private readonly PartitionedRateLimiter<string> _operadorMinuto;
        private readonly PartitionedRateLimiter<string> _operadorDia;
        private readonly PartitionedRateLimiter<string> _empresaMinuto;
        private readonly PartitionedRateLimiter<string> _empresaDia;

        /// <summary>Trava das quatro janelas: conferir e consumir acontecem juntos, sem pedido no meio.</summary>
        private readonly object _trava = new object();

        /// <summary>Teto com os limites lidos da configuracao (ausente, zero ou negativo cai no padrao).</summary>
        public TetoConsultaPadrao(IConfiguration configuration)
            : this(
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteConsultaPadraoPorOperadorMinuto, ConstantsValues.LimiteConsultaPadraoPorOperadorMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteConsultaPadraoPorOperadorDia, ConstantsValues.LimiteConsultaPadraoPorOperadorDiaPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteConsultaPadraoPorEmpresaOperadoraMinuto, ConstantsValues.LimiteConsultaPadraoPorEmpresaOperadoraMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteConsultaPadraoPorEmpresaOperadoraDia, ConstantsValues.LimiteConsultaPadraoPorEmpresaOperadoraDiaPadrao))
        {
        }

        /// <summary>Teto com limites informados (publico para o projeto de testes, que nao enxerga o interno desta API).</summary>
        public TetoConsultaPadrao(int operadorMinuto, int operadorDia, int empresaMinuto, int empresaDia)
        {
            TimeSpan minuto = TimeSpan.FromMinutes(ConstantsValues.JanelaEmMinutosLimitePessoasPorOperador);

            _operadorMinuto = CriarLimitador(operadorMinuto, minuto);
            _operadorDia = CriarLimitador(operadorDia, JanelaDiaria);
            _empresaMinuto = CriarLimitador(empresaMinuto, minuto);
            _empresaDia = CriarLimitador(empresaDia, JanelaDiaria);
        }

        /// <summary>
        /// Tenta uma consulta padrao nas quatro janelas, nesta ordem. Primeiro confere as quatro sem consumir; so se todas aceitam
        /// consome as quatro. Devolve o nome do teto que recusou, ou nulo quando todas aceitaram.
        /// </summary>
        public string? TentarConsulta(string chaveFuncionario, string chaveEmpresa)
        {
            lock (_trava)
            {
                if (!Conferir(_operadorMinuto, chaveFuncionario))
                {
                    return ConstantsValues.NomeTetoConsultaPadraoOperadorMinuto;
                }

                if (!Conferir(_operadorDia, chaveFuncionario))
                {
                    return ConstantsValues.NomeTetoConsultaPadraoOperadorDia;
                }

                if (!Conferir(_empresaMinuto, chaveEmpresa))
                {
                    return ConstantsValues.NomeTetoConsultaPadraoOperadoraMinuto;
                }

                if (!Conferir(_empresaDia, chaveEmpresa))
                {
                    return ConstantsValues.NomeTetoConsultaPadraoOperadoraDia;
                }

                // O retorno de cada Tentar abaixo e ignorado de proposito: as quatro janelas acabaram de aceitar no Conferir, sob esta trava,
                // e so este metodo consome estas janelas.
                Tentar(_operadorMinuto, chaveFuncionario);
                Tentar(_operadorDia, chaveFuncionario);
                Tentar(_empresaMinuto, chaveEmpresa);
                Tentar(_empresaDia, chaveEmpresa);

                return null;
            }
        }

        /// <summary>Libera os limitadores (singleton, descartado pelo container ao encerrar).</summary>
        public void Dispose()
        {
            _operadorMinuto.Dispose();
            _operadorDia.Dispose();
            _empresaMinuto.Dispose();
            _empresaDia.Dispose();
        }

        /// <summary>Consome uma permissao do limitador para a chave.</summary>
        private static bool Tentar(PartitionedRateLimiter<string> limitador, string chave)
        {
            using RateLimitLease permissao = limitador.AttemptAcquire(chave);

            return permissao.IsAcquired;
        }

        /// <summary>Confere se a chave ainda teria uma permissao, sem consumir (pedido de zero permissoes).</summary>
        private static bool Conferir(PartitionedRateLimiter<string> limitador, string chave)
        {
            using RateLimitLease permissao = limitador.AttemptAcquire(chave, 0);

            return permissao.IsAcquired;
        }

        /// <summary>Limitador de janela fixa particionado por chave, sem fila.</summary>
        private static PartitionedRateLimiter<string> CriarLimitador(int limite, TimeSpan janela)
        {
            return PartitionedRateLimiter.Create<string, string>(chave => RateLimitPartition.GetFixedWindowLimiter<string>(chave, _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = limite,
                Window = janela,
                QueueLimit = 0,
                AutoReplenishment = true
            }));
        }
    }
}
