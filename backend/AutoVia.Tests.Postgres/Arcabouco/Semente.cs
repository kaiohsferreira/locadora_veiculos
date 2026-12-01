using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Core.ServicesInterface;
using AutoVia.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace AutoVia.Tests.Postgres.Arcabouco
{
    /// <summary>
    /// Semente do banco de teste, feita pelo DbContext (inserts). Cada metodo devolve o id gerado pelo banco.
    /// Senhas com o hasher REAL do servidor (ISenhaHasher), para o login por POST /api/auth/login valer de verdade.
    /// CPFs e CNPJs sao validos (CNPJ com 14 digitos, como a CHECK ck_empresa_cnpj exige).
    /// </summary>
    public static class Semente
    {
        /// <summary>Senha de todos os usuarios semeados pela suite (so existe no banco descartavel).</summary>
        public const string SenhaDeTeste = "Senha-Teste-2026";

        /// <summary>CPF valido usado pelo funcionario vendedor da locadora A.</summary>
        public const string CpfVendedorA = "52998224725";

        /// <summary>CPF valido usado pelo funcionario vendedor da locadora B.</summary>
        public const string CpfVendedorB = "11144477735";

        /// <summary>CPF valido usado pelo funcionario gestor da locadora A.</summary>
        public const string CpfGestorA = "93541134780";

        /// <summary>CPF valido usado pelo funcionario atendente da locadora A (abre a locacao).</summary>
        public const string CpfAtendenteA = "12345678909";

        /// <summary>CNPJ da locadora A (14 digitos).</summary>
        public const string CnpjLocadoraA = "11222333000181";

        /// <summary>CNPJ da locadora B (14 digitos).</summary>
        public const string CnpjLocadoraB = "44555666000190";

        /// <summary>Hash da senha de teste, calculado pelo hasher real do servidor.</summary>
        public static string HashSenha(ISenhaHasher hasher)
        {
            return hasher.Hash(SenhaDeTeste);
        }

        /// <summary>Cria uma locadora ativa e devolve o id.</summary>
        public static async Task<int> EmpresaAsync(AutoViaDbContext db, string cnpj, string nome, DateTime agora)
        {
            Empresa empresa = new Empresa
            {
                RazaoSocial = nome + " LTDA",
                NomeFantasia = nome,
                Cnpj = cnpj,
                Telefone = "1130000000",
                Email = "contato@" + nome.ToLowerInvariant().Replace(" ", string.Empty) + ".exemplo.com",
                Cep = "01001000",
                Logradouro = "Rua do Teste",
                Numero = "100",
                Bairro = "Centro",
                Cidade = "Sao Paulo",
                Uf = "SP",
                Ativo = true,
                Operadora = false,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.Empresas.Add(empresa);
            await db.SaveChangesAsync();

            return empresa.IdEmpresa;
        }

        /// <summary>Cria uma categoria de veiculo e devolve o id.</summary>
        public static async Task<int> CategoriaAsync(AutoViaDbContext db, string nome, decimal valorDiariaBase, DateTime agora)
        {
            Categoria categoria = new Categoria
            {
                Nome = nome,
                ValorDiariaBase = valorDiariaBase,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.Categorias.Add(categoria);
            await db.SaveChangesAsync();

            return categoria.IdCategoria;
        }

        /// <summary>Cria um funcionario ativo com o cargo informado na locadora informada e devolve o id.</summary>
        public static async Task<int> FuncionarioAsync(AutoViaDbContext db, int idEmpresa, CargoFuncionario cargo, string cpf, string nome, string senhaHash, DateTime agora)
        {
            Funcionario funcionario = new Funcionario
            {
                Nome = nome,
                Cpf = cpf,
                Matricula = "M" + cpf.Substring(0, 8),
                Cargo = cargo,
                Email = "f" + cpf.Substring(0, 6) + "@exemplo.com",
                DataAdmissao = DateOnly.FromDateTime(agora.AddYears(-1)),
                Ativo = true,
                SenhaHash = senhaHash,
                IdEmpresa = idEmpresa,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.Funcionarios.Add(funcionario);
            await db.SaveChangesAsync();

            return funcionario.IdFuncionario;
        }

        /// <summary>Cria um cliente com cadastro APROVADO na locadora informada (vinculo cliente-locadora) e devolve o id do cliente.</summary>
        public static async Task<int> ClienteAprovadoAsync(AutoViaDbContext db, int idEmpresa, string cpf, string nome, string senhaHash, DateTime agora)
        {
            Cliente cliente = new Cliente
            {
                Nome = nome,
                Cpf = cpf,
                DataNascimento = new DateOnly(1990, 5, 10),
                Email = "c" + cpf.Substring(0, 6) + "@exemplo.com",
                Telefone = "11999990000",
                CnhNumero = "1234567890" + cpf.Substring(0, 1),
                CnhCategoria = CategoriaCnh.B,
                CnhValidade = DateOnly.FromDateTime(agora.AddYears(2)),
                Logradouro = "Rua do Cliente",
                Numero = "20",
                Bairro = "Bela Vista",
                Cidade = "Sao Paulo",
                Uf = "SP",
                Cep = "01310100",
                DataCadastro = agora,
                StatusCadastro = StatusCadastroCliente.APROVADO,
                SenhaHash = senhaHash,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.Clientes.Add(cliente);
            await db.SaveChangesAsync();

            ClienteLocadora vinculo = new ClienteLocadora
            {
                IdCliente = cliente.IdCliente,
                IdEmpresa = idEmpresa,
                Status = StatusCadastroCliente.APROVADO,
                DataSolicitacao = agora,
                DataVerificacao = agora,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.ClientesLocadoras.Add(vinculo);
            await db.SaveChangesAsync();

            return cliente.IdCliente;
        }

        /// <summary>Cria um veiculo da locadora informada no status informado e devolve o id.</summary>
        public static async Task<int> VeiculoAsync(AutoViaDbContext db, int idEmpresa, int idCategoria, string placa, StatusVeiculo status, decimal? valorVenda, DateTime agora)
        {
            Veiculo veiculo = new Veiculo
            {
                IdCategoria = idCategoria,
                IdEmpresa = idEmpresa,
                Placa = placa,
                Chassi = "9BWZZZ377VT" + placa.Substring(0, 6),
                Renavam = "12345678901",
                Marca = "Fiat",
                Modelo = "Argo",
                AnoFabricacao = 2020,
                AnoModelo = 2021,
                Cor = "Prata",
                KmAtual = 30000,
                ValorDiaria = 150m,
                ValorVenda = valorVenda,
                Status = status,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.Veiculos.Add(veiculo);
            await db.SaveChangesAsync();

            return veiculo.IdVeiculo;
        }

        /// <summary>Cria uma proposta de compra ENVIADA do cliente para o veiculo e devolve o id.</summary>
        public static async Task<int> PropostaAsync(AutoViaDbContext db, int idVeiculo, int idCliente, decimal valorVenda, DateTime agora)
        {
            PropostaCompra proposta = new PropostaCompra
            {
                IdVeiculo = idVeiculo,
                IdCliente = idCliente,
                ValorVenda = valorVenda,
                ValorEntrada = 0m,
                NumeroParcelas = 1,
                ValorParcela = valorVenda,
                ValorUltimaParcela = valorVenda,
                Status = StatusPropostaCompra.ENVIADA,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.PropostasCompra.Add(proposta);
            await db.SaveChangesAsync();

            return proposta.IdPropostaCompra;
        }

        /// <summary>Cria uma reserva ATIVA do cliente para o veiculo e devolve o id (base da abertura de locacao).</summary>
        public static async Task<int> ReservaAsync(AutoViaDbContext db, int idCliente, int idVeiculo, DateTime agora)
        {
            Reserva reserva = new Reserva
            {
                IdCliente = idCliente,
                IdVeiculo = idVeiculo,
                DataReserva = agora,
                DataRetiradaPrevista = agora.AddHours(1),
                DataDevolucaoPrevista = agora.AddDays(2),
                ValorEstimado = 300m,
                Status = StatusReserva.ATIVA,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.Reservas.Add(reserva);
            await db.SaveChangesAsync();

            return reserva.IdReserva;
        }

        /// <summary>Cria uma locacao EM_ANDAMENTO do veiculo (sem reserva) e devolve o id. Usada para provar a RP-11.</summary>
        public static async Task<int> LocacaoEmAndamentoAsync(AutoViaDbContext db, int idVeiculo, int idCliente, int idFuncionario, DateTime agora)
        {
            Locacao locacao = new Locacao
            {
                IdVeiculo = idVeiculo,
                IdCliente = idCliente,
                IdFuncionario = idFuncionario,
                DataRetirada = agora.AddHours(-2),
                DataDevolucaoPrevista = agora.AddDays(2),
                KmSaida = 30000,
                ValorDiaria = 150m,
                ValorCaucao = 0m,
                Status = StatusLocacao.EM_ANDAMENTO,
                CreatedAt = agora,
                UpdatedAt = agora
            };

            db.Locacoes.Add(locacao);
            await db.SaveChangesAsync();

            return locacao.IdLocacao;
        }
    }
}
