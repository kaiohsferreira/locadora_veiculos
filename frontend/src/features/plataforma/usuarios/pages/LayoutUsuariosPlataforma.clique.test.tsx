// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { definirRota, respondeCom } from '@/test/apiDeMentira';
import { renderizarComoFuncionario } from '@/test/clique';
import { CAMINHOS } from '@/routes/caminhos';
import {
  MENSAGEM_CLIENTES_BUSCA,
  MENSAGEM_CLIENTES_DESCRICAO,
  MENSAGEM_CLIENTES_TITULO,
  MENSAGEM_FUNCIONARIOS_BUSCA,
  MENSAGEM_FUNCIONARIOS_DESCRICAO,
  MENSAGEM_PLATAFORMA_ABAS_GRUPO,
  MENSAGEM_PLATAFORMA_USUARIOS,
} from '@/lib/mensagens';
import LayoutUsuariosPlataforma from './LayoutUsuariosPlataforma';
import FuncionariosPlataformaPagina from './FuncionariosPlataformaPagina';
import ClientesPlataformaPagina from './ClientesPlataformaPagina';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

/** As duas rotas filhas do layout, como em rotas.tsx (o mesmo layout, páginas reais). */
function telasDeUsuarios() {
  return (
    <Routes>
      <Route element={<LayoutUsuariosPlataforma />}>
        <Route path={CAMINHOS.plataformaUsuariosFuncionarios} element={<FuncionariosPlataformaPagina />} />
        <Route path={CAMINHOS.plataformaUsuariosClientes} element={<ClientesPlataformaPagina />} />
      </Route>
    </Routes>
  );
}

function prepararRespostas(): void {
  definirRota(
    'POST',
    '/api/plataforma/funcionarios/busca',
    respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 20, tipoBusca: 'NENHUM', limiteAtingido: false }),
  );
  definirRota('GET', '/api/plataforma/locadoras', respondeCom({ itens: [], total: 0, pagina: 1, tamanhoPagina: 100 }));
}

describe('título segue a aba mesmo com barra final ou caixa diferente', () => {
  it.each([
    `${CAMINHOS.plataformaUsuariosClientes}/`,
    CAMINHOS.plataformaUsuariosClientes.toUpperCase().replace('/BACK-OFFICE', '/back-office'),
  ])('o endereço %s mostra o título, a descrição e a aba de clientes', async (rota) => {
    renderizarComoFuncionario(telasDeUsuarios(), { rota });

    expect(await screen.findByRole('heading', { level: 1, name: MENSAGEM_CLIENTES_TITULO })).toBeTruthy();
    expect(screen.getByText(MENSAGEM_CLIENTES_DESCRICAO)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Clientes' }).getAttribute('aria-current')).toBe('page');
  });
});

/** Verdadeiro quando `b` vem depois de `a` no documento. */
function vemDepois(a: Element, b: Element): boolean {
  return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

describe('ordem do cabeçalho: trilha, título, descrição, abas, conteúdo', () => {
  it.each([
    [CAMINHOS.plataformaUsuariosFuncionarios, MENSAGEM_FUNCIONARIOS_DESCRICAO],
    [CAMINHOS.plataformaUsuariosClientes, MENSAGEM_CLIENTES_DESCRICAO],
  ])('na rota %s a ordem no DOM é a do padrão do sistema, com um h1 só', async (rota, descricao) => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeUsuarios(), { rota });
    await screen.findByRole('navigation', { name: MENSAGEM_PLATAFORMA_ABAS_GRUPO });

    const trilha = screen.getByText(MENSAGEM_PLATAFORMA_USUARIOS);
    const titulo = screen.getByRole('heading', { level: 1 });
    const texto = screen.getByText(descricao);
    const abas = screen.getByRole('navigation', { name: MENSAGEM_PLATAFORMA_ABAS_GRUPO });
    const conteudo = screen.getByRole('form', { name: rota === CAMINHOS.plataformaUsuariosClientes ? MENSAGEM_CLIENTES_BUSCA : MENSAGEM_FUNCIONARIOS_BUSCA });

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(vemDepois(trilha, titulo)).toBe(true);
    expect(vemDepois(titulo, texto)).toBe(true);
    expect(vemDepois(texto, abas)).toBe(true);
    expect(vemDepois(abas, conteudo)).toBe(true);
  });
});

describe('abas de usuários: o foco fica no link escolhido', () => {
  it('mouse: Clientes e depois Funcionários; em cada troca o foco está no link da aba atual', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeUsuarios(), { rota: CAMINHOS.plataformaUsuariosFuncionarios });
    const user = userEvent.setup();
    const abaClientes = screen.getByRole('link', { name: 'Clientes' });

    await user.click(abaClientes);
    await screen.findByRole('heading', { level: 1, name: 'Clientes da plataforma' });
    expect(document.activeElement).toBe(abaClientes);

    const abaFuncionarios = screen.getByRole('link', { name: 'Funcionários' });
    await user.click(abaFuncionarios);
    await screen.findByRole('heading', { level: 1, name: 'Funcionários das locadoras' });
    expect(document.activeElement).toBe(abaFuncionarios);
  });

  it('teclado: foco na aba e Enter troca de página, e o foco continua na aba', async () => {
    prepararRespostas();
    renderizarComoFuncionario(telasDeUsuarios(), { rota: CAMINHOS.plataformaUsuariosFuncionarios });
    const user = userEvent.setup();
    const abaClientes = screen.getByRole('link', { name: 'Clientes' });

    abaClientes.focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('heading', { level: 1, name: 'Clientes da plataforma' });
    expect(document.activeElement).toBe(abaClientes);
  });
});
