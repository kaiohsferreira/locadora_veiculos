import { useEffect, useState } from 'react';
import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { buscarRetiradasDeHoje } from '@/api/painelOperacional';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import type { UsuarioSessao } from '@/types/autenticacao';
import { chaveRetiradasDeHoje } from './chavesPainelOperacional';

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

/** O painel e a entrada da retirada compartilham os dados dentro de uma mesma sessão. */
export function opcoesRetiradasDeHoje(usuario: UsuarioSessao | null, sessaoLiberada = true) {
  const sessao = usuario?.perfil === 'funcionario' ? chaveDaSessao(usuario) : null;
  return queryOptions<Awaited<ReturnType<typeof buscarRetiradasDeHoje>>>({
    queryKey: chaveRetiradasDeHoje(sessao),
    queryFn: sessao === null || !sessaoLiberada ? skipToken : ({ signal }) => buscarRetiradasDeHoje(signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
  });
}

export function useRetiradasDeHoje() {
  const { usuario } = useAutenticacao();
  const [usuarioLiberado, liberarUsuario] = useState<UsuarioSessao | null>(null);

  // O provedor limpa o cache em um effect quando outra aba troca a sessão.
  useEffect(() => {
    let cancelado = false;
    queueMicrotask(() => {
      if (!cancelado) liberarUsuario(usuario);
    });
    return () => { cancelado = true; };
  }, [usuario]);

  return useQuery(opcoesRetiradasDeHoje(usuario, usuario === usuarioLiberado));
}
