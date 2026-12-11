import { MENSAGEM_SLOGAN_AUTOVIA } from './mensagensAcesso';

/** Textos fixos do layout do portal do cliente: cabeçalho, menu, atalhos da navegação móvel e rodapé. */
export const MENSAGENS_LAYOUT_PUBLICO = {
  pularParaConteudo: 'Pular para o conteúdo',
  irInicio: 'AutoVia, ir para o início',
  navegacaoPrincipal: 'Navegação principal',
  navegacaoCelular: 'Navegação principal (celular)',
  abrirMenu: 'Abrir menu',
  fecharMenu: 'Fechar menu',
  inicio: 'Início',
  seminovos: 'Seminovos',
  minhasReservas: 'Minhas reservas',
  minhasLocacoes: 'Minhas locações',
  pagamentos: 'Pagamentos',
  entrar: 'Entrar',
  sair: 'Sair',
  backOffice: 'Back office',
  ola: 'Olá,',
  /** Rodapé de uma linha: "© 2026 AutoVia. Aluguel e venda de veículos de locadoras parceiras." (texto do protótipo). */
  rodape: (ano: number) => `© ${ano} AutoVia. ${MENSAGEM_SLOGAN_AUTOVIA}`,
} as const;
