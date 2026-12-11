import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Botao, Campo } from '@/components/ui';
import { CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM } from '@/components/ui/estilosCampo';
import {
  MENSAGEM_COMPRAS_PERIODO_APLICAR,
  MENSAGEM_COMPRAS_PERIODO_ATE,
  MENSAGEM_COMPRAS_PERIODO_DE,
  MENSAGEM_COMPRAS_SEM_PERIODO,
  mensagemComprasPeriodoAplicado,
} from '@/lib/mensagens';
import { formatarDataPlataforma } from './datasPlataforma';
import { criarEsquemaPeriodoPlataforma, type ValoresPeriodoPlataforma } from './esquemasPlataforma';

const ESQUEMA_PERIODO = criarEsquemaPeriodoPlataforma();

/** Período que o servidor aplicou: as duas datas ('yyyy-MM-dd') ou nulas (sem limite de data). */
export interface PeriodoAplicado {
  de: string | null;
  ate: string | null;
}

export interface FiltroPeriodoPlataformaProps {
  /** Período devolvido pelo servidor. Os campos mostram este período; nunca o relógio do navegador. */
  aplicado: PeriodoAplicado | undefined;
  /** Chamado só com um período válido. Sem datas, chega um objeto vazio (quem decide é o servidor). */
  aoAplicar: (periodo: { de?: string; ate?: string }) => void;
  /**
   * `emLinha` (acrescentado em 11/12/2026): De, Até e Aplicar entram na mesma linha dos filtros da lista (protótipo `.flt`),
   * com o botão principal preto. Sem ela, o formulário sai em bloco, como antes (a visão geral usa assim).
   */
  emLinha?: boolean;
  /**
   * `sobrePreto` (acrescentado em 11/12/2026): o filtro fica dentro de um bloco preto (protótipo PlVisao.html, "No período").
   * Campos com a variante sobre preto, o Aplicar cheio em branco (`sobrePretoCheio`, como no protótipo) e a linha do período em tom claro. Sem ela, as cores
   * são as de sempre.
   */
  sobrePreto?: boolean;
}

/**
 * Duas datas e o botão Aplicar. O Zod valida antes de qualquer chamada: o erro aparece junto da data e o servidor não é
 * chamado. A linha abaixo diz qual período valeu: o que o servidor devolveu, ou "Sem período: todos os registros." quando não
 * há datas.
 */
export function FiltroPeriodoPlataforma({
  aplicado,
  aoAplicar,
  emLinha = false,
  sobrePreto = false,
}: FiltroPeriodoPlataformaProps) {
  const varianteCampo = sobrePreto ? 'sobrePreto' : undefined;
  const de = aplicado?.de ?? '';
  const ate = aplicado?.ate ?? '';
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ValoresPeriodoPlataforma>({
    resolver: zodResolver(ESQUEMA_PERIODO),
    defaultValues: { de, ate },
  });

  // Quando chega um período novo do servidor, os campos seguem o que ele devolveu (sem o relógio do navegador).
  const chaveAplicado = `${de}|${ate}`;
  useEffect(() => {
    const [deAplicado, ateAplicado] = chaveAplicado.split('|');
    reset({ de: deAplicado, ate: ateAplicado });
  }, [chaveAplicado, reset]);

  function aoEnviar(valores: ValoresPeriodoPlataforma) {
    aoAplicar(valores.de === '' ? {} : { de: valores.de, ate: valores.ate });
  }

  const linhaDoPeriodo =
    aplicado !== undefined && aplicado.de !== null && aplicado.ate !== null
      ? mensagemComprasPeriodoAplicado(formatarDataPlataforma(aplicado.de), formatarDataPlataforma(aplicado.ate))
      : MENSAGEM_COMPRAS_SEM_PERIODO;

  const corLinha = sobrePreto ? 'text-sobre-preto-apagado' : 'text-texto-secundario';

  if (emLinha) {
    // Modo em linha: o formulário não ocupa caixa própria (`contents`), e os campos entram na linha dos filtros de quem o monta.
    return (
      <div className="contents">
        <form noValidate onSubmit={handleSubmit(aoEnviar)} className="contents">
          <div className="w-full sm:w-40">
            <Campo
              type="date"
              rotulo={MENSAGEM_COMPRAS_PERIODO_DE}
              min="2000-01-01"
              max="2099-12-31"
              altura="filtro"
              variante={varianteCampo}
              erro={errors.de?.message}
              {...register('de')}
            />
          </div>
          <div className="w-full sm:w-40">
            <Campo
              type="date"
              rotulo={MENSAGEM_COMPRAS_PERIODO_ATE}
              min="2000-01-01"
              max="2099-12-31"
              altura="filtro"
              variante={varianteCampo}
              erro={errors.ate?.message}
              {...register('ate')}
            />
          </div>
          <Botao
            type="submit"
            variante={sobrePreto ? 'sobrePretoCheio' : 'primario'}
            tamanho="medio"
            className={`w-full sm:w-auto ${CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM}`}
          >
            {MENSAGEM_COMPRAS_PERIODO_APLICAR}
          </Botao>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <form noValidate onSubmit={handleSubmit(aoEnviar)} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start">
        <div className="w-full sm:w-40">
          <Campo
            type="date"
            rotulo={MENSAGEM_COMPRAS_PERIODO_DE}
            min="2000-01-01"
            max="2099-12-31"
            variante={varianteCampo}
            erro={errors.de?.message}
            {...register('de')}
          />
        </div>
        <div className="w-full sm:w-40">
          <Campo
            type="date"
            rotulo={MENSAGEM_COMPRAS_PERIODO_ATE}
            min="2000-01-01"
            max="2099-12-31"
            variante={varianteCampo}
            erro={errors.ate?.message}
            {...register('ate')}
          />
        </div>
        <Botao
          type="submit"
          variante={sobrePreto ? 'sobrePretoCheio' : 'contorno'}
          className={`w-full sm:w-auto ${CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM}`}
        >
          {MENSAGEM_COMPRAS_PERIODO_APLICAR}
        </Botao>
      </form>
      {aplicado !== undefined && <p className={`text-corpo-denso ${corLinha}`}>{linhaDoPeriodo}</p>}
    </div>
  );
}
