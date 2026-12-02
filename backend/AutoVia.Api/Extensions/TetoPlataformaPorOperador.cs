using AutoVia.Helpers;
using Microsoft.Extensions.Configuration;
using System;
using System.Threading.RateLimiting;

namespace AutoVia.Api.Extensions
{
    /// <summary>
    /// Tetos por operador da area da plataforma (funcionario autenticado da operadora), uma particao por chave em cada teto. Chave
    /// FUNCIONARIO: mais o id do funcionario: busca de funcionarios (por minuto), busca de clientes (por minuto e por dia, janela fixa
    /// de 24 horas), leitura de locadoras (por minuto), leitura de categorias (por minuto, particao propria) e escrita (por minuto,
    /// os PATCH de situacao, a foto e o cadastro de categoria somados). Chave EMPRESA: mais o id da empresa operadora (lido do banco
    /// pela sessao): busca de clientes da operadora inteira (por minuto e por dia), que soma todos os funcionarios da operadora. Os
    /// filtros de recurso chamam o teto depois da autenticacao, porque o limite por IP roda antes, no middleware. Ausente, zero ou
    /// negativo cai no padrao de cada chave.
    /// </summary>
    public sealed class TetoPlataformaPorOperador : IDisposable
    {
        /// <summary>Janela fixa, em 24 horas, dos dois tetos diarios de busca de clientes (do funcionario e da operadora inteira).</summary>
        private static readonly TimeSpan JanelaDiaria = TimeSpan.FromHours(ConstantsValues.JanelaEmHorasLimiteBuscaClientesPorDia);

        private readonly PartitionedRateLimiter<string> _leituraFuncionarios;
        private readonly PartitionedRateLimiter<string> _buscaClientesMinuto;
        private readonly PartitionedRateLimiter<string> _buscaClientesDia;
        private readonly PartitionedRateLimiter<string> _buscaClientesEmpresaMinuto;
        private readonly PartitionedRateLimiter<string> _buscaClientesEmpresaDia;
        private readonly PartitionedRateLimiter<string> _leituraLocadoras;
        private readonly PartitionedRateLimiter<string> _leituraCategorias;
        private readonly PartitionedRateLimiter<string> _escrita;

        /// <summary>Teto com os limites lidos da configuracao (ausente, zero ou negativo cai no padrao).</summary>
        public TetoPlataformaPorOperador(IConfiguration configuration)
            : this(
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteLeituraPessoasPorOperador, ConstantsValues.LimiteLeituraPessoasPorOperadorPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteBuscaClientesPorOperadorMinuto, ConstantsValues.LimiteBuscaClientesPorOperadorMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteBuscaClientesPorOperadorDia, ConstantsValues.LimiteBuscaClientesPorOperadorDiaPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraMinuto, ConstantsValues.LimiteBuscaClientesPorEmpresaOperadoraMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteBuscaClientesPorEmpresaOperadoraDia, ConstantsValues.LimiteBuscaClientesPorEmpresaOperadoraDiaPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteLeituraLocadorasPorOperadorMinuto, ConstantsValues.LimiteLeituraLocadorasPorOperadorMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteEscritaPorOperadorMinuto, ConstantsValues.LimiteEscritaPorOperadorMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteLeituraCategoriasPorOperadorMinuto, ConstantsValues.LimiteLeituraCategoriasPorOperadorMinutoPadrao))
        {
        }

        /// <summary>
        /// Teto com limites informados e as janelas do projeto (um minuto; os diarios, 24 horas). Publico porque o projeto de testes nao
        /// enxerga o interno desta API (sem InternalsVisibleTo).
        /// </summary>
        public TetoPlataformaPorOperador(
            int leituraFuncionarios,
            int buscaClientesMinuto,
            int buscaClientesDia,
            int buscaClientesEmpresaMinuto,
            int buscaClientesEmpresaDia,
            int leituraLocadoras,
            int escrita,
            int leituraCategorias)
        {
            TimeSpan minuto = TimeSpan.FromMinutes(ConstantsValues.JanelaEmMinutosLimitePessoasPorOperador);

            _leituraFuncionarios = CriarLimitador(leituraFuncionarios, minuto);
            _buscaClientesMinuto = CriarLimitador(buscaClientesMinuto, minuto);
            _buscaClientesDia = CriarLimitador(buscaClientesDia, JanelaDiaria);
            _buscaClientesEmpresaMinuto = CriarLimitador(buscaClientesEmpresaMinuto, minuto);
            _buscaClientesEmpresaDia = CriarLimitador(buscaClientesEmpresaDia, JanelaDiaria);
            _leituraLocadoras = CriarLimitador(leituraLocadoras, minuto);
            _leituraCategorias = CriarLimitador(leituraCategorias, minuto);
            _escrita = CriarLimitador(escrita, minuto);
        }

        /// <summary>Janela do teto diario de buscas de clientes (24 horas), exposta para o teste que fixa a janela.</summary>
        public static TimeSpan JanelaDoTetoDiario => JanelaDiaria;

        /// <summary>Tenta uma leitura de funcionarios para a chave. Falso quando a janela atual esgotou o limite.</summary>
        public bool TentarLeituraFuncionarios(string chave)
        {
            return Tentar(_leituraFuncionarios, chave);
        }

        /// <summary>Tenta uma busca de clientes por minuto para a chave do funcionario. Falso quando a janela atual esgotou o limite.</summary>
        public bool TentarBuscaClientesMinuto(string chave)
        {
            return Tentar(_buscaClientesMinuto, chave);
        }

        /// <summary>Tenta uma busca de clientes no dia (janela de 24 horas) para a chave do funcionario. Falso quando a janela esgotou o limite.</summary>
        public bool TentarBuscaClientesDia(string chave)
        {
            return Tentar(_buscaClientesDia, chave);
        }

        /// <summary>Tenta uma busca de clientes por minuto para a chave da operadora inteira (EMPRESA:). Falso quando a janela esgotou o limite.</summary>
        public bool TentarBuscaClientesEmpresaMinuto(string chave)
        {
            return Tentar(_buscaClientesEmpresaMinuto, chave);
        }

        /// <summary>Tenta uma busca de clientes no dia (24 horas) para a chave da operadora inteira (EMPRESA:). Falso quando a janela esgotou o limite.</summary>
        public bool TentarBuscaClientesEmpresaDia(string chave)
        {
            return Tentar(_buscaClientesEmpresaDia, chave);
        }

        /// <summary>Tenta uma leitura de locadoras para a chave. Falso quando a janela atual esgotou o limite.</summary>
        public bool TentarLeituraLocadoras(string chave)
        {
            return Tentar(_leituraLocadoras, chave);
        }

        /// <summary>Tenta uma leitura de categorias para a chave (particao propria). Falso quando a janela atual esgotou o limite.</summary>
        public bool TentarLeituraCategorias(string chave)
        {
            return Tentar(_leituraCategorias, chave);
        }

        /// <summary>Tenta uma escrita (situacao de locadora, funcionario, cliente ou categoria, foto e cadastro, somadas) para a chave. Falso quando a janela esgotou o limite.</summary>
        public bool TentarEscrita(string chave)
        {
            return Tentar(_escrita, chave);
        }

        /// <summary>Libera os limitadores (singleton, descartado pelo container ao encerrar).</summary>
        public void Dispose()
        {
            _leituraFuncionarios.Dispose();
            _buscaClientesMinuto.Dispose();
            _buscaClientesDia.Dispose();
            _buscaClientesEmpresaMinuto.Dispose();
            _buscaClientesEmpresaDia.Dispose();
            _leituraLocadoras.Dispose();
            _leituraCategorias.Dispose();
            _escrita.Dispose();
        }

        /// <summary>Consome uma permissao do limitador para a chave e informa se ela foi concedida.</summary>
        private static bool Tentar(PartitionedRateLimiter<string> limitador, string chave)
        {
            using RateLimitLease permissao = limitador.AttemptAcquire(chave);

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
