/** Textos fixos da tela do catálogo de seminovos (P6-FE-01, desenho 24). */
export const CATALOGO_TITULO_DOCUMENTO = 'Seminovos';
export const CATALOGO_TITULO_PAGINA = 'Seminovos exclusivos das locadoras parceiras';
export const CATALOGO_SUBTITULO =
  'Carros das locadoras parceiras, revisados e prontos para você. Simule o financiamento e envie sua proposta.';
export const CATALOGO_ROTULO_ESTOQUE = 'veículos em estoque';
export const CATALOGO_ROTULO_ITENS = 'seminovos disponíveis';
/** Fim da frase de resumo da lista: "10 veículos em destaque, ordenados por menor preço" (protótipo). */
export const CATALOGO_ORDENACAO_PRECO = 'ordenados por menor preço';
export const CATALOGO_ROTULO_LISTA = 'Seminovos à venda';
/** Celular (desenho 23): título da lista, busca rápida por marca e botão dos filtros. */
export const CATALOGO_TITULO_LISTA_CELULAR = 'Veículos disponíveis';
export const CATALOGO_BUSCA_MARCA = 'Buscar por marca';
export const CATALOGO_BUSCA_MARCA_EXEMPLO = 'Buscar por marca (ex.: Jeep)';
export const CATALOGO_BOTAO_BUSCAR = 'Buscar';
export const CATALOGO_ABRIR_FILTROS = 'Abrir os filtros';

export const CATALOGO_TITULO_FILTROS = 'Filtros';
export const CATALOGO_ROTULO_MARCA = 'Marca';
export const CATALOGO_EXEMPLO_MARCA = 'Ex.: Jeep';
export const CATALOGO_ROTULO_FAIXA_PRECO = 'Faixa de preço (R$)';
export const CATALOGO_ROTULO_ANO = 'Ano do modelo';
export const CATALOGO_ROTULO_KM = 'Quilometragem máxima (km)';
export const CATALOGO_ROTULO_DE = 'De';
export const CATALOGO_ROTULO_ATE = 'Até';
export const CATALOGO_EXEMPLO_KM = 'Ex.: 50000';
export const CATALOGO_BOTAO_APLICAR = 'Aplicar filtros';
export const CATALOGO_BOTAO_LIMPAR = 'Limpar filtros';
export const CATALOGO_BOTAO_FILTROS = 'Filtros avançados';

export const CATALOGO_ERRO_MARCA_TAMANHO = 'A busca por marca deve ter no máximo 40 caracteres.';
export const CATALOGO_ERRO_PRECO_INVALIDO = 'Informe um valor em reais.';
export const CATALOGO_ERRO_FAIXA_PRECO = 'O preço mínimo não pode ser maior que o preço máximo.';
export const CATALOGO_ERRO_ANO_INVALIDO = 'Informe o ano com 4 dígitos.';
export const CATALOGO_ERRO_FAIXA_ANO = 'O ano mínimo não pode ser maior que o ano máximo.';
export const CATALOGO_ERRO_KM_INVALIDO = 'Informe a quilometragem só com números.';

export const CATALOGO_ETIQUETA_MARCA = 'Marca';
export const CATALOGO_ETIQUETA_DE = 'A partir de';
export const CATALOGO_ETIQUETA_ATE = 'Até';
export const CATALOGO_ETIQUETA_ANO_DE = 'Ano a partir de';
export const CATALOGO_ETIQUETA_ANO_ATE = 'Ano até';
export const CATALOGO_ETIQUETA_KM = 'Até';
export const CATALOGO_REMOVER_FILTRO = 'Remover filtro';
/** Nome do grupo de etiquetas dos filtros ativos (leitor de tela). */
export const CATALOGO_FILTROS_ATIVOS = 'Filtros ativos';

export const CATALOGO_BOTAO_CARTAO = 'Simular e fazer proposta';
export const CATALOGO_ROTULO_PRECO = 'Preço à vista';
export const CATALOGO_ROTULO_PRECO_CELULAR = 'À vista';
export const CATALOGO_ROTULO_COR = 'Cor';
/** Rótulo do ano no cartão (o grupo de filtros usa CATALOGO_ROTULO_ANO). */
export const CATALOGO_ROTULO_ANO_CARTAO = 'Ano';
export const CATALOGO_VAZIO_FILTRADO_TITULO = 'Nenhum seminovo encontrado com esses filtros';
export const CATALOGO_VAZIO_FILTRADO_TEXTO = 'Tente ampliar a faixa de preço, o ano ou a quilometragem.';
export const CATALOGO_VAZIO_TITULO = 'Nenhum seminovo à venda no momento';
export const CATALOGO_VAZIO_TEXTO = 'Volte em breve: as locadoras parceiras colocam novos carros à venda com frequência.';

/** "1 veículo em destaque" ou "N veículos em destaque": os carros da página que está na tela. */
export function textoEmDestaque(quantidade: number): string {
  return quantidade === 1 ? '1 veículo em destaque' : `${quantidade.toLocaleString('pt-BR')} veículos em destaque`;
}

/** Total do catálogo na faixa de destaque ("148"). */
export function textoTotalEstoque(total: number): string {
  return total.toLocaleString('pt-BR');
}

/**
 * Nome do botão de filtros do celular para quem usa leitor de tela: "Abrir os filtros (1 ativo)", "(2 ativos)". Sem filtro
 * ativo, é só "Abrir os filtros".
 */
export function textoAbrirFiltros(filtrosAtivos: number): string {
  if (filtrosAtivos === 0) return CATALOGO_ABRIR_FILTROS;
  return `${CATALOGO_ABRIR_FILTROS} (${filtrosAtivos} ${filtrosAtivos === 1 ? 'ativo' : 'ativos'})`;
}
