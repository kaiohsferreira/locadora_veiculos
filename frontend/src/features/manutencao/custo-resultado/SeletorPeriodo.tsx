import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Botao, Campo } from '@/components/ui';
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
 * Período do resultado (protótipo BoCustos.html): duas datas com rótulo visível e o botão Aplicar. Os campos nascem com o
 * período do servidor (sem o relógio do navegador). O erro de cada campo aparece nele, com `aria-invalid`.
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
      className="flex flex-wrap items-end gap-2.5"
    >
      <div className="w-full sm:w-48">
        <Campo
          type="date"
          rotulo={MENSAGEM_CUSTO_PERIODO_DE}
          obrigatorio
          altura="filtro"
          erro={errors.de?.message}
          {...register('de')}
        />
      </div>
      <div className="w-full sm:w-48">
        <Campo
          type="date"
          rotulo={MENSAGEM_CUSTO_PERIODO_ATE}
          obrigatorio
          altura="filtro"
          erro={errors.ate?.message}
          {...register('ate')}
        />
      </div>
      <Botao type="submit" variante="primario" tamanho="medio">
        {MENSAGEM_CUSTO_PERIODO_APLICAR}
      </Botao>
    </form>
  );
}
