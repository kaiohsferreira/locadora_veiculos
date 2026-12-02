import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import { AutenticacaoContexto, type AutenticacaoContextoValor } from '@/routes/autenticacao/AutenticacaoContexto';
import { LayoutPublico } from './LayoutPublico';

const sessaoVisitante: AutenticacaoContextoValor = {
  usuario: null,
  autenticado: false,
  autenticacaoIgnorada: false,
  entrar: () => undefined,
  sair: () => undefined,
  possuiPerfil: () => false,
};

function renderizar(rota: string) {
  return renderToStaticMarkup(
    <StaticRouter location={rota}>
      <AutenticacaoContexto.Provider value={sessaoVisitante}>
        <LayoutPublico />
      </AutenticacaoContexto.Provider>
    </StaticRouter>,
  );
}

describe('navegação móvel da busca pública', () => {
  it.each(['/', '/veiculos?dataRetirada=2099-06-10'])('liga atalhos reais ao carregar %s', (rota) => {
    const html = renderizar(rota);
    const atalhos = html.match(/<nav aria-label="Navegação rápida de aluguel"[\s\S]*?<\/nav>/)?.[0];

    expect(atalhos).toContain('md:hidden');
    expect(atalhos).toContain('href="/"');
    expect(atalhos).toContain('href="/seminovos"');
    expect(atalhos).toContain('href="/minhas-reservas"');
    const idMenu = atalhos?.match(/aria-controls="([^"]+)"/)?.[1];
    expect(idMenu).toBeTruthy();
    expect(html).toContain(`id="${idMenu}" aria-label="Navegação principal (celular)"`);
    expect(atalhos).toContain(rota === '/' ? 'aria-current="page"' : 'aria-current="true"');
  });

  it.each(['/seminovos', '/veiculos/7', '/reservas/checkout/7', '/minhas-reservas'])(
    'mantém a navegação pública normal em %s',
    (rota) => expect(renderizar(rota)).not.toContain('Navegação rápida de aluguel'),
  );
});
