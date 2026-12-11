// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FiltroSituacao } from './FiltrosSeguros';

describe('FiltroSituacao (clique)', () => {
  it('clicar em "Vencendo em breve" chama aoMudarSituacao(true) e em "Todas" chama com false', async () => {
    const aoMudarSituacao = vi.fn();
    render(<FiltroSituacao apenasAVencer={false} totalTodas={37} totalVencendo={4} aoMudarSituacao={aoMudarSituacao} />);
    const usuario = userEvent.setup();

    await usuario.click(screen.getByRole('button', { name: 'Vencendo em breve (4)' }));
    expect(aoMudarSituacao).toHaveBeenLastCalledWith(true);

    await usuario.click(screen.getByRole('button', { name: 'Todas (37)' }));
    expect(aoMudarSituacao).toHaveBeenLastCalledWith(false);
  });

  it('o botão da situação ativa fica marcado (aria-pressed) e sem contagem o rótulo é só o nome', () => {
    render(<FiltroSituacao apenasAVencer totalTodas={undefined} totalVencendo={undefined} aoMudarSituacao={() => undefined} />);

    expect(screen.getByRole('button', { name: 'Vencendo em breve' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Todas' }).getAttribute('aria-pressed')).toBe('false');
  });
});
