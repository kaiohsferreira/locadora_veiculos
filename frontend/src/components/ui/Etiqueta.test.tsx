import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Etiqueta, type TomEtiqueta } from './Etiqueta';
import type { StatusEtiqueta } from '@/types/enums';

describe('Etiqueta', () => {
  it('mostra o texto e a bolinha, na pílula da situação', () => {
    const html = renderToStaticMarkup(<Etiqueta rotulo="Vence em 30 dias" tom="pendente" />);
    expect(html).toContain('Vence em 30 dias');
    expect(html).toContain('rounded-pilula');
    expect(html).toContain('bg-situacao-pendente-fundo');
    expect(html).toContain('bg-situacao-pendente-bolinha');
  });

  it('cada tom usa a sua situação do redesign', () => {
    const esperado: Record<TomEtiqueta, string> = {
      sucesso: 'disponivel',
      pendente: 'pendente',
      perigo: 'atraso',
      neutro: 'neutra',
      reservada: 'reservada',
    };
    for (const [tom, situacao] of Object.entries(esperado)) {
      const html = renderToStaticMarkup(<Etiqueta rotulo="x" tom={tom as TomEtiqueta} />);
      expect(html).toContain(`bg-situacao-${situacao}-fundo`);
      expect(html).toContain(`text-situacao-${situacao}-texto`);
    }
  });

  it('um status fora do tipo (vindo da API) cai no tom neutro, em vez de sair sem cor', () => {
    const html = renderToStaticMarkup(<Etiqueta status={'STATUS_NOVO' as StatusEtiqueta} rotulo="Novo" />);
    expect(html).toContain('bg-situacao-neutra-fundo');
    expect(html).toContain('text-situacao-neutra-texto');
    expect(html).toContain('bg-situacao-neutra-bolinha');
    expect(html).toContain('>Novo<');
  });

  it('um status reservado aparece como reservado (azul), sempre com texto', () => {
    const html = renderToStaticMarkup(<Etiqueta status="RESERVADO" />);
    expect(html).toContain('bg-situacao-reservada-fundo');
    expect(html).toMatch(/>[^<]*Reservad[^<]*</);
  });
});
