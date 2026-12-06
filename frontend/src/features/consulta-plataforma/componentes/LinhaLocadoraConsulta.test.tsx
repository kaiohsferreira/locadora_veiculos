import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import { LinhaLocadoraConsulta } from './LinhaLocadoraConsulta';

const OPCOES: OpcaoLocadoraConsulta[] = [
  { idLocadora: 1, nomeFantasia: 'Rota Sul Locadora', cidade: 'Campinas', uf: 'SP', desativada: false },
  { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
];

const ROTULO_CLASSES = 'class="text-micro font-semibold uppercase tracking-wider text-texto-apoio">Locadora<';

describe('LinhaLocadoraConsulta', () => {
  it('mostra o rótulo "Locadora" no estilo de rótulo dos cartões e a célula com cidade/UF', () => {
    const html = renderToStaticMarkup(
      <LinhaLocadoraConsulta crua={{ idLocadora: 1, nomeLocadora: 'Rota Sul' }} opcoes={OPCOES} />,
    );

    expect(html).toContain(ROTULO_CLASSES);
    expect(html).toContain('>Rota Sul<');
    expect(html).toContain('>Campinas/SP<');
  });

  it('a locadora desativada leva a marca "(desativada)" vinda da opção', () => {
    const html = renderToStaticMarkup(
      <LinhaLocadoraConsulta crua={{ idLocadora: 2, nomeLocadora: 'Velha Frota' }} opcoes={OPCOES} />,
    );

    expect(html).toContain('(desativada)');
  });

  it('sem opções carregadas, mostra o rótulo e só o nome da linha', () => {
    const html = renderToStaticMarkup(
      <LinhaLocadoraConsulta crua={{ idLocadora: 1, nomeLocadora: 'Rota Sul' }} opcoes={undefined} />,
    );

    expect(html).toContain(ROTULO_CLASSES);
    expect(html).toContain('>Rota Sul<');
    expect(html).not.toContain('Campinas');
  });

  it('sem locadora nenhuma (sem id e sem nome), a linha não aparece no cartão', () => {
    const html = renderToStaticMarkup(
      <LinhaLocadoraConsulta crua={{ idLocadora: null, nomeLocadora: null }} opcoes={OPCOES} />,
    );

    expect(html).toBe('');
  });
});
