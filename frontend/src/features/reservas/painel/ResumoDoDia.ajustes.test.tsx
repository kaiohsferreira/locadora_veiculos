import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ResumoDoDia } from './ResumoDoDia';
import type { ResumoPainelReservas } from './regrasPainelReservas';

vi.mock('@/api/client', () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

const RESUMO: ResumoPainelReservas = {
  retiradasTotal: 2,
  entregues: 1,
  pendentes: 1,
  progressoRetiradas: 50,
  devolucoesTotal: 1,
  devolucoesComAtraso: 0,
  devolucoesConcluidas: 0,
  progressoDevolucoes: 0,
  vistoriasPendentes: 1,
  progressoVistorias: 0,
  taxaOcupacaoTexto: '50,0%',
  anelOcupacao: 50,
  veiculosLocados: 1,
  totalVeiculos: 2,
};

/** Classes de hoje dos três cartões de contagem (sem a lista cortada). Não mudam para quem não é da equipe. */
const CARTAO_DE_HOJE = 'flex flex-col justify-between gap-3 rounded-xl bg-branco p-4 shadow-sm transition-shadow hover:shadow-md';

function resumo(listasCortadas?: boolean): string {
  return renderToStaticMarkup(
    <ResumoDoDia
      nomeLocadora={undefined}
      resumo={RESUMO}
      dataStr="30/11/2026"
      atualizadoAs="10:00"
      aoAtualizar={() => undefined}
      atualizando={false}
      listasCortadas={listasCortadas}
    />,
  );
}

/** Classes de abertura dos cartões de contagem (as seções de fundo branco, na ordem da tela). */
function classesDosCartoes(marcado: string): string[] {
  return [...marcado.matchAll(/<section aria-labelledby="[^"]*" class="([^"]*rounded-xl bg-branco[^"]*)">/g)].map((casamento) => casamento[1] ?? '');
}

describe('ResumoDoDia (ajuste 2): os números dos cartões alinhados quando a lista é cortada', () => {
  it('com listasCortadas, os três cartões trocam justify-between por justify-start', () => {
    const classes = classesDosCartoes(resumo(true));

    expect(classes).toHaveLength(3);
    for (const classe of classes) {
      expect(classe).toContain('justify-start');
      expect(classe).not.toContain('justify-between');
    }
    expect(classes[0]).toBe(CARTAO_DE_HOJE.replace('justify-between', 'justify-start'));
  });

  it('sem listasCortadas, cada cartão tem a className de hoje, inteira', () => {
    const classes = classesDosCartoes(resumo());

    expect(classes).toHaveLength(3);
    for (const classe of classes) {
      expect(classe).toBe(CARTAO_DE_HOJE);
    }
  });

  it('com listasCortadas no padrão (falso), o resultado é o mesmo de hoje', () => {
    const classes = classesDosCartoes(resumo(false));

    for (const classe of classes) {
      expect(classe).toBe(CARTAO_DE_HOJE);
    }
  });
});
