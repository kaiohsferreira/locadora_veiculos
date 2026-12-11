/**
 * Mensagens da vistoria de entrada com avarias (tela 19). Textos aprovados pelo Kaio em 26/11/2026 (anexo
 * aprovacao-eduardo-telas-26-11.md, "Aprovo como esta"). Reexportadas por `@/lib/mensagens`.
 * Textos de erro do servidor não entram aqui: a tela mostra só o texto do front, nunca o do backend.
 */

// Cabeçalho, trilha e vistoriador --------------------------------------------

export const MENSAGEM_VISTORIA_VISTORIADOR = 'Vistoriador responsável:';
export const MENSAGEM_VISTORIA_LOCACAO_ROTULO = 'Locação';
export const MENSAGEM_VISTORIA_LOCACAO_NUMERO = (idLocacao: number): string => `nº ${idLocacao}`;

/**
 * Frase de apoio do título da vistoria (protótipo BoVistoria.html): "Locação nº 972, Jeep Renegade Longitude, placa BRA2E19.
 * Vistoriador responsável: Rogério V.". Sem veículo, sem placa ou sem vistoriador, a parte some (o dado não veio da API).
 */
export function mensagemSubtituloVistoria(dados: {
  idLocacao: number;
  veiculo: string | null;
  placa: string | null;
  vistoriador: string | null;
}): string {
  const partes = [`${MENSAGEM_VISTORIA_LOCACAO_ROTULO} ${MENSAGEM_VISTORIA_LOCACAO_NUMERO(dados.idLocacao)}`];
  if (dados.veiculo) partes.push(dados.veiculo);
  if (dados.placa) partes.push(`placa ${dados.placa}`);
  const frase = `${partes.join(', ')}.`;
  return dados.vistoriador ? `${frase} ${MENSAGEM_VISTORIA_VISTORIADOR} ${dados.vistoriador}.` : frase;
}

// Diagrama -------------------------------------------------------------------

export const MENSAGEM_DIAGRAMA_DICA = 'Clique sobre o diagrama para posicionar um marcador no ponto da avaria.';
export const MENSAGEM_DIAGRAMA_SEM_AVARIAS = 'Sem avarias';
export const MENSAGEM_DIAGRAMA_REDEFINIR = 'Redefinir marcadores';
export const MENSAGEM_DIAGRAMA_LEGENDA_ATIVO = 'Ponto de avaria ativo';
export const MENSAGEM_DIAGRAMA_LEGENDA_CONFORME = 'Conforme, sem danos';
/** Título do mapa (protótipo BoVistoria.html, frase em minúsculas). */
export const MENSAGEM_DIAGRAMA_TITULO = 'Mapeamento de avarias por ângulos';
/** Parágrafo do mapa com a vistoria registrada (aprovado pelo Kaio em 26/11/2026). */
export const MENSAGEM_DIAGRAMA_LEITURA = 'Mapa da vistoria registrada.';

/** Nome acessível do quadrante: "Marcar avaria na Lateral Direita". */
export const mensagemMarcarNoAngulo = (rotuloAngulo: string): string => `Marcar avaria na ${rotuloAngulo}`;
/** Legenda e nome acessível do marcador: "Avaria 2" e "Avaria 2, Amassado, Média". */
export const mensagemRotuloAvaria = (numero: number): string => `Avaria ${numero}`;
export const mensagemNomeAcessivelAvaria = (numero: number, descricao: string, gravidade: string): string =>
  `Avaria ${numero}, ${descricao}, ${gravidade}`;
/** Balão do marcador, linha 1: "Avaria 2, Frente". O protótipo não tem balão; o separador é vírgula (sem "•" nos textos). */
export const mensagemBalaoAvariaTitulo = (numero: number, rotuloAngulo: string): string => `Avaria ${numero}, ${rotuloAngulo}`;
/** Balão do marcador, linha 2: "Amassado, Média". */
export const mensagemBalaoAvariaDetalhe = (descricao: string, gravidade: string): string => `${descricao}, ${gravidade}`;
/** Selo do marcador: "Marcador 2". */
export const mensagemSeloMarcador = (numero: number): string => `Marcador ${numero}`;
/** Régua do medidor de combustível, como no desenho 19 (texto fixo). */
export const REGUA_COMBUSTIVEL_VISTORIA = ['Vazio (0/8)', 'Cheio (8/8)'] as const;
/** Nome do ponto do medidor na vistoria, em frase. Os pontos sem nome mostram só a fração. */
const NOME_NIVEL_COMBUSTIVEL_VISTORIA: Readonly<Record<number, string>> = {
  8: 'tanque cheio',
  6: '3/4 de tanque',
  4: '1/2 tanque',
  2: '1/4 de tanque',
  0: 'tanque vazio',
};
/** Texto do medidor da vistoria: "8/8, tanque cheio (100%)"; sem nome, "5/8 (63%)". Antes era "8/8 • Tanque Cheio (100%)". */
export const mensagemNivelCombustivelVistoria = (oitavos: number, percentual: number): string => {
  const nome = NOME_NIVEL_COMBUSTIVEL_VISTORIA[oitavos];
  return nome ? `${oitavos}/8, ${nome} (${percentual}%)` : `${oitavos}/8 (${percentual}%)`;
};

/** Contagem no quadrante: "1 avaria" (protótipo), "Sem avarias" (protótipo) e "{n} avarias". */
export const mensagemContagemQuadrante = (quantidade: number): string => {
  if (quantidade === 0) return MENSAGEM_DIAGRAMA_SEM_AVARIAS;
  return quantidade === 1 ? '1 avaria' : `${quantidade} avarias`;
};

// Lista de avarias -----------------------------------------------------------

/** "3 Avarias Mapeadas" (desenho). Um item: "1 Avaria Mapeada" (aprovado em 26/11/2026). */
export const mensagemAvariasMapeadas = (quantidade: number): string =>
  quantidade === 1 ? '1 avaria mapeada' : `${quantidade} avarias mapeadas`;
export const MENSAGEM_AVARIA_ADICIONAR = 'Adicionar avaria';
export const MENSAGEM_AVARIA_LISTA_VAZIA = 'Nenhuma avaria mapeada ainda. Clique no diagrama ou use Adicionar avaria.';
/** Leitura (vistoria registrada) sem avarias (aprovado em 26/11/2026). */
export const MENSAGEM_AVARIA_LISTA_VAZIA_LEITURA = 'Nenhuma avaria registrada nesta vistoria.';
export const MENSAGEM_AVARIA_CARREGANDO = 'Carregando avarias…';
export const MENSAGEM_AVARIA_ERRO_LISTA = 'Não foi possível carregar as avarias.';
export const MENSAGEM_AVARIA_TOTAL = 'Total estimado de avarias';
export const MENSAGEM_AVARIA_CUSTO = 'Custo estimado do reparo';
/** Custo de uma avaria sem valor informado (protótipo BoVistoria.html). */
export const MENSAGEM_AVARIA_SEM_CUSTO = 'Não informado';
/** Título do cartão da avaria: o rótulo do ângulo. Sem ângulo (avaria antiga) (aprovado em 26/11/2026). */
export const MENSAGEM_AVARIA_SEM_ANGULO = 'Sem ângulo';
export const MENSAGEM_AVARIA_AVISO_NAO_REMOVE = 'Avarias já registradas não podem ser removidas.';
/** Foto com erro (erroFoto do servidor): o texto é o do front, aprovado para a tela 19 (mesmo da tela 05). */
export const MENSAGEM_AVARIA_FOTO_COM_ERRO = 'Não foi possível carregar esta foto. Se o problema continuar, remova a foto e envie de novo.';
/** Registro de avaria local sem foto enviada depois de a avaria ser gravada (502 do POST). */
export const MENSAGEM_AVARIA_FOTO_PENDENTE = 'A avaria foi registrada, mas a foto não foi enviada. Envie a foto de novo.';
/** Sem confirmação segura do POST, conferir a lista antes de qualquer novo registro. */
export const MENSAGEM_AVARIA_REGISTRO_NAO_CONFIRMADO = 'Não foi possível confirmar o registro desta avaria. Confira a lista de avarias registradas e, se ela não estiver lá, registre de novo.';
/** Progresso da vistoria: "Vistoria registrada. 2 de 3 avarias enviadas." */
export const mensagemProgressoAvarias = (enviadas: number, total: number): string =>
  `Vistoria registrada. ${enviadas} de ${total} avarias enviadas.`;
export const MENSAGEM_AVARIA_ENVIO_PARCIAL = 'Algumas avarias não foram enviadas. Tente de novo.';
/** Situação "Enviando…" de uma avaria local durante o envio (aprovado em 26/11/2026). */
export const MENSAGEM_AVARIA_ENVIANDO = 'Enviando…';
/** Ação de enviar a foto de uma avaria gravada sem arquivo (aprovado em 26/11/2026). */
export const MENSAGEM_AVARIA_ENVIAR_FOTO = 'Enviar foto';

/** Quilometragem acima da retirada: "Quilometragem 18 km acima da registrada na retirada (12.000 km)." */
export const mensagemKmAcimaDaRetirada = (diferenca: string, kmSaida: string): string =>
  `Quilometragem ${diferenca} km acima da registrada na retirada (${kmSaida}).`;

// Formulário da avaria -------------------------------------------------------

export const MENSAGEM_FORM_AVARIA_TITULO = 'Adicionar avaria';
export const MENSAGEM_FORM_AVARIA_ENVIAR = 'Adicionar avaria';
export const MENSAGEM_FORM_AVARIA_CANCELAR = 'Cancelar';
export const MENSAGEM_FORM_AVARIA_ANGULO = 'Ângulo';
export const MENSAGEM_FORM_AVARIA_SEM_ANGULO = 'Sem ângulo';
export const MENSAGEM_FORM_AVARIA_DESCRICAO = 'Descrição';
export const MENSAGEM_FORM_AVARIA_GRAVIDADE = 'Gravidade';
export const MENSAGEM_FORM_AVARIA_VALOR = 'Custo estimado do reparo (R$)';
export const MENSAGEM_FORM_AVARIA_FOTO = 'Foto da avaria';
export const MENSAGEM_FORM_AVARIA_DICA_POSICAO = 'Clique no diagrama para marcar o ponto exato.';
export const MENSAGEM_FORM_AVARIA_POSICAO_X = 'Posição X (%)';
export const MENSAGEM_FORM_AVARIA_POSICAO_Y = 'Posição Y (%)';
export const MENSAGEM_FORM_AVARIA_ESCOLHA_FOTO = 'Escolha a foto da avaria.';
export const MENSAGEM_FORM_AVARIA_ESCOLHA_GRAVIDADE = 'Escolha a gravidade da avaria.';
/** Posição: textos aprovados em 26/11/2026 (anexo de contratos N8, "Aprovo como esta"), iguais aos do servidor. */
export const MENSAGEM_FORM_AVARIA_POSICAO_INCOMPLETA = 'Informe o ângulo e as posições X e Y da avaria, ou deixe os três em branco.';
export const MENSAGEM_FORM_AVARIA_POSICAO_INVALIDA = 'A posição da avaria deve ser um número de 0 a 100, com até 2 casas decimais e ponto como separador.';

// Vistoria registrada e envio ------------------------------------------------

export const MENSAGEM_VISTORIA_REGISTRAR = 'Registrar vistoria de entrada';
export const MENSAGEM_VISTORIA_AVANCAR = 'Avançar para emissão de contrato';
export const MENSAGEM_VISTORIA_VOLTAR = 'Voltar para conferência';
export const MENSAGEM_VISTORIA_REGISTRO_FOTOS_TITULO = 'Registro fotográfico da inspeção';
export const MENSAGEM_VISTORIA_REGISTRO_FOTOS_APOIO = 'Cada avaria registrada leva uma foto.';
/** Título só para leitor de tela: o protótipo não mostra o título do bloco de odômetro, mas a seção continua nomeada. */
export const MENSAGEM_VISTORIA_ODOMETRO_TITULO = 'Odômetro e combustível';
export const MENSAGEM_VISTORIA_ODOMETRO_ROTULO = 'Quilometragem na retirada (km)';
export const MENSAGEM_VISTORIA_COMBUSTIVEL_ROTULO = 'Nível de combustível';
export const MENSAGEM_VISTORIA_COMBUSTIVEL_CAMPO = 'Nível de combustível (0 a 1)';
export const MENSAGEM_VISTORIA_TITULO = 'Vistoria e inspeção do veículo';
export const MENSAGEM_VISTORIA_MIGALHA = 'Vistoria';
/** Leitor de tela de cada situação da trilha de etapas (vistoria e contrato). A cor e o número sozinhos não bastam. */
export const MENSAGEM_TRILHA_DESCRICOES = {
  concluida: 'Etapa concluída',
  atual: 'Etapa atual',
  pendente: 'Etapa pendente',
} as const;
export const MENSAGEM_VISTORIA_DADOS_LEGENDA = 'Dados da vistoria de entrada';
export const MENSAGEM_VISTORIA_OBSERVACOES_ROTULO = 'Observações (opcional)';
export const MENSAGEM_VISTORIA_STATUS_REGISTRADA = 'Entrada registrada';
export const MENSAGEM_VISTORIA_REGISTRADA_EM = 'Registrada em';
export const MENSAGEM_VISTORIA_FUNCIONARIO = 'Funcionário responsável';
export const MENSAGEM_VISTORIA_KM_REGISTRADO = 'Quilometragem registrada';
export const MENSAGEM_VISTORIA_OBSERVACOES = 'Observações';

/** Estados próprios da consulta paginada; não indicam ausência de avarias. */
export const MENSAGEM_AVARIA_PAGINA_CARREGANDO = 'Carregando esta página de avarias…';
export const MENSAGEM_AVARIA_PAGINA_ERRO = 'Não foi possível carregar esta página de avarias.';
export const MENSAGEM_AVARIA_PAGINA_ITENS = 'avarias';
export const MENSAGEM_AVARIA_MAPEADAS_SEM_CONTAGEM = 'Avarias Mapeadas';
export const MENSAGEM_AVARIA_TOTAL_INDISPONIVEL = 'Indisponível';
