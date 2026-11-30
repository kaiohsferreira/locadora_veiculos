import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { abrirLocacao, buscarContextoRetirada } from '@/api/locacoes';
import type { ContextoRetirada, DadosCaucaoAbertura } from '@/types/retirada';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { obterUsuarioSessao } from '@/lib/sessao';
import { ErroApi } from '@/types/api';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import { identidadeSessaoCartao } from '../retirada/memoriaCartaoRetirada';
import { chaveFamiliaPainelOperacional } from './chavesPainelOperacional';
export const chaveRetirada = (id: number | null) => ['retirada', id] as const;
export function opcoesRetirada(id: number | null) {
  return { queryKey: chaveRetirada(id), queryFn: () => buscarContextoRetirada(id as number),
    enabled: id !== null, retry: false as const, staleTime: 0, gcTime: 0 };
}
export function useRetirada(id: number | null) { return useQuery(opcoesRetirada(id)); }
/**
 * Abertura da locação. A variável da mutação são os campos do cartão da caução: nulo sem caução (o POST leva só a
 * reserva, como antes) e preenchido com a caução exigida (locacao.contract.json v4, tela_16_v4.chamada).
 */
export function opcoesAbrirLocacao(cliente: ReturnType<typeof useQueryClient>, idReserva: number, vigente: () => boolean = () => true) {
  return {
    gcTime: 0,
    networkMode: 'always' as const,
    mutationFn: (caucao: DadosCaucaoAbertura | null) => abrirLocacao(caucao === null ? { idReserva } : { idReserva, caucao }),
    retry: false as const,
    onSuccess: async (locacao: Awaited<ReturnType<typeof abrirLocacao>>) => {
      if (!vigente()) return;
      await cliente.cancelQueries({ queryKey: chaveRetirada(idReserva) });
      if (!vigente()) return;
      cliente.setQueryData<ContextoRetirada>(chaveRetirada(idReserva), (anterior) =>
        anterior ? { ...anterior, idLocacaoExistente: locacao.idLocacao } : anterior);
      await cliente.invalidateQueries({ queryKey: chaveFamiliaPainelOperacional() });
      await cliente.invalidateQueries({ queryKey: ['reservas'] });
    },
    // Recupera também resposta perdida sem repetir automaticamente o POST.
    onError: async () => { if (!vigente()) return; await cliente.invalidateQueries({ queryKey: chaveRetirada(idReserva) }); },
  };
}
interface EnvioPendenteCartao { vinculo: string; dados: DadosCaucaoAbertura | null; }

export function useAbrirLocacao(idReserva: number) {
  const identidade = identidadeSessaoCartao(useAutenticacao().usuario);
  const vinculo = identidade + ':' + idReserva;
  const pendente = useRef<EnvioPendenteCartao | null>(null);
  const dono = useRef<string | null>(null);
  useEffect(() => {
    dono.current = vinculo;
    return () => { if (dono.current === vinculo) { dono.current = null; pendente.current = null; } };
  }, [vinculo]);
  const vigente = useCallback(() => dono.current === vinculo && identidadeSessaoCartao(obterUsuarioSessao()) === identidade, [vinculo, identidade]);
  const cliente = useQueryClient();
  const opcoes = opcoesAbrirLocacao(cliente, idReserva);
  const registro = useMutation({ ...opcoes,
    onSuccess: (locacao) => opcoesAbrirLocacao(cliente, idReserva, vigente).onSuccess(locacao),
    onError: () => opcoesAbrirLocacao(cliente, idReserva, vigente).onError(),
    mutationFn: () => {
    const envio = pendente.current;
    pendente.current = null;
    if (!vigente() || !envio || envio.vinculo !== vinculo) throw new ErroApi({ status: 409, mensagem: M.conflito });
    return opcoes.mutationFn(envio.dados);
  } });
  // Mutation variables are always void, and offline failures never enqueue a reconnect POST.
  return { ...registro, mutateAsync: (dados: DadosCaucaoAbertura | null) => {
    if (!vigente()) return Promise.reject(new ErroApi({ status: 409, mensagem: M.conflito }));
    pendente.current = { vinculo, dados };
    return registro.mutateAsync();
  } };
}
