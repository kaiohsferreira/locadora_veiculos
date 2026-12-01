import { api } from './client';
import type { RespostaPainelOperacionalHoje } from '@/types/painelOperacional';

const CAMINHO_PAINEL_HOJE = '/api/painel-operacional/hoje';

/** Retiradas e devoluções da locadora no dia corrente (contrato painel-retiradas-devolucoes v2). */
export async function buscarRetiradasDeHoje(signal?: AbortSignal): Promise<RespostaPainelOperacionalHoje> {
  const resposta = await api.get<RespostaPainelOperacionalHoje>(CAMINHO_PAINEL_HOJE, {
    signal,
    headers: { 'Cache-Control': 'no-cache, no-store' },
  });
  return resposta.data;
}
