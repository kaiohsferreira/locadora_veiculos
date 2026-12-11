// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { MENSAGEM_PLATAFORMA_BOTAO_NOVA, MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR } from '@/lib/mensagens';
import type { Pagina } from '@/types/api';
import type { CategoriaPlataforma } from '@/types/plataforma';
import CategoriasPlataformaPagina from './CategoriasPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

const CAMINHO_LISTA = '/api/plataforma/categorias';

/** Categoria ativa com os números da lista. `totalLocadoras` ausente simula o servidor antigo (campo não mandado). */
function categoria(
  idCategoria: number,
  nome: string,
  totalVeiculosAtivos: number,
  totalLocadoras: number | undefined,
  ativa = true,
): CategoriaPlataforma {
  const base: CategoriaPlataforma = {
    idCategoria,
    nome,
    descricao: 'Descrição da categoria',
    valorDiariaBase: 150,
    valorDiariaBaseStr: 'R$ 150,00',
    ativa,
    totalVeiculosAtivos,
  };
  return totalLocadoras === undefined ? base : { ...base, totalLocadoras };
}

function prepararLista(itens: CategoriaPlataforma[]): void {
  const lista: Pagina<CategoriaPlataforma> = { itens, total: itens.length, pagina: 1, tamanhoPagina: 20 };
  definirRota('GET', CAMINHO_LISTA, respondeCom(lista));
}

/** Abre o painel de edição da linha pelo botão Editar e devolve o painel. */
async function abrirEdicao(user: ReturnType<typeof userEvent.setup>, nome: string): Promise<HTMLElement> {
  await user.click(await screen.findByRole('button', { name: `Editar categoria ${nome}` }));
  return screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_FORMULARIO_EDITAR });
}

describe('nota de uso no painel de editar categoria', () => {
  it('com o campo: mostra "N veículos de M locadoras usam esta categoria." com os números da linha', async () => {
    prepararLista([categoria(1, 'SUV', 604, 11)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    const painel = await abrirEdicao(user, 'SUV');
    expect(within(painel).getByText('604 veículos de 11 locadoras usam esta categoria.')).toBeTruthy();
  });

  it('sem o campo totalLocadoras (servidor antigo): nenhuma nota, nada de undefined na tela', async () => {
    prepararLista([categoria(1, 'SUV', 3, undefined)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    const painel = await abrirEdicao(user, 'SUV');
    expect(within(painel).queryByText(/usa esta categoria|usam esta categoria|Nenhum veículo/)).toBeNull();
    expect(painel.textContent ?? '').not.toMatch(/undefined|NaN/);
  });

  it('um veículo de uma locadora: singular nos dois, "usa" no verbo', async () => {
    prepararLista([categoria(1, 'SUV', 1, 1)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    const painel = await abrirEdicao(user, 'SUV');
    expect(within(painel).getByText('1 veículo de 1 locadora usa esta categoria.')).toBeTruthy();
  });

  it('três veículos de uma locadora: "veículos" e "usam", "locadora" no singular', async () => {
    prepararLista([categoria(1, 'SUV', 3, 1)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    const painel = await abrirEdicao(user, 'SUV');
    expect(within(painel).getByText('3 veículos de 1 locadora usam esta categoria.')).toBeTruthy();
  });

  it('zero veículos: "Nenhum veículo usa esta categoria."', async () => {
    prepararLista([categoria(1, 'SUV', 0, 0)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    const painel = await abrirEdicao(user, 'SUV');
    expect(within(painel).getByText('Nenhum veículo usa esta categoria.')).toBeTruthy();
  });

  it('milhar com separador pt-BR: 1234 veículos de 11 locadoras', async () => {
    prepararLista([categoria(1, 'SUV', 1234, 11)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    const painel = await abrirEdicao(user, 'SUV');
    expect(within(painel).getByText('1.234 veículos de 11 locadoras usam esta categoria.')).toBeTruthy();
  });

  it('categoria nova: o painel não tem nota', async () => {
    prepararLista([categoria(1, 'SUV', 3, 2)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA }));
    const painel = screen.getByRole('complementary', { name: MENSAGEM_PLATAFORMA_BOTAO_NOVA });
    expect(within(painel).queryByText(/usa esta categoria|usam esta categoria|Nenhum veículo/)).toBeNull();
  });
});

describe('nota de uso no painel de leitura (categoria desativada)', () => {
  it('desativada com o campo: a nota aparece no painel só de leitura', async () => {
    prepararLista([categoria(2, 'Sedan', 0, 0, false)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sedan' }));
    const painel = screen.getByRole('complementary', { name: 'Sedan' });
    expect(within(painel).getByText('Nenhum veículo usa esta categoria.')).toBeTruthy();
  });

  it('desativada sem o campo: o painel de leitura não mostra nota', async () => {
    prepararLista([categoria(2, 'Sedan', 0, undefined, false)]);
    renderizarComoFuncionario(<CategoriasPlataformaPagina />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sedan' }));
    const painel = screen.getByRole('complementary', { name: 'Sedan' });
    expect(within(painel).queryByText(/usa esta categoria|usam esta categoria|Nenhum veículo/)).toBeNull();
    expect(painel.textContent ?? '').not.toMatch(/undefined|NaN/);
  });
});
