import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { lerIdLocadora, montarBuscaLocadora, PARAMETRO_LOCADORA_CONSULTA } from '../locadoraDaUrl';
import { useOpcoesLocadoras, type EstadoOpcoesLocadoras } from './useOpcoesLocadoras';

export { PARAMETRO_LOCADORA_CONSULTA } from '../locadoraDaUrl';

export interface ConsultaPlataforma {
  /** Verdadeiro para a equipe da plataforma (`ehEquipeSuporte`). Fora dela, o filtro e a coluna não aparecem. */
  ativo: boolean;
  /**
   * Locadora escolhida, ou null para "Todas". Null também fora da equipe e quando as opções falharam: a lista segue em
   * "Todas".
   */
  idLocadora: number | null;
  /** Escolhe a locadora (null volta para "Todas"). Não faz nada fora da equipe. */
  definirLocadora: (idLocadora: number | null) => void;
  /** Estado da consulta das opções do filtro (carregando, erro, dados). Só ligada para a equipe. */
  opcoes: EstadoOpcoesLocadoras;
}

/**
 * Filtro "Locadora" de uma tela padrão, para a equipe da plataforma. `aoTrocarLocadora` é chamado depois de trocar a
 * locadora, para a tela voltar à página 1 quando a página fica em estado da própria tela (e não na URL).
 */
export function useConsultaPlataforma(aoTrocarLocadora?: () => void): ConsultaPlataforma {
  const { ehEquipeSuporte } = usePermissoes();
  const [parametros, definirParametros] = useSearchParams();
  const opcoes = useOpcoesLocadoras(ehEquipeSuporte);
  const idLocadora =
    ehEquipeSuporte && !opcoes.isError ? lerIdLocadora(parametros.get(PARAMETRO_LOCADORA_CONSULTA)) : null;

  const definirLocadora = useCallback(
    (proximoId: number | null) => {
      if (!ehEquipeSuporte) return;
      definirParametros((atual) => montarBuscaLocadora(atual, proximoId));
      aoTrocarLocadora?.();
    },
    [ehEquipeSuporte, definirParametros, aoTrocarLocadora],
  );

  return { ativo: ehEquipeSuporte, idLocadora, definirLocadora, opcoes };
}
