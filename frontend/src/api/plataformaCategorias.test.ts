import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chamadasDe, definirRota, limparApiDeMentira, respondeCom } from '@/test/apiDeMentira';
import { alterarSituacaoCategoria, listarCategoriasPlataforma, montarParametrosCategoriasPlataforma } from './plataformaCategorias';
import { criarCategoria, editarCategoria } from './categorias';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/categorias';
const CAMINHO_SITUACAO = `${CAMINHO_LISTA}/7/situacao`;
const CAMINHO_CATEGORIAS = '/api/categorias';

beforeEach(() => {
  limparApiDeMentira();
});

describe('montarParametrosCategoriasPlataforma', () => {
  it('envia situacao, pagina e tamanhoPagina', () => {
    expect(montarParametrosCategoriasPlataforma({ pagina: 3, tamanhoPagina: 20, situacao: 'DESATIVADAS' })).toEqual({
      situacao: 'DESATIVADAS',
      pagina: 3,
      tamanhoPagina: 20,
    });
  });
});

describe('listarCategoriasPlataforma', () => {
  it('faz GET na rota da plataforma com a situação e a página', async () => {
    const pagina = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 };
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina));

    const resposta = await listarCategoriasPlataforma({ pagina: 1, tamanhoPagina: 20, situacao: 'ATIVAS' });

    expect(resposta).toEqual(pagina);
    const chamadas = chamadasDe('GET', CAMINHO_LISTA);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].parametros).toEqual({ situacao: 'ATIVAS', pagina: 1, tamanhoPagina: 20 });
  });
});

describe('alterarSituacaoCategoria', () => {
  it('desativa com PATCH e corpo { ativo: false }', async () => {
    definirRota('PATCH', CAMINHO_SITUACAO, respondeCom(undefined));

    await alterarSituacaoCategoria(7, false);

    const chamadas = chamadasDe('PATCH', CAMINHO_SITUACAO);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo).toEqual({ ativo: false });
  });

  it('reativa com PATCH e corpo { ativo: true }', async () => {
    definirRota('PATCH', CAMINHO_SITUACAO, respondeCom(undefined));

    await alterarSituacaoCategoria(7, true);

    expect(chamadasDe('PATCH', CAMINHO_SITUACAO)[0].corpo).toEqual({ ativo: true });
  });
});

describe('criarCategoria e editarCategoria (contrato categoria v4)', () => {
  const requisicao = { nome: 'Pickup', descricao: null, valorDiariaBase: 250 };

  it('criar faz POST em /api/categorias com o corpo', async () => {
    definirRota('POST', CAMINHO_CATEGORIAS, respondeCom({ idCategoria: 9, ...requisicao, valorDiariaBaseStr: 'R$ 250,00' }));

    await criarCategoria(requisicao);

    const chamadas = chamadasDe('POST', CAMINHO_CATEGORIAS);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo).toEqual(requisicao);
  });

  it('editar faz PUT em /api/categorias/{id} com o corpo', async () => {
    definirRota('PUT', `${CAMINHO_CATEGORIAS}/9`, respondeCom(undefined));

    await editarCategoria(9, requisicao);

    const chamadas = chamadasDe('PUT', `${CAMINHO_CATEGORIAS}/9`);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo).toEqual(requisicao);
  });
});
