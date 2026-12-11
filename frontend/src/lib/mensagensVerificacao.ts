/**
 * Textos da tela de Verificação de Cadastros (P2-FE-04, tela 18). Reexportados por `@/lib/mensagens`.
 *
 * Os textos vêm do protótipo D:/Estudo/TI/redesign-autovia/telas/BoClientes.html (redesign v2), com as trocas do contrato
 * cliente-fila-verificacao v1 (sem o selo da fila, sem o histórico do turno, sem score, OCR, Serasa, protocolo e reenvio).
 * Os textos aprovados pelo Kaio em 11/12/2026 ("Aprovo como está") são os do protótipo. Os marcados como "novo" não estão
 * no protótipo: são rótulos para leitor de tela ou textos de regra (RF-10 e decisão 7).
 */

// Cabeçalho ------------------------------------------------------------------

export const MENSAGEM_VERIFICACAO_TITULO_PAGINA = 'Verificação de cadastros';
/** Protótipo: a descrição abaixo do título. */
export const MENSAGEM_VERIFICACAO_DESCRICAO =
  'Cadastros que pediram acesso à sua locadora. Só cadastro aprovado permite reservar.';
/** Versão da equipe da plataforma (visão só consulta), aprovada pelo Kaio em 05/12/2026. */
export const MENSAGEM_VERIFICACAO_DESCRICAO_EQUIPE =
  'Cadastros que pediram acesso às locadoras. Só cadastro aprovado permite reservar.';
/** Protótipo: "Sincronizar fila". Sem o "(Auto)": a fila não atualiza sozinha. */
export const MENSAGEM_VERIFICACAO_BOTAO_SINCRONIZAR = 'Sincronizar fila';

// Contador de pendentes (frase com o número em negrito, no lugar do antigo cartão) --

export const MENSAGEM_VERIFICACAO_CARTAO_PENDENTES = 'Cadastros pendentes';
/** Protótipo: "9 solicitações pendentes" (o número em negrito fica no componente). */
export const MENSAGEM_VERIFICACAO_CARTAO_UNIDADE = 'solicitações pendentes';

// Barra de filtros -----------------------------------------------------------

/** Novo: rótulo para leitor de tela (o campo mostra só o exemplo, como no protótipo). */
export const MENSAGEM_VERIFICACAO_BUSCA_ROTULO = 'Buscar cadastro';
/** Protótipo: "Buscar por nome, CPF ou e-mail". A busca vale para nome, CPF ou e-mail (decisão 8). */
export const MENSAGEM_VERIFICACAO_BUSCA_PLACEHOLDER = 'Buscar por nome, CPF ou e-mail';
/** Novo: rótulo para leitor de tela do seletor de status. */
export const MENSAGEM_VERIFICACAO_STATUS_ROTULO = 'Filtrar por status';
/** Protótipo: "Todos os status". */
export const MENSAGEM_VERIFICACAO_STATUS_TODOS = 'Todos os status';

// Tabela ---------------------------------------------------------------------

export const MENSAGEM_VERIFICACAO_TABELA_LEGENDA = 'Cadastros para verificação';
export const MENSAGEM_VERIFICACAO_COLUNA_CLIENTE = 'Cliente';
export const MENSAGEM_VERIFICACAO_COLUNA_CPF = 'CPF';
/** Protótipo: "Data do cadastro". */
export const MENSAGEM_VERIFICACAO_COLUNA_DATA = 'Data do cadastro';
export const MENSAGEM_VERIFICACAO_COLUNA_STATUS = 'Status';
/** Sem coluna de ação no protótipo: o nome da linha é o botão que abre o painel. Constante mantida para referência. */
export const MENSAGEM_VERIFICACAO_COLUNA_ACAO = 'Ação';
/** Nome acessível do botão do nome da linha (o protótipo usa o nome em link com este rótulo). */
export function mensagemVerificacaoAbrirCadastro(nome: string): string {
  return `Abrir cadastro de ${nome}`;
}
/** Rodapé da paginação: a palavra depois do número ("Exibindo 1 a 8 de 14 cadastros"). */
export const MENSAGEM_VERIFICACAO_RODAPE_ITENS = 'cadastros';

// Estados da fila (novos) ----------------------------------------------------

export const MENSAGEM_VERIFICACAO_VAZIA_TITULO = 'Nenhum cadastro na fila.';
export const MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO = 'Os pedidos de cadastro da sua locadora aparecem aqui.';
/** Versão da equipe da plataforma (visão só consulta), aprovada pelo Kaio em 05/12/2026. */
export const MENSAGEM_VERIFICACAO_VAZIA_DESCRICAO_EQUIPE = 'Os pedidos de cadastro das locadoras aparecem aqui.';
export const MENSAGEM_VERIFICACAO_VAZIA_FILTRO_TITULO = 'Nenhum cadastro encontrado.';
export const MENSAGEM_VERIFICACAO_VAZIA_FILTRO_DESCRICAO = 'Ajuste a busca ou o status e tente de novo.';
export const MENSAGEM_VERIFICACAO_LIMPAR_FILTROS = 'Limpar filtros';

// Painel do cliente ---------------------------------------------------------

/** Protótipo: "Auditoria cadastral". */
export const MENSAGEM_VERIFICACAO_PAINEL_TITULO = 'Auditoria cadastral';
/** Desenho: título do botão de fechar. */
export const MENSAGEM_VERIFICACAO_PAINEL_FECHAR = 'Fechar painel';
export const MENSAGEM_VERIFICACAO_PAINEL_CARREGANDO = 'Carregando o cadastro';
export const MENSAGEM_VERIFICACAO_PAINEL_ERRO_TITULO = 'Não foi possível carregar o cadastro.';

export const MENSAGEM_VERIFICACAO_SECAO_DADOS = 'Dados pessoais';
export const MENSAGEM_VERIFICACAO_ROTULO_CPF = 'CPF';
export const MENSAGEM_VERIFICACAO_ROTULO_NASCIMENTO = 'Nascimento';
export const MENSAGEM_VERIFICACAO_ROTULO_EMAIL = 'E-mail';
export const MENSAGEM_VERIFICACAO_ROTULO_TELEFONE = 'Telefone';

/** Protótipo: CNH como o cliente informou (sem leitura automática). */
export const MENSAGEM_VERIFICACAO_SECAO_CNH = 'CNH informada';
export const MENSAGEM_VERIFICACAO_ROTULO_CNH_NUMERO = 'Número';
export const MENSAGEM_VERIFICACAO_ROTULO_CNH_CATEGORIA = 'Categoria';
export const MENSAGEM_VERIFICACAO_ROTULO_CNH_VALIDADE = 'Validade';

export const MENSAGEM_VERIFICACAO_SECAO_ENDERECO = 'Endereço';
export const MENSAGEM_VERIFICACAO_ENDERECO_VAZIO = 'Endereço não informado.';

/** Protótipo: bloco do pedido na sua locadora. */
export const MENSAGEM_VERIFICACAO_SECAO_PEDIDO = 'Pedido na sua locadora';
/** Versão da equipe da plataforma (visão só consulta), aprovada pelo Kaio em 05/12/2026. */
export const MENSAGEM_VERIFICACAO_SECAO_PEDIDO_EQUIPE = 'Pedido na locadora';
/** Protótipo: "Pedido na sua locadora em 03/11/2026 11:22" (linha logo abaixo do nome). */
export function mensagemVerificacaoPedidoNaSuaLocadora(data: string): string {
  return `Pedido na sua locadora em ${data}`;
}
export function mensagemVerificacaoPedidoEm(data: string): string {
  return `Pedido em ${data}`;
}
export function mensagemVerificacaoUltimaDecisao(data: string): string {
  return `Última decisão em ${data}`;
}
export const MENSAGEM_VERIFICACAO_ROTULO_MOTIVO_RECUSA = 'Motivo da recusa';

// Documentos -----------------------------------------------------------------

export const MENSAGEM_VERIFICACAO_SECAO_DOCUMENTOS = 'Documentos';
export const MENSAGEM_VERIFICACAO_DOC_CNH = 'CNH';
export const MENSAGEM_VERIFICACAO_DOC_COMPROVANTE = 'Comprovante de residência';
/** Novo: documento do tipo que o cliente ainda não enviou (protótipo: "Sem documentos enviados."). */
export const MENSAGEM_VERIFICACAO_DOC_SEM_ENVIO = 'Sem documentos enviados.';
/** Novo: documento com link indisponível (o item continua na lista, sem botão de abrir). */
export const MENSAGEM_VERIFICACAO_DOC_SEM_LINK = 'Arquivo indisponível para visualização no momento.';
/** Protótipo: botão de abrir o documento (vai para nova aba). */
export const MENSAGEM_VERIFICACAO_DOC_ABRIR = 'Abrir documento';
export const MENSAGEM_VERIFICACAO_DOC_BAIXAR_PDF = 'Baixar PDF';
export function mensagemVerificacaoAbrirDocumento(rotulo: string): string {
  return `Abrir documento (${rotulo}) em nova aba`;
}
export function mensagemVerificacaoEnviadoEm(data: string): string {
  return `Enviado em ${data}`;
}
export const MENSAGEM_VERIFICACAO_DOCS_ERRO = 'Não foi possível carregar os documentos.';
export const MENSAGEM_VERIFICACAO_TENTAR_NOVAMENTE = 'Tentar novamente';

// Decisão --------------------------------------------------------------------

export const MENSAGEM_VERIFICACAO_SECAO_DECISAO = 'Decisão';
/** Protótipo: "Justificativa da recusa". A justificativa vale só na recusa (decisão 7). */
export const MENSAGEM_VERIFICACAO_JUSTIFICATIVA_ROTULO = 'Justificativa da recusa';
/** Protótipo: "Informe o motivo da recusa". */
export const MENSAGEM_VERIFICACAO_JUSTIFICATIVA_PLACEHOLDER = 'Informe o motivo da recusa';
/** Protótipo: texto de apoio (decisão 7). */
export const MENSAGEM_VERIFICACAO_JUSTIFICATIVA_APOIO =
  'A justificativa só é usada na recusa. Para recusar, informe o motivo: ele fica registrado.';
/** Protótipo: "Aprovar cadastro" (primário, com ícone de confirmação). */
export const MENSAGEM_VERIFICACAO_BOTAO_APROVAR = 'Aprovar cadastro';
/** Protótipo: "Recusar" (destrutivo). */
export const MENSAGEM_VERIFICACAO_BOTAO_RECUSAR = 'Recusar';
/** Novo: no lugar dos botões, quando o cadastro já está aprovado. */
export const MENSAGEM_VERIFICACAO_JA_APROVADO = 'Este cadastro já está aprovado.';

// Avisos ---------------------------------------------------------------------

export const MENSAGEM_VERIFICACAO_SUCESSO_APROVADO = 'Cadastro aprovado.';
export const MENSAGEM_VERIFICACAO_SUCESSO_RECUSADO = 'Cadastro recusado.';
