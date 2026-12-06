import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { LocadoraCruaDaLinha, OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import { colunaLocadora } from './colunaLocadora';

interface LinhaTeste {
  id: number;
  locadora: LocadoraCruaDaLinha;
}

const OPCOES: OpcaoLocadoraConsulta[] = [
  { idLocadora: 1, nomeFantasia: 'Rota Sul Locadora', cidade: 'Campinas', uf: 'SP', desativada: false },
  { idLocadora: 2, nomeFantasia: 'Velha Frota', cidade: 'Santos', uf: 'SP', desativada: true },
];

/** `opcoes` é obrigatório de propósito: `undefined` quer dizer "sem opções", e não um valor padrão. */
function celula(locadora: LocadoraCruaDaLinha, opcoes: readonly OpcaoLocadoraConsulta[] | undefined): string {
  const coluna = colunaLocadora<LinhaTeste>((linha) => linha.locadora, opcoes);
  return renderToStaticMarkup(<>{coluna.renderizar({ id: 1, locadora })}</>);
}

describe('colunaLocadora', () => {
  it('o cabeçalho é "Locadora"', () => {
    const coluna = colunaLocadora<LinhaTeste>((linha) => linha.locadora, OPCOES);
    expect(coluna.titulo).toBe('Locadora');
    expect(coluna.chave).toBe('locadora');
  });

  it('com as opções carregadas, a célula mostra o nome da linha e cidade/UF da opção, com o título inteiro', () => {
    const html = celula({ idLocadora: 1, nomeLocadora: 'Rota Sul' }, OPCOES);

    expect(html).toContain('>Rota Sul<');
    expect(html).toContain('>Campinas/SP<');
    expect(html).toContain('title="Rota Sul"');
  });

  it('a marca "(desativada)" vem da opção, não da linha', () => {
    expect(celula({ idLocadora: 2, nomeLocadora: 'Velha Frota' }, OPCOES)).toContain('(desativada)');
    expect(celula({ idLocadora: 1, nomeLocadora: 'Rota Sul' }, OPCOES)).not.toContain('(desativada)');
  });

  it('sem opções (carregando ou com erro), a célula mostra só o nome da linha', () => {
    const html = celula({ idLocadora: 1, nomeLocadora: 'Rota Sul' }, undefined);

    expect(html).toContain('>Rota Sul<');
    expect(html).not.toContain('Campinas');
    expect(html).not.toContain('(desativada)');
  });

  it('id fora das opções carregadas: só o nome da linha', () => {
    const html = celula({ idLocadora: 99, nomeLocadora: 'Outra locadora' }, OPCOES);

    expect(html).toContain('>Outra locadora<');
    expect(html).not.toContain('/SP');
  });

  it('sem id e sem nome, a célula fica vazia', () => {
    expect(celula({ idLocadora: null, nomeLocadora: null }, OPCOES)).toBe('');
  });
});
