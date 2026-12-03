/**
 * Esquemas Zod das telas de compras (regra F4: o front valida antes de chamar a API). Cada esquema chama a função pura que já
 * existe (`validarPeriodo`, `lerCodigoDaBusca`) e só traduz o motivo para a frase fixa da tela. O texto digitado nunca entra
 * na mensagem.
 */
import { z } from 'zod';
import {
  MENSAGEM_COMPRAS_CODIGO_ERRO_NUMERO,
  MENSAGEM_COMPRAS_CODIGO_ERRO_RESERVA,
  MENSAGEM_COMPRAS_ERRO_PERIODO_INCOMPLETO,
  MENSAGEM_COMPRAS_ERRO_PERIODO_INTERVALO,
  MENSAGEM_DADOS_INVALIDOS,
  mensagemComprasPeriodoLimite,
} from '@/lib/mensagens';
import { lerCodigoDaBusca } from './codigoDeBusca';
import { MESES_PERIODO_MAXIMO, validarPeriodo, type ErroPeriodo } from './periodo';

/** Valores do filtro de período, como o usuário digita ('yyyy-MM-dd' ou vazio). */
export interface ValoresPeriodoPlataforma {
  de: string;
  ate: string;
}

/** Valores do campo "Abrir pelo código", como digitados. */
export interface ValoresCodigoPlataforma {
  codigo: string;
}

/** Frase da tela para o motivo do erro de período (a mesma de sempre, com 12 meses do contrato). */
export function mensagemDoErroPeriodo(erro: ErroPeriodo): string {
  switch (erro) {
    case 'INCOMPLETO':
      return MENSAGEM_COMPRAS_ERRO_PERIODO_INCOMPLETO;
    case 'INTERVALO':
      return MENSAGEM_COMPRAS_ERRO_PERIODO_INTERVALO;
    case 'LIMITE':
      return mensagemComprasPeriodoLimite(MESES_PERIODO_MAXIMO);
    case 'FAIXA':
      return MENSAGEM_DADOS_INVALIDOS;
  }
}

/**
 * Esquema do período: as duas datas ou nenhuma, de <= ate, no máximo 12 meses, anos de 2000 a 2099. O erro fica na data que
 * falta (incompleto) ou na data final (os outros motivos).
 */
export function criarEsquemaPeriodoPlataforma() {
  return z.object({ de: z.string(), ate: z.string() }).superRefine((valores, ctx) => {
    const motivo = validarPeriodo(valores.de, valores.ate);
    if (motivo === null) return;
    const campo: 'de' | 'ate' = motivo === 'INCOMPLETO' && valores.de === '' ? 'de' : 'ate';
    ctx.addIssue({ code: 'custom', message: mensagemDoErroPeriodo(motivo), path: [campo] });
  });
}

/**
 * Esquema do código de abertura. Com prefixo (reserva) aceita AV-00123, av-123, #123 e 123; sem prefixo, só o número. A frase
 * de erro é a da aba (reserva ou número).
 */
export function criarEsquemaCodigoPlataforma(aceitaPrefixo: boolean) {
  const mensagem = aceitaPrefixo ? MENSAGEM_COMPRAS_CODIGO_ERRO_RESERVA : MENSAGEM_COMPRAS_CODIGO_ERRO_NUMERO;
  return z.object({ codigo: z.string() }).refine((valores) => lerCodigoDaBusca(valores.codigo, aceitaPrefixo) !== null, {
    error: mensagem,
    path: ['codigo'],
  });
}
