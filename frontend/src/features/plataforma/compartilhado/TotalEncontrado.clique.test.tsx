// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

afterEach(cleanup);
import { TotalEncontrado } from './TotalEncontrado';

describe('TotalEncontrado', () => {
  it('usa <output> e singular para um: "1 reserva"', () => {
    const { container } = render(<TotalEncontrado item="reserva" total={1} />);
    expect(container.querySelector('output')?.textContent).toBe('1 reserva');
    expect(screen.getByRole('status').textContent).toBe('1 reserva');
  });

  it('plural nos demais, inclusive zero: "2 reservas", "0 locações", "3 propostas"', () => {
    const { container } = render(
      <>
        <TotalEncontrado item="reserva" total={2} />
        <TotalEncontrado item="locacao" total={0} />
        <TotalEncontrado item="proposta" total={3} />
      </>,
    );
    expect(Array.from(container.querySelectorAll('output')).map((elemento) => elemento.textContent)).toEqual([
      '2 reservas',
      '0 locações',
      '3 propostas',
    ]);
  });
});
