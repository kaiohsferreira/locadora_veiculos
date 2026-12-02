using AutoVia.Communication.CustomExceptions;
using AutoVia.Communication.Enums;
using AutoVia.Core.Entities.PgSql;
using AutoVia.Helpers;
using System.Text.Json;

namespace AutoVia.Tests.Autenticacao
{
    /// <summary>
    /// Recuperacao de senha do cliente bloqueado: o processador nao grava link nem enfileira e-mail; a resposta publica do pedido
    /// e identica a de CPF inexistente; e o link emitido antes do bloqueio e recusado com a mensagem de link invalido, sem gravar
    /// a senha. Usa o ambiente compartilhado da recuperacao (sem banco e sem rede).
    /// </summary>
    public class ClienteBloqueadoRecuperacaoTests
    {
        [Fact]
        public async Task Processador_ClienteBloqueado_NaoGravaLinkNemEnfileiraEmail()
        {
            RecuperacaoAmbiente ambiente = new RecuperacaoAmbiente();
            ambiente.AdicionarCliente(RecuperacaoAmbiente.CpfCliente, RecuperacaoAmbiente.EmailCliente, "HASH:" + RecuperacaoAmbiente.SenhaAntiga).Ativo = false;

            await ambiente.SolicitarEProcessarAsync(PerfilUsuario.CLIENTE, RecuperacaoAmbiente.CpfCliente);

            Assert.Empty(ambiente.Redefinicoes.Redefinicoes);
            Assert.Empty(ambiente.Fila.Mensagens);
        }

        [Fact]
        public async Task Processador_ClienteAtivo_GravaLinkEEnfileiraEmail_Controle()
        {
            RecuperacaoAmbiente ambiente = new RecuperacaoAmbiente();
            ambiente.AdicionarCliente(RecuperacaoAmbiente.CpfCliente, RecuperacaoAmbiente.EmailCliente, "HASH:" + RecuperacaoAmbiente.SenhaAntiga);

            await ambiente.SolicitarEProcessarAsync(PerfilUsuario.CLIENTE, RecuperacaoAmbiente.CpfCliente);

            Assert.Single(ambiente.Redefinicoes.Redefinicoes);
            Assert.Single(ambiente.Fila.Mensagens);
        }

        [Fact]
        public async Task RespostaPublica_ClienteBloqueado_E_IdenticaAdeCpfInexistente()
        {
            RecuperacaoAmbiente ambiente = new RecuperacaoAmbiente();
            ambiente.AdicionarCliente(RecuperacaoAmbiente.CpfCliente, RecuperacaoAmbiente.EmailCliente, "HASH:" + RecuperacaoAmbiente.SenhaAntiga).Ativo = false;

            string respostaBloqueado = JsonSerializer.Serialize(await ambiente.Servico.SolicitarAsync(RecuperacaoAmbiente.Solicitacao(PerfilUsuario.CLIENTE, RecuperacaoAmbiente.CpfCliente)));
            string respostaInexistente = JsonSerializer.Serialize(await ambiente.Servico.SolicitarAsync(RecuperacaoAmbiente.Solicitacao(PerfilUsuario.CLIENTE, RecuperacaoAmbiente.CpfOutro)));

            Assert.Equal(respostaInexistente, respostaBloqueado);
        }

        [Fact]
        public async Task LinkAntigo_ClienteBloqueadoDepois_EhRecusadoSemGravarASenha()
        {
            RecuperacaoAmbiente ambiente = new RecuperacaoAmbiente();
            Cliente cliente = ambiente.AdicionarCliente(RecuperacaoAmbiente.CpfCliente, RecuperacaoAmbiente.EmailCliente, "HASH:" + RecuperacaoAmbiente.SenhaAntiga);
            string token = await ambiente.SolicitarEObterTokenAsync(PerfilUsuario.CLIENTE, RecuperacaoAmbiente.CpfCliente);
            string hashAntes = cliente.SenhaHash!;

            cliente.Ativo = false;

            BusinessException excecao = await Assert.ThrowsAsync<BusinessException>(
                () => ambiente.Servico.RedefinirAsync(RecuperacaoAmbiente.Redefinicao(token, RecuperacaoAmbiente.SenhaNova)));

            Assert.Equal(ConstantsMessage.ErroRedefinicaoLinkInvalido, excecao.Message);
            Assert.Equal(0, ambiente.Redefinicoes.Concluidas);
            Assert.Equal(hashAntes, cliente.SenhaHash);
        }
    }
}
