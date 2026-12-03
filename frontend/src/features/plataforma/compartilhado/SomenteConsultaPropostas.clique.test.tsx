// @vitest-environment jsdom
import { describe, it, vi } from 'vitest';
import { LIMITE_DO_TESTE_DE_CLIQUES, LISTA_PROPOSTAS, itensDeCliqueDaTela, passarPeloCaso } from './SomenteConsulta.fixture';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

describe('somente consulta: cada botão permitido, clicado (RF3-02)', () => {
  it.each(itensDeCliqueDaTela(LISTA_PROPOSTAS.componente).map((item) => [item.nome, item] as const))(
    '%s',
    (_nome, { caso, grupo }) => passarPeloCaso(caso, grupo),
    LIMITE_DO_TESTE_DE_CLIQUES,
  );
});
