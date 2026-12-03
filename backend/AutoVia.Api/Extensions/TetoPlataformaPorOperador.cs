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
    /// negativo cai no padrao de cada chave. Compras (chaves FUNCIONARIO: e EMPRESA:, quatro janelas em ordem: minuto e dia do
    /// funcionario, minuto e dia da operadora inteira, com padroes 20, 300, 40 e 900): TentarCompras confere as quatro antes de
    /// consumir, para que um pedido recusado nao gaste as janelas que estavam abertas. A busca de clientes (quatro janelas, as mesmas
    /// chaves) segue o mesmo molde: TentarBuscaClientes confere as quatro antes de consumir, sob a trava propria.
    /// </summary>
    public sealed class TetoPlataformaPorOperador : IDisposable
    {
        /// <summary>Janela fixa, em 24 horas, dos dois tetos diarios de busca de clientes (do funcionario e da operadora inteira).</summary>
        private static readonly TimeSpan JanelaDiaria = TimeSpan.FromHours(ConstantsValues.JanelaEmHorasLimiteBuscaClientesPorDia);

        /// <summary>Janela fixa, em 24 horas, dos dois tetos diarios de compras (do funcionario e da operadora inteira).</summary>
        private static readonly TimeSpan JanelaDiariaCompras = TimeSpan.FromHours(ConstantsValues.JanelaEmHorasLimiteComprasPorDia);

        private readonly PartitionedRateLimiter<string> _leituraFuncionarios;
        private readonly PartitionedRateLimiter<string> _buscaClientesMinuto;
        private readonly PartitionedRateLimiter<string> _buscaClientesDia;
        private readonly PartitionedRateLimiter<string> _buscaClientesEmpresaMinuto;
        private readonly PartitionedRateLimiter<string> _buscaClientesEmpresaDia;
        private readonly PartitionedRateLimiter<string> _leituraLocadoras;
        private readonly PartitionedRateLimiter<string> _leituraCategorias;
        private readonly PartitionedRateLimiter<string> _escrita;
        private readonly PartitionedRateLimiter<string> _comprasOperadorMinuto;
        private readonly PartitionedRateLimiter<string> _comprasOperadorDia;
        private readonly PartitionedRateLimiter<string> _comprasOperadoraMinuto;
        private readonly PartitionedRateLimiter<string> _comprasOperadoraDia;

        /// <summary>Trava das quatro janelas de compras: conferir e consumir acontecem juntos, sem pedido no meio.</summary>
        private readonly object _travaCompras = new object();

        /// <summary>Trava das quatro janelas de busca de clientes: conferir e consumir acontecem juntos, sem pedido no meio.</summary>
        private readonly object _travaBuscaClientes = new object();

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
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteLeituraCategoriasPorOperadorMinuto, ConstantsValues.LimiteLeituraCategoriasPorOperadorMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteComprasPorOperadorMinuto, ConstantsValues.LimiteComprasPorOperadorMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteComprasPorOperadorDia, ConstantsValues.LimiteComprasPorOperadorDiaPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraMinuto, ConstantsValues.LimiteComprasPorEmpresaOperadoraMinutoPadrao),
                AddRateLimitingStartup.LerLimite(configuration, ConstantsValues.ChaveLimiteComprasPorEmpresaOperadoraDia, ConstantsValues.LimiteComprasPorEmpresaOperadoraDiaPadrao))
        {
        }

        /// <summary>
        /// Teto com limites informados e as janelas do projeto (um minuto; os diarios, 24 horas). Os quatro tetos de compras entram no
        /// fim com os padroes da constante, para quem chama com os oito primeiros argumentos continuar compilando. Publico porque o
        /// projeto de testes nao enxerga o interno desta API (sem InternalsVisibleTo).
        /// </summary>
        public TetoPlataformaPorOperador(
            int leituraFuncionarios,
            int buscaClientesMinuto,
            int buscaClientesDia,
            int buscaClientesEmpresaMinuto,
            int buscaClientesEmpresaDia,
            int leituraLocadoras,
            int escrita,
            int leituraCategorias,
            int comprasOperadorMinuto = ConstantsValues.LimiteComprasPorOperadorMinutoPadrao,
            int comprasOperadorDia = ConstantsValues.LimiteComprasPorOperadorDiaPadrao,
            int comprasOperadoraMinuto = ConstantsValues.LimiteComprasPorEmpresaOperadoraMinutoPadrao,
            int comprasOperadoraDia = ConstantsValues.LimiteComprasPorEmpresaOperadoraDiaPadrao)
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
            _comprasOperadorMinuto = CriarLimitador(comprasOperadorMinuto, minuto);
            _comprasOperadorDia = CriarLimitador(comprasOperadorDia, JanelaDiariaCompras);
            _comprasOperadoraMinuto = CriarLimitador(comprasOperadoraMinuto, minuto);
            _comprasOperadoraDia = CriarLimitador(comprasOperadoraDia, JanelaDiariaCompras);
        }

        /// <summary>Janela do teto diario de buscas de clientes (24 horas), exposta para o teste que fixa a janela.</summary>
        public static TimeSpan JanelaDoTetoDiario => JanelaDiaria;

        /// <summary>Janela do teto diario de compras (24 horas, fixa), exposta para o teste que fixa a janela.</summary>
        public static TimeSpan JanelaDoTetoComprasDiario => JanelaDiariaCompras;

        /// <summary>Tenta uma leitura de funcionarios para a chave. Falso quando a janela atual esgotou o limite.</summary>
        public bool TentarLeituraFuncionarios(string chave)
        {
            return Tentar(_leituraFuncionarios, chave);
        }

        /// <summary>
        /// Tenta uma busca de clientes nas quatro janelas, nesta ordem: minuto do funcionario, dia do funcionario, minuto da
        /// operadora inteira e dia da operadora inteira. Primeiro CONFERE as quatro sem consumir; so se todas aceitam consome as quatro.
        /// Busca recusada nao gasta nenhuma janela. Devolve o nome do teto que recusou, ou nulo quando todas aceitaram.
        /// </summary>
        public string? TentarBuscaClientes(string chaveFuncionario, string chaveEmpresa)
        {
            lock (_travaBuscaClientes)
            {
                if (!Conferir(_buscaClientesMinuto, chaveFuncionario))
                {
                    return ConstantsValues.NomeTetoBuscaClientesMinuto;
                }

                if (!Conferir(_buscaClientesDia, chaveFuncionario))
                {
                    return ConstantsValues.NomeTetoBuscaClientesDia;
                }

                if (!Conferir(_buscaClientesEmpresaMinuto, chaveEmpresa))
                {
                    return ConstantsValues.NomeTetoBuscaClientesEmpresaMinuto;
                }

                if (!Conferir(_buscaClientesEmpresaDia, chaveEmpresa))
                {
                    return ConstantsValues.NomeTetoBuscaClientesEmpresaDia;
                }

                // O retorno de cada Tentar abaixo e ignorado de proposito: as quatro janelas acabaram de aceitar no Conferir, sob esta trava,
                // e so este metodo consome estas janelas. Entre o Conferir e o Tentar a janela so pode ganhar permissao (virada da janela).
                Tentar(_buscaClientesMinuto, chaveFuncionario);
                Tentar(_buscaClientesDia, chaveFuncionario);
                Tentar(_buscaClientesEmpresaMinuto, chaveEmpresa);
                Tentar(_buscaClientesEmpresaDia, chaveEmpresa);

                return null;
            }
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

        /// <summary>
        /// Tenta uma consulta de compras nas quatro janelas, nesta ordem: minuto do funcionario, dia do funcionario, minuto da
        /// operadora inteira e dia da operadora inteira. Primeiro CONFERE as quatro sem consumir; so se todas aceitam consome as quatro.
        /// Pedido recusado nao gasta nenhuma janela. Devolve o nome do teto que recusou, ou nulo quando todas aceitaram.
        /// </summary>
        public string? TentarCompras(string chaveFuncionario, string chaveEmpresa)
        {
            lock (_travaCompras)
            {
                if (!Conferir(_comprasOperadorMinuto, chaveFuncionario))
                {
                    return ConstantsValues.NomeTetoComprasOperadorMinuto;
                }

                if (!Conferir(_comprasOperadorDia, chaveFuncionario))
                {
                    return ConstantsValues.NomeTetoComprasOperadorDia;
                }

                if (!Conferir(_comprasOperadoraMinuto, chaveEmpresa))
                {
                    return ConstantsValues.NomeTetoComprasOperadoraMinuto;
                }

                if (!Conferir(_comprasOperadoraDia, chaveEmpresa))
                {
                    return ConstantsValues.NomeTetoComprasOperadoraDia;
                }

                // O retorno de cada Tentar abaixo e ignorado de proposito: as quatro janelas acabaram de aceitar no Conferir, sob esta trava,
                // e so este metodo consome estas janelas. Entre o Conferir e o Tentar a janela so pode ganhar permissao (virada da janela).
                Tentar(_comprasOperadorMinuto, chaveFuncionario);
                Tentar(_comprasOperadorDia, chaveFuncionario);
                Tentar(_comprasOperadoraMinuto, chaveEmpresa);
                Tentar(_comprasOperadoraDia, chaveEmpresa);

                return null;
            }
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
            _comprasOperadorMinuto.Dispose();
            _comprasOperadorDia.Dispose();
            _comprasOperadoraMinuto.Dispose();
            _comprasOperadoraDia.Dispose();
        }

        /// <summary>Consome uma permissao do limitador para a chave e informa se ela foi concedida.</summary>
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
