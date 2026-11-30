import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DadosCaucaoAbertura } from '@/types/retirada';
import { tentativaAindaPertence, type MetadadosTentativaCartao, type TentativaCartaoRetirada } from '../retirada/memoriaCartaoRetirada';

export interface MemoriaCartaoRetirada {
  metadados: MetadadosTentativaCartao | null;
  vigente: () => boolean;
  obter: () => TentativaCartaoRetirada | null;
  guardar: (configuracao: string, payload: DadosCaucaoAbertura) => TentativaCartaoRetirada | null;
  limpar: (esperada: TentativaCartaoRetirada) => void;
  limparVinculo: () => void;
}

/** The payload stays in a ref; only non-sensitive UI metadata is rendered from state. */
export function useMemoriaCartaoRetirada(vinculo: string): MemoriaCartaoRetirada {
  const payload = useRef<TentativaCartaoRetirada | null>(null);
  const dono = useRef<string | null>(null);
  const [metadados, setMetadados] = useState<MetadadosTentativaCartao | null>(null);
  const [vinculoMetadados, setVinculoMetadados] = useState(vinculo);
  if (vinculoMetadados !== vinculo) { setVinculoMetadados(vinculo); setMetadados(null); }
  useEffect(() => {
    dono.current = vinculo;
    payload.current = null;
    return () => { if (dono.current === vinculo) { dono.current = null; payload.current = null; } };
  }, [vinculo]);
  const vigente = useCallback(() => dono.current === vinculo, [vinculo]);
  const obter = useCallback(() => dono.current === vinculo && payload.current?.vinculo === vinculo ? payload.current : null, [vinculo]);
  const guardar = useCallback((configuracao: string, dados: DadosCaucaoAbertura) => {
    if (dono.current !== vinculo) return null;
    const tentativa: TentativaCartaoRetirada = { vinculo, configuracao, payload: dados };
    payload.current = tentativa;
    setMetadados({ vinculo, configuracao });
    return tentativa;
  }, [vinculo]);
  const limpar = useCallback((esperada: TentativaCartaoRetirada) => {
    if (dono.current !== vinculo || esperada.vinculo !== vinculo || !tentativaAindaPertence(payload.current, esperada)) return;
    payload.current = null;
    setMetadados((anterior) => anterior?.vinculo === vinculo && anterior.configuracao === esperada.configuracao ? null : anterior);
  }, [vinculo]);
  const limparVinculo = useCallback(() => {
    if (dono.current !== vinculo) return;
    payload.current = null;
    setMetadados((anterior) => anterior?.vinculo === vinculo ? null : anterior);
  }, [vinculo]);
  const metadadosAtuais = metadados?.vinculo === vinculo ? metadados : null;
  return useMemo(() => ({ metadados: metadadosAtuais, vigente, obter, guardar, limpar, limparVinculo }), [metadadosAtuais, vigente, obter, guardar, limpar, limparVinculo]);
}
