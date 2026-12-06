import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BarraFiltrosListagemFrota, type BarraFiltrosListagemFrotaProps } from './BarraFiltrosListagemFrota';

/** Classes de hoje do contêiner de fora e da barra interna (sem o filtro da equipe). Não mudam para quem não é da equipe. */
const EXTERNO_DE_HOJE =
  'flex flex-col gap-4 rounded-cartao bg-branco p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between';
const INTERNO_DE_HOJE = 'flex w-full flex-1 flex-col items-center gap-2 sm:flex-row sm:flex-wrap lg:w-auto';

function barra(parcial: Partial<BarraFiltrosListagemFrotaProps> = {}): string {
  return renderToStaticMarkup(
    <BarraFiltrosListagemFrota
      busca=""
      aoMudarBusca={() => undefined}
      opcoesCategoria={[]}
      idCategoria=""
      aoMudarCategoria={() => undefined}
      erroCategorias={false}
      aoTentarCategorias={() => undefined}
      status=""
      aoMudarStatus={() => undefined}
      podeLimpar={false}
      aoLimpar={() => undefined}
      {...parcial}
    />,
  );
}

describe('BarraFiltrosListagemFrota (ajuste 4): alinhamento pelo topo só com o filtro da equipe', () => {
  it('com filtroLocadora, o contêiner de fora alinha pelo topo em lg e a barra interna também', () => {
    const marcado = barra({ filtroLocadora: <span>Filtro da locadora</span> });

    expect(marcado.startsWith(`<div class="flex flex-col gap-4 rounded-cartao bg-branco p-4 shadow-sm lg:flex-row lg:items-start lg:justify-between">`)).toBe(true);
    expect(marcado).toContain(`<div class="flex w-full flex-1 flex-col items-start gap-2 sm:flex-row sm:flex-wrap lg:w-auto">`);
    expect(marcado).not.toContain(`lg:items-center lg:justify-between">`);
    expect(marcado).not.toContain(`flex-col items-center gap-2 sm:flex-row`);
  });

  it('com filtroLocadora, o filtro aparece no lugar dele, depois do status', () => {
    const marcado = barra({ filtroLocadora: <span>Filtro da locadora</span> });

    expect(marcado).toContain('<div class="w-full sm:w-52"><span>Filtro da locadora</span></div>');
  });

  it('sem filtroLocadora, as duas classes são as de hoje, inteiras (quem não é da equipe não muda)', () => {
    const marcado = barra();

    expect(marcado.startsWith(`<div class="${EXTERNO_DE_HOJE}">`)).toBe(true);
    expect(marcado).toContain(`<div class="${INTERNO_DE_HOJE}">`);
    expect(marcado).not.toContain('lg:items-start');
    expect(marcado).not.toContain('Filtro da locadora');
  });
});
