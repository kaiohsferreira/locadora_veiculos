// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

afterEach(cleanup);
import { FiltroPeriodoPlataforma } from './FiltroPeriodoPlataforma';

function campo(rotulo: string): HTMLInputElement {
  return screen.getByLabelText(rotulo) as HTMLInputElement;
}

/** O envio passa pelo Zod (assíncrono): espera a fila de promessas esvaziar antes de olhar o resultado. */
async function aplicar(): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
  await act(async () => {
    await new Promise((resolver) => setTimeout(resolver, 0));
  });
}

describe('FiltroPeriodoPlataforma', () => {
  it('mostra o período que o servidor devolveu, nos campos e na linha do período', () => {
    render(<FiltroPeriodoPlataforma aplicado={{ de: '2026-11-01', ate: '2026-11-30' }} aoAplicar={vi.fn()} />);
    expect(campo('De').value).toBe('2026-11-01');
    expect(campo('Até').value).toBe('2026-11-30');
    expect(screen.getByText('Período de 01/11/2026 até 30/11/2026.')).toBeTruthy();
  });

  it('sem datas no servidor: campos vazios e "Sem período: todos os registros."', () => {
    render(<FiltroPeriodoPlataforma aplicado={{ de: null, ate: null }} aoAplicar={vi.fn()} />);
    expect(campo('De').value).toBe('');
    expect(screen.getByText('Sem período: todos os registros.')).toBeTruthy();
  });

  it('período válido chama aoAplicar com as duas datas', async () => {
    const aoAplicar = vi.fn();
    render(<FiltroPeriodoPlataforma aplicado={undefined} aoAplicar={aoAplicar} />);
    fireEvent.change(campo('De'), { target: { value: '2026-11-01' } });
    fireEvent.change(campo('Até'), { target: { value: '2026-11-30' } });
    await aplicar();
    expect(aoAplicar).toHaveBeenCalledWith({ de: '2026-11-01', ate: '2026-11-30' });
  });

  it('sem nenhuma data chama aoAplicar sem datas (quem decide é o servidor)', async () => {
    const aoAplicar = vi.fn();
    render(<FiltroPeriodoPlataforma aplicado={undefined} aoAplicar={aoAplicar} />);
    await aplicar();
    expect(aoAplicar).toHaveBeenCalledWith({});
  });

  it('só uma data: erro junto do campo vazio e o servidor não é chamado', async () => {
    const aoAplicar = vi.fn();
    render(<FiltroPeriodoPlataforma aplicado={undefined} aoAplicar={aoAplicar} />);
    fireEvent.change(campo('Até'), { target: { value: '2026-11-30' } });
    await aplicar();
    expect(aoAplicar).not.toHaveBeenCalled();
    expect(screen.getByText('Informe a data inicial e a final do período, ou deixe as duas em branco.')).toBeTruthy();
  });

  it('data inicial depois da final: erro de intervalo, sem chamar o servidor', async () => {
    const aoAplicar = vi.fn();
    render(<FiltroPeriodoPlataforma aplicado={undefined} aoAplicar={aoAplicar} />);
    fireEvent.change(campo('De'), { target: { value: '2026-12-10' } });
    fireEvent.change(campo('Até'), { target: { value: '2026-11-01' } });
    await aplicar();
    expect(aoAplicar).not.toHaveBeenCalled();
    expect(screen.getByText('A data inicial do período não pode ser maior que a final.')).toBeTruthy();
  });

  it('mais de 12 meses: erro com o limite, sem chamar o servidor', async () => {
    const aoAplicar = vi.fn();
    render(<FiltroPeriodoPlataforma aplicado={undefined} aoAplicar={aoAplicar} />);
    fireEvent.change(campo('De'), { target: { value: '2026-01-01' } });
    fireEvent.change(campo('Até'), { target: { value: '2027-01-01' } });
    await aplicar();
    expect(aoAplicar).not.toHaveBeenCalled();
    expect(screen.getByText('O período não pode passar de 12 meses.')).toBeTruthy();
  });
});
