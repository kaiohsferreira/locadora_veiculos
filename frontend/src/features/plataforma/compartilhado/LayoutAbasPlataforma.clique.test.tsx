// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(cleanup);
import { MemoryRouter, Route, Routes, useOutletContext } from 'react-router-dom';
import { LayoutAbasPlataforma, type ContextoAbasPlataforma } from './LayoutAbasPlataforma';

const ABAS = [
  { para: '/back-office/plataforma/alugueis/reservas', rotulo: 'Reservas' },
  { para: '/back-office/plataforma/alugueis/locacoes', rotulo: 'Locações' },
];

/** Página de teste: leva o foco ao título pelo contexto que o layout entrega. */
function PaginaDeTeste() {
  const { refTitulo } = useOutletContext<ContextoAbasPlataforma>();
  return (
    <button type="button" onClick={() => refTitulo.current?.focus()}>
      Ir ao título
    </button>
  );
}

function renderizar() {
  return render(
    <MemoryRouter initialEntries={['/back-office/plataforma/alugueis/reservas']}>
      <Routes>
        <Route
          element={<LayoutAbasPlataforma titulo="Aluguéis das locadoras" rotuloGrupo="Aluguéis das locadoras" abas={ABAS} />}
        >
          <Route path="/back-office/plataforma/alugueis/reservas" element={<PaginaDeTeste />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('LayoutAbasPlataforma', () => {
  it('desenha o título (h1), o subtítulo e as abas', () => {
    renderizar();
    expect(screen.getByRole('heading', { level: 1, name: 'Aluguéis das locadoras' })).toBeTruthy();
    expect(screen.getByText('Consulta de todas as locadoras. Nenhum dado de cliente é exibido.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Reservas' })).toBeTruthy();
  });

  it('a página recebe a referência do título e leva o foco a ele', () => {
    renderizar();
    fireEvent.click(screen.getByRole('button', { name: 'Ir ao título' }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });
});
