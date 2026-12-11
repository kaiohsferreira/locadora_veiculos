import { Esqueleto } from '@/components/ui';
import { formatarNumero } from '@/lib/formatters';
import {
  MENSAGEM_EQUIPE_RESUMO_ADMINISTRADOR_PLURAL,
  MENSAGEM_EQUIPE_RESUMO_ADMINISTRADOR_SINGULAR,
  MENSAGEM_EQUIPE_RESUMO_ATIVOS_PLURAL,
  MENSAGEM_EQUIPE_RESUMO_ATIVOS_SINGULAR,
  MENSAGEM_EQUIPE_RESUMO_CADASTRADOS,
  MENSAGEM_EQUIPE_RESUMO_DE,
  MENSAGEM_EQUIPE_RESUMO_E,
  MENSAGEM_EQUIPE_RESUMO_INATIVOS_PLURAL,
  MENSAGEM_EQUIPE_RESUMO_INATIVOS_SINGULAR,
  mensagemEquipePlural,
} from '@/lib/mensagens';
import type { TotaisEquipe } from '@/types/equipe';

export interface ResumoEquipeProps {
  /** Totais da resposta da lista. Ausentes enquanto carrega ou quando a lista falhou. */
  totais: TotaisEquipe | undefined;
  carregando: boolean;
}

/**
 * Resumo da equipe em uma frase, com os números em negrito (no lugar dos três cartões de indicador do redesenho).
 * Exemplo: "5 funcionários ativos de 7 cadastrados, 2 inativos com acesso revogado e 1 administrador."
 */
export function ResumoEquipe({ totais, carregando }: ResumoEquipeProps) {
  if (totais === undefined) {
    return carregando ? <Esqueleto className="h-5 w-3/4 max-w-xl" /> : null;
  }

  const { totalAtivos, totalCadastrados, totalInativos, totalAdministradores } = totais;
  const negrito = 'font-semibold text-preto';

  return (
    <p className="text-[1.25rem] leading-[1.4] text-texto-apoio-escuro">
      <span className={negrito}>{formatarNumero(totalAtivos)}</span>{' '}
      {mensagemEquipePlural(totalAtivos, MENSAGEM_EQUIPE_RESUMO_ATIVOS_SINGULAR, MENSAGEM_EQUIPE_RESUMO_ATIVOS_PLURAL)}{' '}
      {MENSAGEM_EQUIPE_RESUMO_DE} <span className={negrito}>{formatarNumero(totalCadastrados)}</span>{' '}
      {MENSAGEM_EQUIPE_RESUMO_CADASTRADOS}, <span className={negrito}>{formatarNumero(totalInativos)}</span>{' '}
      {mensagemEquipePlural(totalInativos, MENSAGEM_EQUIPE_RESUMO_INATIVOS_SINGULAR, MENSAGEM_EQUIPE_RESUMO_INATIVOS_PLURAL)}{' '}
      {MENSAGEM_EQUIPE_RESUMO_E}{' '}
      <span className={negrito}>{formatarNumero(totalAdministradores)}</span>{' '}
      {mensagemEquipePlural(
        totalAdministradores,
        MENSAGEM_EQUIPE_RESUMO_ADMINISTRADOR_SINGULAR,
        MENSAGEM_EQUIPE_RESUMO_ADMINISTRADOR_PLURAL,
      )}
      .
    </p>
  );
}
