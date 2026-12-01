/**
 * Textos da leitura da CNH na tela de cadastro e envio de documentos (tela 21). Sem a palavra "OCR" e sem a expressão
 * "inteligência artificial". O leitor de hoje é de teste e devolve sempre os mesmos dados: os textos não afirmam que os
 * dados vieram da CNH da pessoa.
 */

export const MENSAGEM_LEITURA_CNH_LENDO = 'Lendo a CNH…';

/**
 * Pílula verde na leitura normal (os dados são uma sugestão, não um fato). A tela não mostra o percentual de confiança:
 * o leitor de teste devolve sempre o mesmo número, e um número fixo não pode parecer medido.
 */
export const MENSAGEM_LEITURA_CNH_CONFERIR = 'Dados sugeridos pela leitura. Confira as informações e corrija se necessário.';

/** Quando o servidor pede conferência manual: mais ênfase, sem percentual. */
export const MENSAGEM_LEITURA_CNH_BAIXA_CONFIANCA = 'Não conseguimos ler com segurança. Confira os dados com atenção.';

/** A leitura rodou, mas não preencheu nenhum campo: a faixa não diz que leu dados. */
export const MENSAGEM_LEITURA_CNH_SEM_PREENCHIMENTO =
  'Leitura concluída. Nenhum campo vazio foi preenchido: confira os dados digitados.';

/** Falha da leitura (provedor, rede ou o servidor fora do ar): a pessoa digita. */
export const MENSAGEM_LEITURA_CNH_FALHOU = 'Não foi possível ler a CNH agora. Preencha os dados à mão.';

/** PDF ou arquivo acima de 4 MB: a leitura não roda. */
export const MENSAGEM_LEITURA_CNH_FORMATO = 'A leitura automática funciona só com imagem JPG ou PNG de até 4 MB. Preencha os dados à mão.';
