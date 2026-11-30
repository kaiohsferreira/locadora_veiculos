import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Modal } from './Modal';
import { decidirFechamentoDialogo } from './fechamentoDialogo';

describe('decidirFechamentoDialogo (Esc, clique no fundo e fechamento nativo, com e sem a trava)', () => {
  const livre = { fechamentoBloqueado: false, fecharAoClicarFora: true };
  const travado = { fechamentoBloqueado: true, fecharAoClicarFora: true };

  it('sem a trava, o Esc, o clique no fundo e o fechamento nativo fecham (avisam o pai)', () => {
    expect(decidirFechamentoDialogo('esc', livre)).toBe('fechar');
    expect(decidirFechamentoDialogo('fundo', livre)).toBe('fechar');
    expect(decidirFechamentoDialogo('nativo', livre)).toBe('fechar');
  });

  it('com a trava, o Esc e o clique no fundo não fecham, e o fechamento nativo reabre o diálogo', () => {
    expect(decidirFechamentoDialogo('esc', travado)).toBe('manter');
    expect(decidirFechamentoDialogo('fundo', travado)).toBe('manter');
    expect(decidirFechamentoDialogo('nativo', travado)).toBe('reabrir');
  });

  it('clique no fundo desligado (fecharAoClicarFora=false) nunca fecha; o Esc continua valendo', () => {
    const semFundo = { fechamentoBloqueado: false, fecharAoClicarFora: false };

    expect(decidirFechamentoDialogo('fundo', semFundo)).toBe('manter');
    expect(decidirFechamentoDialogo('esc', semFundo)).toBe('fechar');
  });
});

describe('Modal', () => {
  it('sem a trava (padrão), o X continua ligado', () => {
    const html = renderToStaticMarkup(
      <Modal aberto aoFechar={() => undefined} titulo="Janela">
        conteúdo
      </Modal>,
    );

    expect(html).toContain('aria-label="Fechar"');
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*aria-label="Fechar"/);
  });

  it('com o fechamento travado, o X vem desligado', () => {
    const html = renderToStaticMarkup(
      <Modal aberto aoFechar={() => undefined} titulo="Janela" fechamentoBloqueado>
        conteúdo
      </Modal>,
    );

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Fechar"/);
  });

  it('fechado, não renderiza nada', () => {
    const html = renderToStaticMarkup(
      <Modal aberto={false} aoFechar={() => undefined} titulo="Janela">
        conteúdo
      </Modal>,
    );

    expect(html).toBe('');
  });
});
