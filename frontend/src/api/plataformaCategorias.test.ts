import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chamadasDe, definirRota, limparApiDeMentira, respondeCom } from '@/test/apiDeMentira';
import {
  alterarSituacaoCategoria,
  enviarFotoCategoria,
  listarCategoriasPlataforma,
  montarParametrosCategoriasPlataforma,
  removerFotoCategoria,
} from './plataformaCategorias';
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

describe('enviarFotoCategoria e removerFotoCategoria (contrato plataforma-categorias, parte 2)', () => {
  const CAMINHO_FOTO = `${CAMINHO_LISTA}/5/foto`;

  it('envia PUT multipart com o arquivo no campo foto e devolve a categoria', async () => {
    const categoria = { idCategoria: 5, nome: 'SUV', descricao: null, valorDiariaBase: 180, valorDiariaBaseStr: 'R$ 180,00', fotoCategoria: { url: 'https://arq/5.jpg', expiraEm: '2026-12-01T10:00:00' }, erroFotoCategoria: null };
    definirRota('PUT', CAMINHO_FOTO, respondeCom(categoria));
    const arquivo = new File(['imagem'], 'capa.jpg', { type: 'image/jpeg' });

    const resposta = await enviarFotoCategoria(5, arquivo);

    expect(resposta).toEqual(categoria);
    const chamadas = chamadasDe('PUT', CAMINHO_FOTO);
    expect(chamadas).toHaveLength(1);
    const formulario = chamadas[0].corpo as FormData;
    expect(formulario).toBeInstanceOf(FormData);
    const enviado = formulario.get('foto') as File;
    expect(enviado.name).toBe('capa.jpg');
    expect(enviado.type).toBe('image/jpeg');
  });

  it('remove com DELETE na rota da foto, sem corpo', async () => {
    definirRota('DELETE', CAMINHO_FOTO, respondeCom(undefined));

    await removerFotoCategoria(5);

    const chamadas = chamadasDe('DELETE', CAMINHO_FOTO);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].corpo).toBeUndefined();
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
