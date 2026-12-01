import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Campo, Icone } from '@/components/ui';
import {
  MENSAGEM_CUSTO_PERIODO_APLICAR,
  MENSAGEM_CUSTO_PERIODO_ATE,
  MENSAGEM_CUSTO_PERIODO_DE,
  MENSAGEM_CUSTO_PERIODO_GRUPO,
} from '@/lib/mensagensCustoResultadoFrota';
import type { PeriodoCustoResultado } from '@/types/custoResultadoFrota';
import { criarEsquemaPeriodo, type ValoresPeriodo } from '@/features/manutencao/custo-resultado/esquemaPeriodo';

const ESQUEMA_PERIODO = criarEsquemaPeriodo();

export interface SeletorPeriodoProps {
  /** Período do servidor na primeira carga (de e ate). Ausente quando a primeira resposta não chegou. */
  inicial: PeriodoCustoResultado | undefined;
  /** Chamado só com um período válido. O formulário nunca chama a API com datas inválidas. */
  aoAplicar: (periodo: PeriodoCustoResultado) => void;
}

/**
 * Pílula de período do desenho (14 e 10): duas datas e o botão de aplicar. Os campos nascem com o período do servidor
 * (sem o relógio do navegador). O erro de cada campo aparece nele, com `aria-invalid`.
 */
export function SeletorPeriodo({ inicial, aoAplicar }: SeletorPeriodoProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ValoresPeriodo>({
    resolver: zodResolver(ESQUEMA_PERIODO),
    defaultValues: { de: inicial?.de ?? '', ate: inicial?.ate ?? '' },
  });

  return (
    <form
      aria-label={MENSAGEM_CUSTO_PERIODO_GRUPO}
      noValidate
      onSubmit={handleSubmit((valores) => aoAplicar({ de: valores.de, ate: valores.ate }))}
      className="flex shrink-0 flex-wrap items-start gap-2 self-start rounded-sm bg-steel-fundo p-1.5 shadow-sm lg:flex-nowrap"
    >
      <div className="flex shrink-0 flex-wrap items-start gap-2 rounded-sm bg-branco px-3 py-1.5 shadow-sm lg:flex-nowrap">
        <div className="w-40">
          <Campo
            variante="frota"
            type="date"
            rotulo={MENSAGEM_CUSTO_PERIODO_DE}
            ocultarRotulo
            obrigatorio
            prefixo={<Icone nome="calendar_today" tamanho={16} className="text-frota-oficina" />}
            erro={errors.de?.message}
            {...register('de')}
          />
        </div>
        <div className="w-40">
          <Campo
            variante="frota"
            type="date"
            rotulo={MENSAGEM_CUSTO_PERIODO_ATE}
            ocultarRotulo
            obrigatorio
            prefixo={<Icone nome="calendar_today" tamanho={16} className="text-frota-oficina" />}
            erro={errors.ate?.message}
            {...register('ate')}
          />
        </div>
      </div>
      <button
        type="submit"
        className="h-8 shrink-0 rounded-sm bg-navy-profundo px-3 text-rotulo font-semibold text-branco transition-colors hover:bg-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-acao"
      >
        {MENSAGEM_CUSTO_PERIODO_APLICAR}
      </button>
    </form>
  );
}
