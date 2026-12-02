import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chamadasDe, definirRota, limparApiDeMentira, respondeCom } from '@/test/apiDeMentira';
import {
  alterarSituacaoLocadora,
  buscarLocadoraPlataforma,
  listarLocadorasPlataforma,
  montarParametrosLocadorasPlataforma,
} from './plataformaLocadoras';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/locadoras';
const CAMINHO_SITUACAO = `${CAMINHO_LISTA}/7/situacao`;

beforeEach(() => {
  limparApiDeMentira();
});

describe('montarParametrosLocadorasPlataforma', () => {
  it('envia situação, página e tamanho; a busca só quando existe', () => {
    expect(montarParametrosLocadorasPlataforma({ pagina: 3, tamanhoPagina: 20, situacao: 'DESATIVADAS' })).toEqual({
      situacao: 'DESATIVADAS',
      pagina: 3,
      tamanhoPagina: 20,
    });
    expect(
      montarParametrosLocadorasPlataforma({ pagina: 1, tamanhoPagina: 20, situacao: 'TODAS', busca: 'Atlas' }),
    ).toEqual({ situacao: 'TODAS', pagina: 1, tamanhoPagina: 20, busca: 'Atlas' });
  });
});

describe('listarLocadorasPlataforma', () => {
  it('faz GET na rota da plataforma com os parâmetros da lista', async () => {
    const pagina = { itens: [], total: 0, pagina: 1, tamanhoPagina: 20 };
    definirRota('GET', CAMINHO_LISTA, respondeCom(pagina));

    const resposta = await listarLocadorasPlataforma({ pagina: 1, tamanhoPagina: 20, situacao: 'ATIVAS', busca: '12' });

    expect(resposta).toEqual(pagina);
    const chamadas = chamadasDe('GET', CAMINHO_LISTA);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].parametros).toEqual({ situacao: 'ATIVAS', pagina: 1, tamanhoPagina: 20, busca: '12' });
  });
});

describe('buscarLocadoraPlataforma', () => {
  it('faz GET no detalhe da locadora pelo id', async () => {
    definirRota('GET', `${CAMINHO_LISTA}/7`, respondeCom({ idEmpresa: 7 }));

    const resposta = await buscarLocadoraPlataforma(7);

    expect(resposta).toEqual({ idEmpresa: 7 });
    expect(chamadasDe('GET', `${CAMINHO_LISTA}/7`)).toHaveLength(1);
  });
});

describe('alterarSituacaoLocadora', () => {
  it('desativa com PATCH e corpo { ativo: false }', async () => {
    definirRota('PATCH', CAMINHO_SITUACAO, respondeCom(undefined));

    await alterarSituacaoLocadora(7, false);

    const chamadas = chamadasDe('PATCH', CAMINHO_SITUACAO);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo).toEqual({ ativo: false });
  });

  it('reativa com PATCH e corpo { ativo: true }', async () => {
    definirRota('PATCH', CAMINHO_SITUACAO, respondeCom(undefined));

    await alterarSituacaoLocadora(7, true);

    expect(chamadasDe('PATCH', CAMINHO_SITUACAO)[0].corpo).toEqual({ ativo: true });
  });
});
