import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { obterReserva } from '@/api/reservas';
import { CHAVE_RESERVAS } from '@/features/area-cliente/hooks/useMinhasReservas';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import type { UsuarioSessao } from '@/types/autenticacao';

const chavesPorSessao = new WeakMap<UsuarioSessao, number>();
let ultimaChave = 0;

function chaveDaSessao(usuario: UsuarioSessao | null): number | null {
  if (!usuario) return null;
  const existente = chavesPorSessao.get(usuario);
  if (existente !== undefined) return existente;

  const nova = ++ultimaChave;
  chavesPorSessao.set(usuario, nova);
  return nova;
}

export function useReserva(idReserva: number) {
  const { usuario, autenticado } = useAutenticacao();
  const [usuarioLiberado, liberarUsuario] = useState<UsuarioSessao | null>(null);

  // O provedor limpa as consultas em um effect quando outra aba muda o usuário.
  // Aguarda esse commit antes de iniciar a consulta com a nova sessão.
  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (!cancelado) liberarUsuario(usuario);
    });
    return () => { cancelado = true; };
  }, [usuario]);

  return useQuery({
    queryKey: [CHAVE_RESERVAS, 'detalhe', idReserva, chaveDaSessao(usuario)],
    queryFn: ({ signal }) => obterReserva(idReserva, signal),
    enabled: autenticado && usuario !== null && usuario === usuarioLiberado,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
