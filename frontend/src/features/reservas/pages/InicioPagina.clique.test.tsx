// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import type { CategoriaVeiculo } from '@/types/categorias';
import type { Pagina } from '@/types/api';
import InicioPagina from './InicioPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_CATEGORIAS = '/api/categorias';
const CAMINHO_CIDADES = '/api/empresas/cidades';
const FRASE_ERRO_FOTO = 'Foto indisponível no momento.';

const ECONOMICO: CategoriaVeiculo = {
  idCategoria: 3,
  nome: 'Econômico',
  descricao: 'Compactos',
  valorDiariaBase: 100,
  valorDiariaBaseStr: 'R$ 100,00',
  fotoCategoria: null,
  erroFotoCategoria: null,
};

const SUV: CategoriaVeiculo = { ...ECONOMICO, idCategoria: 4, nome: 'SUV', descricao: null };

function pagina(itens: CategoriaVeiculo[]): Pagina<CategoriaVeiculo> {
  return { itens, total: itens.length, pagina: 1, tamanhoPagina: 100 };
}

/** Cartão da categoria, pelo título (h3). Espera a lista carregar. */
async function cartao(nome: string): Promise<HTMLElement> {
  const titulo = await screen.findByRole('heading', { level: 3, name: nome });
  const artigo = titulo.closest('article');
  if (artigo === null) throw new Error('cartão não encontrado');
  return artigo;
}

describe('InicioPagina: foto da categoria no cartão (clique)', () => {
  it('com foto: a imagem cobre a área, com alt vazio, carregamento preguiçoso e o aumento ao passar o mouse', async () => {
    definirRota('GET', CAMINHO_CIDADES, respondeCom([]));
    definirRota(
      'GET',
      CAMINHO_CATEGORIAS,
      respondeCom(pagina([{ ...ECONOMICO, fotoCategoria: { url: 'https://arq.exemplo/econ.jpg', expiraEm: '2026-12-01T10:00:00' } }])),
    );
    renderizarComoFuncionario(<InicioPagina />);

    const artigo = await cartao('Econômico');
    const img = artigo.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe('https://arq.exemplo/econ.jpg');
    expect(img.getAttribute('alt')).toBe('');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.className).toContain('object-cover');
    expect(img.className).toContain('motion-safe:group-hover:scale-[1.04]');
    expect(img.className).toContain('motion-safe:transition-transform');
    expect(img.className.split(' ')).not.toContain('group-hover:scale-[1.04]');
    expect(artigo.className).toContain('group');
    expect(img.parentElement?.className).toContain('aspect-[4/3]');
  });

  it('sem foto: sem imagem, com o ícone padrão centralizado na mesma área de altura fixa', async () => {
    definirRota('GET', CAMINHO_CIDADES, respondeCom([]));
    definirRota('GET', CAMINHO_CATEGORIAS, respondeCom(pagina([ECONOMICO, SUV])));
    renderizarComoFuncionario(<InicioPagina />);

    const artigo = await cartao('SUV');
    expect(artigo.querySelector('img')).toBeNull();
    const area = artigo.querySelector('.aspect-\\[4\\/3\\]') as HTMLElement;
    expect(area).not.toBeNull();
    expect(area.textContent).toContain('directions_car');
    expect(area.className).toContain('items-center');
    expect(area.className).toContain('justify-center');
  });

  it('imagem que falha: refaz a consulta uma vez; se a nova também falhar, fica o ícone sem nova consulta', async () => {
    definirRota('GET', CAMINHO_CIDADES, respondeCom([]));
    let leituras = 0;
    definirRota('GET', CAMINHO_CATEGORIAS, () => {
      leituras += 1;
      const url = leituras === 1 ? 'https://arq.exemplo/antiga.jpg' : 'https://arq.exemplo/nova.jpg';
      return pagina([{ ...ECONOMICO, fotoCategoria: { url, expiraEm: '2026-12-01T10:00:00' } }]);
    });
    renderizarComoFuncionario(<InicioPagina />);

    const artigo = await cartao('Econômico');
    const primeira = artigo.querySelector('img') as HTMLImageElement;
    expect(primeira.getAttribute('src')).toBe('https://arq.exemplo/antiga.jpg');
    fireEvent.error(primeira);

    await waitFor(() => expect(artigo.querySelector('img')?.getAttribute('src')).toBe('https://arq.exemplo/nova.jpg'));
    expect(leituras).toBe(2);

    fireEvent.error(artigo.querySelector('img') as HTMLImageElement);

    expect(artigo.querySelector('img')).toBeNull();
    expect(artigo.textContent).toContain('directions_car');
    expect(leituras).toBe(2);
  });

  it('erro de foto de uma ou mais categorias: um só aviso acima dos cartões', async () => {
    definirRota('GET', CAMINHO_CIDADES, respondeCom([]));
    definirRota(
      'GET',
      CAMINHO_CATEGORIAS,
      respondeCom(
        pagina([
          { ...ECONOMICO, erroFotoCategoria: FRASE_ERRO_FOTO },
          { ...SUV, erroFotoCategoria: FRASE_ERRO_FOTO },
        ]),
      ),
    );
    renderizarComoFuncionario(<InicioPagina />);

    expect(await screen.findByText(FRASE_ERRO_FOTO)).toBeTruthy();
    expect(screen.getAllByText(FRASE_ERRO_FOTO)).toHaveLength(1);
  });
});
