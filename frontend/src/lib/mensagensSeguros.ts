/** Textos fixos da gestão de seguros (P9-FE-01). As mensagens de erro do servidor chegam prontas (ErroApi). */
import { formatarNumero } from '@/lib/formatters';

export const SEGUROS_TITULO_DOCUMENTO = 'Gestão de seguros';
export const SEGUROS_TITULO_PAGINA = 'Seguros';
export const SEGUROS_SUBTITULO = 'Apólices por veículo, com os vencimentos dos próximos 60 dias em destaque.';
export const SEGUROS_BOTAO_NOVA = 'Cadastrar apólice';
export const SEGUROS_RODAPE_ITENS = 'apólices';

export const SEGUROS_TITULO_LISTA = 'Apólices da frota em vigência';
export const SEGUROS_ITENS_POR_PAGINA = 'Itens por página:';
export const SEGUROS_SELO_RENOVACAO = 'Requer renovação imediata';
export const SEGUROS_FILTRO_VENCENDO = 'Vencendo em breve';
export const SEGUROS_STATUS_VIGENTE = 'Vigente';
/** Status das apólices que vencem em até 60 dias (protótipo BoSeguros: "Vencendo"). */
export const SEGUROS_STATUS_VENCENDO = 'Vencendo';
export const SEGUROS_COLUNA_APOLICE = 'Apólice / cobertura';
export const SEGUROS_COLUNA_VIGENCIA_PRAZOS = 'Vigência e prazos';
export const SEGUROS_COLUNA_STATUS = 'Status';

/** Título do botão que liga o filtro das apólices que vencem em até 60 dias (o trecho da frase de resumo). */
export const SEGUROS_INDICADOR_A_VENCER_ACAO = 'Ver só as que vencem em até 60 dias';
export const SEGUROS_NENHUMA_A_VENCER = 'Nenhuma apólice vence em até 60 dias.';
export const SEGUROS_RESUMO_INDISPONIVEL = 'Não foi possível carregar o resumo das apólices.';

export const SEGUROS_FILTRO_PLACA = 'Veículo';
export const SEGUROS_FILTRO_PLACA_EXEMPLO = 'Buscar por placa';
export const SEGUROS_FILTRO_SITUACAO = 'Situação';
export const SEGUROS_FILTRO_TODAS = 'Todas';
export const SEGUROS_FILTRO_REMOVER_PLACA = 'Remover filtro do veículo';
export const SEGUROS_FILTRO_PLACA_ETIQUETA = 'Placa';
export const SEGUROS_BUSCA_SEM_RESULTADO = 'Nenhum veículo com essa placa.';
export const SEGUROS_BUSCA_DIGITE = 'Digite pelo menos 2 caracteres da placa.';
export const SEGUROS_BUSCA_BUSCANDO = 'Buscando…';

export const SEGUROS_COLUNA_VEICULO = 'Veículo';
export const SEGUROS_COLUNA_SEGURADORA = 'Seguradora';
export const SEGUROS_COLUNA_PREMIO = 'Prêmio';
export const SEGUROS_COLUNA_ACOES = 'Ação';
export const SEGUROS_BOTAO_EDITAR = 'Editar';
export const SEGUROS_LEGENDA_TABELA = 'Apólices de seguro';
export const SEGUROS_FILTRAR_POR_VEICULO = 'Ver só as apólices deste veículo';

export const SEGUROS_VAZIO_TITULO = 'Nenhuma apólice cadastrada';
export const SEGUROS_VAZIO_TEXTO = 'Cadastre a primeira apólice da frota.';
export const SEGUROS_VAZIO_A_VENCER_TITULO = 'Nenhuma apólice vence nos próximos 60 dias';
export const SEGUROS_VAZIO_VEICULO_TITULO = 'Nenhuma apólice para este veículo';
export const SEGUROS_VAZIO_FILTRO_TEXTO = 'Ajuste os filtros para ver outras apólices.';
export const SEGUROS_VER_TODAS = 'Ver todas';
export const SEGUROS_ERRO_LISTA = 'Não foi possível carregar as apólices.';

export const SEGUROS_GAVETA_NOVA = 'Nova apólice';
export const SEGUROS_GAVETA_EDITAR = 'Editar apólice';
export const SEGUROS_CARREGANDO_APOLICE = 'Carregando a apólice…';
export const SEGUROS_ERRO_CONSULTA = 'Não foi possível abrir a apólice.';
export const SEGUROS_ROTULO_VEICULO = 'Veículo';
export const SEGUROS_ROTULO_SEGURADORA = 'Seguradora';
export const SEGUROS_EXEMPLO_SEGURADORA = 'Ex.: Porto Seguro';
export const SEGUROS_ROTULO_NUMERO = 'Número da apólice';
export const SEGUROS_ROTULO_INICIO = 'Início da vigência';
export const SEGUROS_ROTULO_FIM = 'Fim da vigência';
export const SEGUROS_ROTULO_PREMIO = 'Valor do prêmio (R$)';
export const SEGUROS_ROTULO_COBERTURA = 'Cobertura';
export const SEGUROS_EXEMPLO_COBERTURA = 'Ex.: Compreensiva, terceiros R$ 100 mil';
export const SEGUROS_TROCAR_VEICULO = 'Trocar veículo';
export const SEGUROS_BOTAO_CANCELAR = 'Cancelar';
export const SEGUROS_BOTAO_SALVAR = 'Salvar apólice';
export const SEGUROS_SUCESSO_CADASTRO = 'Apólice cadastrada.';
export const SEGUROS_SUCESSO_EDICAO = 'Apólice atualizada.';

export const SEGUROS_ERRO_VEICULO = 'Escolha o veículo da apólice.';
export const SEGUROS_ERRO_SEGURADORA = 'Informe a seguradora.';
export const SEGUROS_ERRO_SEGURADORA_TAMANHO = 'A seguradora deve ter no máximo 100 caracteres.';
export const SEGUROS_ERRO_NUMERO = 'Informe o número da apólice.';
export const SEGUROS_ERRO_NUMERO_TAMANHO = 'O número da apólice deve ter no máximo 30 caracteres.';
export const SEGUROS_ERRO_INICIO = 'Informe a data de início da vigência.';
export const SEGUROS_ERRO_FIM = 'Informe a data de fim da vigência.';
export const SEGUROS_ERRO_VIGENCIA = 'A data de fim da vigência deve ser posterior à data de início.';
export const SEGUROS_ERRO_PREMIO = 'O valor do prêmio deve ser maior que zero.';
export const SEGUROS_ERRO_PREMIO_PRECISAO = 'O valor do prêmio deve ter no máximo 8 dígitos inteiros e 2 casas decimais.';
export const SEGUROS_ERRO_COBERTURA_TAMANHO = 'A cobertura deve ter no máximo 200 caracteres.';

export const SEGUROS_VENCE_HOJE = 'Vence hoje';

/** Pílula com a contagem: "Todas (37)". Sem a contagem (carregando ou falhou), só o rótulo. */
export function textoPilula(rotulo: string, quantidade: number | undefined): string {
  return quantidade === undefined ? rotulo : `${rotulo} (${formatarNumero(quantidade)})`;
}

/** Selo do título da lista: "1 apólice" / "N apólices". */
export function textoQuantidadeApolices(quantidade: number): string {
  return quantidade === 1 ? '1 apólice' : `${formatarNumero(quantidade)} apólices`;
}

/** "Falta 1 dia" / "Faltam N dias" (embaixo da vigência). */
export function textoFaltam(dias: number): string {
  return dias === 1 ? 'Falta 1 dia' : `Faltam ${dias} dias`;
}

/** "Vencida há 1 dia" / "Vencida há N dias". */
export function textoVencidaHa(dias: number): string {
  return dias === 1 ? 'Vencida há 1 dia' : `Vencida há ${dias} dias`;
}

/** Texto depois da quantidade em negrito da frase de resumo: " cadastradas, incluindo as vencidas. " (com espaço no fim). */
export function textoResumoCadastradas(total: number): string {
  return total === 1 ? ' cadastrada, incluindo as vencidas. ' : ' cadastradas, incluindo as vencidas. ';
}

/**
 * Trecho da frase dos sinistros em aberto: "1 sinistro segue em aberto." ou "2 sinistros seguem em aberto.". O destacado
 * é o número com o nome, em negrito. Sem sinistros em aberto, a frase não existe (quem chama não a monta).
 */
export function textoSinistrosEmAberto(total: number): { destaque: string; restante: string } {
  if (total === 1) return { destaque: '1 sinistro', restante: ' segue em aberto.' };
  return { destaque: `${formatarNumero(total)} sinistros`, restante: ' seguem em aberto.' };
}

/**
 * Linha pequena sob a placa da apólice: "Jeep Renegade Longitude" (marca e modelo, como no desenho). Sem os dois campos
 * (API antiga) devolve nulo e a linha não aparece. Com só um deles, mostra o que veio.
 */
export function textoMarcaModelo(marca: string | null | undefined, modelo: string | null | undefined): string | null {
  const partes = [marca, modelo].map((parte) => (parte ?? '').trim()).filter((parte) => parte !== '');
  return partes.length > 0 ? partes.join(' ') : null;
}

/** Trecho da frase das que vencem em até 60 dias: o destacado (botão do filtro) e o restante da frase. */
export function textoResumoAVencer(total: number): { destaque: string; restante: string } {
  if (total === 1) return { destaque: '1 vence em até 60 dias', restante: ' e requer renovação imediata.' };
  return { destaque: `${formatarNumero(total)} vencem em até 60 dias`, restante: ' e requerem renovação imediata.' };
}

/** Período da vigência na tabela: "04/01/2026 a 04/01/2027" (datas já formatadas pelo servidor). */
export function textoPeriodoVigencia(inicio: string, fim: string): string {
  return `${inicio} a ${fim}`;
}

/** Texto que a barra da vigência leva para leitores de tela: "Vigência 93% decorrida". */
export function textoVigenciaDecorrida(percentual: number): string {
  return `Vigência ${percentual}% decorrida`;
}

