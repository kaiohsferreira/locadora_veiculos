using AutoVia.Communication.ViewObjects.Frota;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.RepositoriesInterface;
using AutoVia.Helpers;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace AutoVia.Tests.Fakes
{
    /// <summary>
    /// IEmpresaRepository em memoria, com as mesmas regras do EmpresaRepository real: consultas so sobre registros
    /// com DisabledAt nulo, CPF do responsavel na plataforma inteira e uma unica gravacao (InsertComResponsavelAsync)
    /// para empresa e responsavel. Compartilha o armazenamento com o FakeAutenticacaoRepository quando informado, para
    /// o login enxergar o responsavel recem-cadastrado. Conta as gravacoes e pode simular falha do banco.
    /// </summary>
    public class FakeEmpresaRepository : IEmpresaRepository
    {
        private readonly FakeAutenticacaoRepository _armazenamento;
        private readonly object _trava = new object();
        private int _insercoes;

        public FakeEmpresaRepository(FakeAutenticacaoRepository? armazenamento = null)
        {
            _armazenamento = armazenamento ?? new FakeAutenticacaoRepository();
        }

        /// <summary>Quando nao for null, toda consulta de unicidade lanca esta excecao (simula falha do banco).</summary>
        public Exception? ExcecaoAoConsultar { get; set; }

        /// <summary>Quantas vezes InsertComResponsavelAsync foi chamado (a gravacao unica conta uma vez por cadastro).</summary>
        public int Insercoes
        {
            get
            {
                lock (_trava)
                {
                    return _insercoes;
                }
            }
        }

        /// <summary>Empresas gravadas e semeadas (ativas, desativadas, operadoras ou nao).</summary>
        public IReadOnlyList<Empresa> Empresas => _armazenamento.Empresas;

        /// <summary>Funcionarios gravados e semeados, na mesma lista que o login le.</summary>
        public IReadOnlyList<Funcionario> Funcionarios => _armazenamento.Funcionarios;

        /// <summary>Armazenamento compartilhado de login (empresas e funcionarios).</summary>
        public FakeAutenticacaoRepository Armazenamento => _armazenamento;

        /// <summary>Semeia uma empresa (ativa, desativada, operadora ou nao). Se o id for 0, gera um.</summary>
        public void AdicionarEmpresa(Empresa empresa)
        {
            _armazenamento.AdicionarEmpresa(empresa);
        }

        /// <summary>Semeia um funcionario com a empresa informada no IdEmpresa.</summary>
        public void AdicionarFuncionario(Funcionario funcionario)
        {
            _armazenamento.AdicionarFuncionario(funcionario);
        }

        /// <summary>
        /// Quando nao for null, FindCidadesAtivasAsync devolve estas linhas nesta ordem, sem reordenar. Serve para provar a
        /// regra da grafia e da ordem no servico (a grafia vencedora pode chegar por ultimo), e nao a ordem da consulta.
        /// </summary>
        public List<ReturnCidadeLocadoraVO>? CidadesNaOrdemDevolvida { get; set; }

        public Task<List<ReturnCidadeLocadoraVO>> FindCidadesAtivasAsync()
        {
            Lancar();

            if (CidadesNaOrdemDevolvida != null)
            {
                List<ReturnCidadeLocadoraVO> naOrdemFixa = new List<ReturnCidadeLocadoraVO>(CidadesNaOrdemDevolvida);

                return Task.FromResult(naOrdemFixa);
            }

            List<ReturnCidadeLocadoraVO> cidades = Empresas
                .Where(x => x.Ativo && x.DisabledAt == null && !string.IsNullOrWhiteSpace(x.Cidade))
                .Select(x => new ReturnCidadeLocadoraVO { Cidade = x.Cidade.Trim(), Uf = x.Uf.ToUpperInvariant() })
                .Where(x => ConstantsValues.UfsBrasileiras.Contains(x.Uf))
                .Distinct()
                .OrderBy(x => x.Cidade)
                .ThenBy(x => x.Uf)
                .ToList();

            return Task.FromResult(cidades);
        }

        /// <summary>Indica se existe empresa ativa (DisabledAt nulo) com o CNPJ informado.</summary>
        public Task<bool> ExistsByCnpjAsync(string cnpj)
        {
            Lancar();

            bool existe = _armazenamento.Empresas.Any(x => x.Cnpj == cnpj && x.DisabledAt == null);

            return Task.FromResult(existe);
        }

        /// <summary>Indica se existe empresa ativa (DisabledAt nulo) com o e-mail informado (em minusculas).</summary>
        public Task<bool> ExistsByEmailAsync(string email)
        {
            Lancar();

            bool existe = _armazenamento.Empresas.Any(x => x.Email == email && x.DisabledAt == null);

            return Task.FromResult(existe);
        }

        /// <summary>Indica se o CNPJ pertence a empresa operadora (Operadora verdadeiro).</summary>
        public Task<bool> ExistsOperadoraByCnpjAsync(string cnpj)
        {
            Lancar();

            bool existe = _armazenamento.Empresas.Any(x => x.Operadora && x.Cnpj == cnpj);

            return Task.FromResult(existe);
        }

        /// <summary>Indica se existe funcionario com DisabledAt nulo e o CPF informado, de qualquer empresa.</summary>
        public Task<bool> ExistsFuncionarioByCpfAsync(string cpf)
        {
            Lancar();

            bool existe = _armazenamento.Funcionarios.Any(x => x.Cpf == cpf && x.DisabledAt == null);

            return Task.FromResult(existe);
        }

        /// <summary>Quantas vezes ExistsFuncionarioByEmailAsync foi chamado (os testes conferem que o servico unico consulta as duas fontes).</summary>
        public int ConsultasDeEmailDeFuncionario { get; private set; }

        /// <summary>
        /// Indica se existe funcionario com DisabledAt nulo e o e-mail informado, de qualquer empresa. Como o SQL real (lower(email) = valor):
        /// o valor informado chega aparado e em minusculas (StaticMethods.NormalizarEmail, feito pelo repositorio real), e o valor gravado so e
        /// posto em minusculas, sem Trim. Funcionario sem e-mail nunca casa.
        /// </summary>
        public Task<bool> ExistsFuncionarioByEmailAsync(string email)
        {
            ConsultasDeEmailDeFuncionario++;
            Lancar();

            string emailNormalizado = StaticMethods.NormalizarEmail(email);
            bool existe = _armazenamento.Funcionarios.Any(x => x.DisabledAt == null && x.Email != null && x.Email.ToLowerInvariant() == emailNormalizado);

            return Task.FromResult(existe);
        }

        /// <summary>Grava empresa e responsavel como o repositorio real: mesmo DateTime.Now nos dois, empresa levando o responsavel.</summary>
        public Task<Empresa> InsertComResponsavelAsync(Empresa empresa, Funcionario responsavel)
        {
            lock (_trava)
            {
                _insercoes++;
            }

            DateTime agora = DateTime.Now;
            empresa.CreatedAt = agora;
            empresa.UpdatedAt = agora;
            empresa.DisabledAt = null;

            responsavel.CreatedAt = agora;
            responsavel.UpdatedAt = agora;
            responsavel.DisabledAt = null;

            _armazenamento.AdicionarEmpresa(empresa);
            empresa.Funcionarios.Add(responsavel);
            responsavel.Empresa = empresa;
            responsavel.IdEmpresa = empresa.IdEmpresa;
            _armazenamento.AdicionarFuncionario(responsavel);

            return Task.FromResult(empresa);
        }

        /// <summary>Lanca a excecao configurada, se houver (falha do banco).</summary>
        private void Lancar()
        {
            if (ExcecaoAoConsultar != null)
            {
                throw ExcecaoAoConsultar;
            }
        }
    }
}
