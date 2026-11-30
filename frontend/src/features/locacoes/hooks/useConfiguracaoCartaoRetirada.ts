import { useCallback, useEffect, useRef } from 'react';
import { buscarConfiguracaoCartaoRetirada } from '@/api/locacoes';

/** Configuration is fetched only by an eligible mounted card panel and never cached. */
export function useConfiguracaoCartaoRetirada(idReserva: number) {
  const requisicao = useRef<AbortController | null>(null);
  useEffect(() => () => { requisicao.current?.abort(); requisicao.current = null; }, [idReserva]);
  return useCallback(() => {
    requisicao.current?.abort();
    const controller = new AbortController();
    requisicao.current = controller;
    return buscarConfiguracaoCartaoRetirada(idReserva, controller.signal);
  }, [idReserva]);
}
