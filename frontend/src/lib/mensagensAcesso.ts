/**
 * Mensagens da tela de acesso ao portal (P2-FE-01, /entrar) e do layout da garagem.
 * Reexportadas por `@/lib/mensagens`: o import continua sendo daquele arquivo.
 */

// Textos da tela ------------------------------------------------------------

/** Título da aba do navegador e da tela (useTituloDocumento). */
export const ACESSO_TITULO_PAGINA = 'Acesso ao portal';

export const ACESSO_TITULO = 'Acesse sua conta AutoVia';

export const ACESSO_SUBTITULO = 'Entre com o CPF e a senha do seu cadastro.';

/** Leitura da marca no topo do layout, que leva ao início. */
export const ACESSO_MARCA_ROTULO_LINK = 'AutoVia, ir para o início';

/** Link "Pular para o conteúdo" do layout da tela de acesso. */
export const ACESSO_PULAR_CONTEUDO = 'Pular para o conteúdo';

/** Link do topo do layout da garagem que volta ao início do site. */
export const ACESSO_FAIXA_VOLTAR = 'Voltar ao início';

/** Slogan da AutoVia: rodapé do site público e rodapé das telas de acesso e cadastro. */
export const MENSAGEM_SLOGAN_AUTOVIA = 'Aluguel e venda de veículos de locadoras parceiras.';

/**
 * Rodapé das telas de acesso (protótipo: "© 2026 AutoVia. Aluguel e venda..."). O ano vem de quem chama.
 * Sem "·" (regra do DESIGN.md para rótulos). Ajustado em 11/12/2026.
 */
export function mensagemRodapeAcesso(ano: number): string {
  return `© ${ano} AutoVia. ${MENSAGEM_SLOGAN_AUTOVIA}`;
}

// Formulário ----------------------------------------------------------------

export const ACESSO_ROTULO_PERFIL = 'Perfil de acesso';

export const ACESSO_OPCAO_CLIENTE = 'Cliente';

export const ACESSO_OPCAO_EQUIPE = 'Equipe';

/** Rótulos dos campos de CPF e senha nas telas sobre a garagem (protótipo). */
export const ACESSO_ROTULO_CPF_CADASTRADO = 'CPF cadastrado';

export const ACESSO_ROTULO_SENHA_ACESSO = 'Senha de acesso';

/** Link ao lado do rótulo da senha, que leva à recuperação (N1, RF-49). */
export const ACESSO_LINK_ESQUECI_SENHA = 'Esqueci minha senha';

/** Texto do protótipo (11/12/2026): "Entrar na conta". */
export const ACESSO_BOTAO_ENTRAR = 'Entrar na conta';

export const ACESSO_PERGUNTA_SEM_CONTA = 'Não tem uma conta AutoVia?';

export const ACESSO_LINK_CRIAR_CONTA = 'Criar conta';

export const ACESSO_EQUIPE_SEM_CADASTRO = 'O acesso da equipe é criado pelo administrador.';

// Validação (antes de chamar a API) -----------------------------------------

export const ACESSO_ERRO_PERFIL_OBRIGATORIO = 'Escolha o perfil de acesso: Cliente ou Equipe.';

export const ACESSO_ERRO_CPF_OBRIGATORIO = 'Informe o CPF.';

export const ACESSO_ERRO_CPF_DIGITOS = 'O CPF deve ter 11 dígitos.';

export const ACESSO_ERRO_SENHA_OBRIGATORIA = 'Informe a senha.';

/** Tamanho máximo da senha no login (contrato auth.contract.json). Usado pelo esquema e pela mensagem. */
export const ACESSO_TAMANHO_MAXIMO_SENHA = 128;

export const ACESSO_ERRO_SENHA_TAMANHO = `A senha deve ter no máximo ${ACESSO_TAMANHO_MAXIMO_SENHA} caracteres.`;

export const ACESSO_ERRO_LEMBRAR_INVALIDO = 'Não foi possível entender a opção de lembrar de mim.';

// Lembrar de mim (N2, RF-50) ----------------------------------------------------

export const ACESSO_LEMBRAR_ROTULO = 'Lembrar de mim por 30 dias';

export const ACESSO_LEMBRAR_DICA = 'Use apenas em computador seu.';

/** Login deu certo, mas o vencimento do token já passou (relógio do dispositivo atrasado ou token vencido). */
export const ACESSO_ERRO_SESSAO_NAO_ABERTA =
  'Não foi possível abrir a sessão. Confira a data e a hora deste dispositivo e tente de novo.';
