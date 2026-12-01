/**
 * API de mentira para os testes de clique. Troca o `api` do `@/api/client` (Axios) por rotas fixas: cada teste diz a
 * resposta de "GET /api/x", "PATCH /api/x/1/encerrar" etc. Os ganchos, os esquemas Zod e os formulários são os de
 * verdade; só a rede some. Só vale para os arquivos `*.clique.test.tsx`, que declaram no topo:
 *
 *   vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));
 *
 * Rota sem resposta definida rejeita a chamada com erro, para o teste falhar em vez de passar em silêncio.
 * O histórico guarda cada chamada (método, caminho, corpo e parâmetros) para as asserções de envio.
 */
import { ErroApi, type ProblemDetails } from '@/types/api';

export type MetodoApi = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ChamadaApi {
  metodo: MetodoApi;
  caminho: string;
  corpo: unknown;
  parametros: unknown;
}

/** Resposta de uma rota: o dado que o servidor devolveria (pode ser uma promessa), ou uma rejeição (ver `falhaCom`). */
export type RespostaRota = (chamada: ChamadaApi) => unknown;

const rotas = new Map<string, RespostaRota>();
const historico: ChamadaApi[] = [];

function chaveRota(metodo: MetodoApi, caminho: string): string {
  return `${metodo} ${caminho}`;
}

/** Define a resposta de uma rota (substitui a anterior). */
export function definirRota(metodo: MetodoApi, caminho: string, resposta: RespostaRota): void {
  rotas.set(chaveRota(metodo, caminho), resposta);
}

/** Resposta fixa: o mesmo dado a cada chamada. */
export function respondeCom(dado: unknown): RespostaRota {
  return () => dado;
}

/** Respostas em sequência: a 1ª chamada recebe a 1ª resposta, a 2ª a 2ª, e a última se repete. */
export function respostasEmSequencia(...respostas: readonly RespostaRota[]): RespostaRota {
  let proxima = 0;
  return (chamada) => {
    const indice = Math.min(proxima, respostas.length - 1);
    proxima += 1;
    return respostas[indice](chamada);
  };
}

/** Rejeita a chamada com `ErroApi`, como o interceptador do cliente real faria. */
export function falhaCom(status: number, mensagem: string, erros?: Record<string, string[]>): RespostaRota {
  return (): never => {
    const problema: ProblemDetails = { status, detail: mensagem, errors: erros };
    throw new ErroApi({ status, mensagem, erros, problema });
  };
}

/**
 * Resposta que só chega quando o teste manda: enquanto não chega, a chamada fica pendente (envio em andamento).
 * `liberar` resolve com o dado; `recusar` rejeita com o erro dado.
 */
export function respostaAdiada(): {
  resposta: RespostaRota;
  liberar: (dado: unknown) => void;
  recusar: (erro: unknown) => void;
} {
  let resolver: (dado: unknown) => void = () => undefined;
  let rejeitar: (erro: unknown) => void = () => undefined;
  const promessa = new Promise<unknown>((res, rej) => {
    resolver = res;
    rejeitar = rej;
  });
  return {
    resposta: () => promessa,
    liberar: (dado) => resolver(dado),
    recusar: (erro) => rejeitar(erro),
  };
}

async function despachar(metodo: MetodoApi, caminho: string, corpo: unknown, parametros: unknown): Promise<{ data: unknown }> {
  const chamada: ChamadaApi = { metodo, caminho, corpo, parametros };
  historico.push(chamada);
  const resposta = rotas.get(chaveRota(metodo, caminho));
  if (resposta === undefined) {
    throw new Error(`Sem resposta definida na API de mentira para ${chaveRota(metodo, caminho)}.`);
  }
  const dado = await resposta(chamada);
  return { data: dado };
}

/** Chamadas feitas a um método e caminho, na ordem. Sem filtro de corpo: quem confere é o teste. */
export function chamadasDe(metodo: MetodoApi, caminho: string): ChamadaApi[] {
  return historico.filter((chamada) => chamada.metodo === metodo && chamada.caminho === caminho);
}

/** Esvazia rotas e histórico. Chamado depois de cada teste pelo auxiliar `@/test/clique`. */
export function limparApiDeMentira(): void {
  rotas.clear();
  historico.length = 0;
}

/** Forma do `api` do Axios que os módulos de `src/api` usam. */
export const apiDeMentira = {
  get: (caminho: string, configuracao?: { params?: unknown }) =>
    despachar('GET', caminho, undefined, configuracao?.params),
  // O sinal de cancelamento (`signal`) fica no histórico: o teste confere se a requisição antiga foi cancelada.
  post: (caminho: string, corpo?: unknown, configuracao?: { signal?: AbortSignal }) =>
    despachar('POST', caminho, corpo, configuracao?.signal !== undefined ? { signal: configuracao.signal } : undefined),
  patch: (caminho: string, corpo?: unknown) => despachar('PATCH', caminho, corpo, undefined),
  put: (caminho: string, corpo?: unknown) => despachar('PUT', caminho, corpo, undefined),
  delete: (caminho: string) => despachar('DELETE', caminho, undefined, undefined),
};
