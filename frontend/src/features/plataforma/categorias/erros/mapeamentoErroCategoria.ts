import { obterMensagemErro } from '@/lib/erros';
import { TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO, TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO } from '@/lib/mensagensPlataforma';
import { ErroApi } from '@/types/api';

/** Campos do formulário de categoria que podem receber erro. */
export type CampoCategoria = 'nome' | 'descricao' | 'valorDiariaBase';

/** Erro por campo, já com a frase pronta para mostrar embaixo do campo. */
export type ErrosCamposCategoria = Partial<Record<CampoCategoria, string>>;

/** Resultado da leitura do erro: o que vai para um campo e o que vai para o aviso geral (nunca os dois). */
export interface ResultadoErroCategoria {
  campos: ErrosCamposCategoria;
  aviso: string | null;
}

/** Nome do campo do servidor (sem diferenciar maiúsculas) para o campo do formulário. */
const CAMPOS_CONHECIDOS: Readonly<Record<string, CampoCategoria>> = {
  nome: 'nome',
  descricao: 'descricao',
  valordiariabase: 'valorDiariaBase',
};

/** Erros de campo do 400 que o formulário conhece, com a primeira frase de cada um. */
function camposDoServidor(erros: Record<string, string[]>): ErrosCamposCategoria {
  const campos: ErrosCamposCategoria = {};
  for (const [nomeServidor, mensagens] of Object.entries(erros)) {
    const campo = CAMPOS_CONHECIDOS[nomeServidor.toLowerCase()];
    if (campo !== undefined && mensagens.length > 0 && campos[campo] === undefined) {
      campos[campo] = mensagens[0];
    }
  }
  return campos;
}

/**
 * Lê o erro de criar ou editar categoria. O 409 de nome repetido vai para o campo Nome (o formulário continua aberto).
 * Um 400 com campo conhecido vai para o campo. Um 400 sem campo conhecido com a frase de nome obrigatório (o nome ficou
 * vazio depois da normalização do servidor) também vai para o campo Nome. O resto é aviso geral: a mensagem pronta de
 * `obterMensagemErro`. A leitura é pelo texto do servidor (o contrato não traz código).
 */
export function interpretarErroCategoria(erro: unknown): ResultadoErroCategoria {
  if (erro instanceof ErroApi && erro.status === 409 && erro.mensagem === TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO) {
    return { campos: { nome: TEXTO_SERVIDOR_CATEGORIA_NOME_DUPLICADO }, aviso: null };
  }
  if (erro instanceof ErroApi && erro.status === 400 && erro.erros !== undefined) {
    const campos = camposDoServidor(erro.erros);
    if (Object.keys(campos).length > 0) return { campos, aviso: null };
  }
  if (erro instanceof ErroApi && erro.status === 400 && erro.mensagem === TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO) {
    return { campos: { nome: TEXTO_SERVIDOR_CATEGORIA_NOME_OBRIGATORIO }, aviso: null };
  }
  return { campos: {}, aviso: obterMensagemErro(erro) };
}
