// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FiltrosCompras, type FiltrosComprasProps } from './FiltrosCompras';

function propsBase(extra: Partial<FiltrosComprasProps>): FiltrosComprasProps {
  return {
    idLocadora: undefined,
    aoMudarLocadora: vi.fn(),
    opcoesLocadora: [],
    erroLocadoras: false,
    carregandoLocadoras: false,
    truncadoLocadoras: false,
    limiteLocadoras: 0,
    extras: null,
    periodo: undefined,
    aoAplicarPeriodo: vi.fn(),
    rotuloCodigo: 'Abrir reserva pelo número',
    aoAbrirCodigo: vi.fn(),
    erroCodigo: undefined,
    abrindoCodigo: false,
    comFiltro: false,
    aoLimparFiltros: vi.fn(),
    ...extra,
  };
}

describe('FiltrosCompras: aviso de corte das locadoras', () => {
  afterEach(() => {
    cleanup();
  });

  it('com a lista cortada, o aviso traz o limite que a resposta devolveu', () => {
    render(<FiltrosCompras {...propsBase({ truncadoLocadoras: true, limiteLocadoras: 50 })} />);

    expect(screen.getByText('O filtro mostra só as 50 primeiras locadoras, por nome.')).toBeTruthy();
  });

  it('sem corte, o aviso não aparece', () => {
    render(<FiltrosCompras {...propsBase({ truncadoLocadoras: false, limiteLocadoras: 200 })} />);

    expect(screen.queryByText(/primeiras locadoras, por nome/)).toBeNull();
  });
});
