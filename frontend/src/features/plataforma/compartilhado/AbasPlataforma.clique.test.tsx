// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { AbasPlataforma, type AbaPlataforma } from './AbasPlataforma';
import { observarCliqueCancelado } from '@/test/clique';

afterEach(cleanup);

let observador: ReturnType<typeof observarCliqueCancelado>;

beforeEach(() => {
  observador = observarCliqueCancelado();
});
afterEach(() => {
  observador.parar();
});

const ABAS: readonly AbaPlataforma[] = [
  { para: '/back-office/plataforma/alugueis/reservas', rotulo: 'Reservas' },
  { para: '/back-office/plataforma/alugueis/locacoes', rotulo: 'Locações' },
];

const CAMINHO_INICIAL = '/back-office/plataforma/alugueis/reservas';

function renderizarEm(caminho: string) {
  return render(
    <MemoryRouter initialEntries={[caminho]}>
      <AbasPlataforma rotuloGrupo="Aluguéis das locadoras" abas={ABAS} />
    </MemoryRouter>,
  );
}

describe('AbasPlataforma', () => {
  it('a aba do caminho atual leva aria-current="page" e a outra não leva o atributo', () => {
    renderizarEm('/back-office/plataforma/alugueis/locacoes');
    expect(screen.getByRole('link', { name: 'Locações' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Reservas' }).getAttribute('aria-current')).toBeNull();
  });

  it('o grupo de abas tem o nome da lista e cada aba é um link para o seu caminho', () => {
    renderizarEm(CAMINHO_INICIAL);
    expect(screen.getByRole('navigation', { name: 'Aluguéis das locadoras' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Reservas' }).getAttribute('href')).toBe('/back-office/plataforma/alugueis/reservas');
  });

  it('Ctrl+clique na aba Locações não cancela o link, não troca a rota e não move o foco', () => {
    const aoEscolher = vi.fn();
    const sonda = { caminho: '' };
    function Sonda() {
      sonda.caminho = useLocation().pathname;
      return null;
    }
    render(
      <MemoryRouter initialEntries={[CAMINHO_INICIAL]}>
        <button type="button">Antes da aba</button>
        <AbasPlataforma rotuloGrupo="Aluguéis das locadoras" abas={ABAS} aoEscolher={aoEscolher} />
        <Sonda />
      </MemoryRouter>,
    );
    const antes = screen.getByRole('button', { name: 'Antes da aba' });
    antes.focus();

    fireEvent.click(screen.getByRole('link', { name: 'Locações' }), { ctrlKey: true });

    expect(observador.lerCancelado()).toBe(false);
    expect(sonda.caminho).toBe(CAMINHO_INICIAL);
    expect(document.activeElement).toBe(antes);
    expect(aoEscolher).not.toHaveBeenCalled();
  });
});
