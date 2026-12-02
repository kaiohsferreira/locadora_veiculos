using AutoVia.Communication.Enums;
using AutoVia.Core.RepositoriesInterface;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IPlataformaUsuarioRepository em memoria, sem banco. As listas ja vem como o repositorio real devolveria (sem a operadora e sem
    /// locadora desativada): o teste de operadora fora da lista fica na prova de SQL e no PostgreSQL. Filtros, ordenacao e pagina
    /// seguem a mesma regra. Gravacoes ficam registradas em Gravacoes, para o teste conferir se houve escrita.
    /// </summary>
    public class FakePlataformaUsuarioRepository : IPlataformaUsuarioRepository
    {
        /// <summary>Funcionarios das locadoras, como a consulta base devolveria (sem a operadora).</summary>
        public List<FuncionarioGestaoLinha> Funcionarios { get; } = new List<FuncionarioGestaoLinha>();

        /// <summary>Clientes cadastrados (sem exclusao logica).</summary>
        public List<ClienteGestaoLinha> Clientes { get; } = new List<ClienteGestaoLinha>();

        /// <summary>Vinculos por cliente e situacao, como a consulta agrupada devolveria.</summary>
        public List<(int IdCliente, StatusCadastroCliente Status, int Total)> Vinculos { get; } = new List<(int IdCliente, StatusCadastroCliente Status, int Total)>();

        /// <summary>Gravacoes de situacao feitas (id e novo estado), na ordem.</summary>
        public List<(int IdFuncionario, bool Ativo)> Gravacoes { get; } = new List<(int IdFuncionario, bool Ativo)>();

        /// <summary>Quantas vezes a consulta de clientes foi feita (a busca com termo invalido nao pode chegar aqui).</summary>
        public int ConsultasDeClientes { get; private set; }

        /// <summary>Quantas vezes a busca de clientes pediu vinculos (zero quando a lista veio vazia).</summary>
        public int ConsultasDeVinculos { get; private set; }

        public Task<int> ContarFuncionariosAsync(TipoBuscaPessoa tipo, string? valor, int? idLocadora, CargoFuncionario? cargo, bool? ativo)
        {
            return Task.FromResult(FiltrarFuncionarios(tipo, valor, idLocadora, cargo, ativo).Count);
        }

        public Task<List<FuncionarioGestaoLinha>> ListarFuncionariosAsync(TipoBuscaPessoa tipo, string? valor, int? idLocadora, CargoFuncionario? cargo, bool? ativo, int deslocamento, int quantidade)
        {
            List<FuncionarioGestaoLinha> pagina = FiltrarFuncionarios(tipo, valor, idLocadora, cargo, ativo)
                .OrderBy(funcionario => funcionario.Nome, StringComparer.Ordinal)
                .ThenBy(funcionario => funcionario.IdFuncionario)
                .Skip(deslocamento)
                .Take(quantidade)
                .Select(Copiar)
                .ToList();

            return Task.FromResult(pagina);
        }

        public Task<FuncionarioGestaoLinha?> FindFuncionarioAsync(int idFuncionario)
        {
            FuncionarioGestaoLinha? achado = Funcionarios.FirstOrDefault(funcionario => funcionario.IdFuncionario == idFuncionario);

            return Task.FromResult(achado == null ? null : Copiar(achado));
        }

        public Task<int> ContarAdministradoresAtivosDaLocadoraAsync(int idEmpresa, int idFuncionarioIgnorado)
        {
            int total = Funcionarios.Count(funcionario => funcionario.IdEmpresa == idEmpresa
                && funcionario.Ativo
                && funcionario.Cargo == CargoFuncionario.ADMINISTRADOR
                && funcionario.IdFuncionario != idFuncionarioIgnorado);

            return Task.FromResult(total);
        }

        public Task<bool> SetSituacaoFuncionarioAsync(int idFuncionario, bool ativo)
        {
            FuncionarioGestaoLinha? funcionario = Funcionarios.FirstOrDefault(item => item.IdFuncionario == idFuncionario);

            if (funcionario == null)
            {
                return Task.FromResult(false);
            }

            funcionario.Ativo = ativo;
            Gravacoes.Add((idFuncionario, ativo));

            return Task.FromResult(true);
        }

        public Task<List<ClienteGestaoLinha>> ListarClientesAsync(TipoBuscaPessoa tipo, string? valor, int quantidade)
        {
            ConsultasDeClientes++;
            string texto = valor ?? string.Empty;
            List<ClienteGestaoLinha> achados = Clientes
                .Where(cliente => CasaCliente(cliente, tipo, texto))
                .OrderBy(cliente => cliente.Nome, StringComparer.Ordinal)
                .ThenBy(cliente => cliente.IdCliente)
                .Take(quantidade)
                .ToList();

            return Task.FromResult(achados);
        }

        public Task<List<(int IdCliente, StatusCadastroCliente Status, int Total)>> ContarVinculosDosClientesAsync(List<int> idsClientes)
        {
            ConsultasDeVinculos++;
            List<(int IdCliente, StatusCadastroCliente Status, int Total)> achados = Vinculos
                .Where(vinculo => idsClientes.Contains(vinculo.IdCliente))
                .ToList();

            return Task.FromResult(achados);
        }

        private List<FuncionarioGestaoLinha> FiltrarFuncionarios(TipoBuscaPessoa tipo, string? valor, int? idLocadora, CargoFuncionario? cargo, bool? ativo)
        {
            string texto = valor ?? string.Empty;

            return Funcionarios
                .Where(funcionario => CasaFuncionario(funcionario, tipo, texto))
                .Where(funcionario => !idLocadora.HasValue || funcionario.IdEmpresa == idLocadora.Value)
                .Where(funcionario => !cargo.HasValue || funcionario.Cargo == cargo.Value)
                .Where(funcionario => !ativo.HasValue || funcionario.Ativo == ativo.Value)
                .ToList();
        }

        private static bool CasaFuncionario(FuncionarioGestaoLinha funcionario, TipoBuscaPessoa tipo, string texto)
        {
            if (tipo == TipoBuscaPessoa.NOME)
            {
                return funcionario.Nome.ToLowerInvariant().Contains(texto);
            }

            if (tipo == TipoBuscaPessoa.CPF)
            {
                return funcionario.Cpf == texto;
            }

            if (tipo == TipoBuscaPessoa.EMAIL)
            {
                return funcionario.Email != null && funcionario.Email.ToLowerInvariant() == texto;
            }

            return true;
        }

        private static bool CasaCliente(ClienteGestaoLinha cliente, TipoBuscaPessoa tipo, string texto)
        {
            if (tipo == TipoBuscaPessoa.CPF)
            {
                return cliente.Cpf == texto;
            }

            if (tipo == TipoBuscaPessoa.EMAIL)
            {
                return cliente.Email.ToLowerInvariant() == texto;
            }

            return false;
        }

        private static FuncionarioGestaoLinha Copiar(FuncionarioGestaoLinha origem)
        {
            return new FuncionarioGestaoLinha
            {
                IdFuncionario = origem.IdFuncionario,
                Nome = origem.Nome,
                Cpf = origem.Cpf,
                Matricula = origem.Matricula,
                Cargo = origem.Cargo,
                Email = origem.Email,
                Ativo = origem.Ativo,
                IdEmpresa = origem.IdEmpresa,
                NomeFantasiaEmpresa = origem.NomeFantasiaEmpresa,
                EmpresaAtiva = origem.EmpresaAtiva
            };
        }
    }
}
