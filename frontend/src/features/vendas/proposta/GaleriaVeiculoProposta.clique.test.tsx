// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';
import { GaleriaVeiculoProposta } from './GaleriaVeiculoProposta';

const TITULO = 'Jeep Renegade';

function foto(numero: string): FotoCapaVeiculo {
  return { url: `https://arquivo.test/${numero}.jpg`, urlMiniatura: `https://arquivo.test/${numero}-min.jpg`, expiraEm: '2026-12-07T12:00:00Z' };
}

const TRES = [foto('a'), foto('b'), foto('c')];

/** Imagem da foto grande: a única que não está dentro de um botão da grade. */
function fotoGrande(): HTMLImageElement {
  const grade = screen.getByRole('group', { name: 'Fotos do veículo' });
  const imagens = Array.from(document.querySelectorAll('img'));
  const grande = imagens.find((img) => !grade.contains(img));
  if (!grande) throw new Error('foto grande não encontrada');
  return grande;
}

function botaoFoto(numero: number): HTMLElement {
  return screen.getByRole('button', { name: `Exibir foto ${numero}` });
}

afterEach(() => {
  cleanup();
});

describe('GaleriaVeiculoProposta: clique e teclado', () => {
  it('clique numa miniatura troca a foto grande e o aria-pressed', async () => {
    const usuario = userEvent.setup();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/a.jpg');

    await usuario.click(botaoFoto(2));

    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/b.jpg');
    expect(botaoFoto(2).getAttribute('aria-pressed')).toBe('true');
    expect(botaoFoto(1).getAttribute('aria-pressed')).toBe('false');
  });

  it('pelo teclado, Tab leva às miniaturas e Enter e Espaço trocam a foto grande', async () => {
    const usuario = userEvent.setup();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    await usuario.tab();
    expect(document.activeElement).toBe(botaoFoto(1));

    await usuario.tab();
    expect(document.activeElement).toBe(botaoFoto(2));
    await usuario.keyboard('{Enter}');
    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/b.jpg');

    await usuario.tab();
    expect(document.activeElement).toBe(botaoFoto(3));
    await usuario.keyboard(' ');
    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/c.jpg');
    expect(botaoFoto(3).getAttribute('aria-pressed')).toBe('true');
  });

  it('falha da foto grande chama aoFalharFoto e mostra o texto de falha', () => {
    const aoFalharFoto = vi.fn();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={aoFalharFoto} />);

    fireEvent.error(fotoGrande());

    expect(aoFalharFoto).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Não foi possível carregar esta foto.')).toBeTruthy();
  });

  it('falha de uma miniatura chama aoFalharFoto', () => {
    const aoFalharFoto = vi.fn();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={aoFalharFoto} />);

    const miniatura = botaoFoto(2).querySelector('img');
    if (!miniatura) throw new Error('miniatura não encontrada');
    fireEvent.error(miniatura);

    expect(aoFalharFoto).toHaveBeenCalledTimes(1);
  });

  it('o índice escolhido sobrevive a um rerender com lista nova do mesmo tamanho', async () => {
    const usuario = userEvent.setup();
    const { rerender } = render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);
    await usuario.click(botaoFoto(2));

    const novas = [foto('x'), foto('y'), foto('z')];
    rerender(<GaleriaVeiculoProposta fotos={novas} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/y.jpg');
    expect(botaoFoto(2).getAttribute('aria-pressed')).toBe('true');
  });

  it('se a lista encolher e o índice ficar fora dela, volta para a primeira foto', async () => {
    const usuario = userEvent.setup();
    const { rerender } = render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);
    await usuario.click(botaoFoto(3));
    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/c.jpg');

    rerender(<GaleriaVeiculoProposta fotos={[foto('a'), foto('b')]} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/a.jpg');
    expect(botaoFoto(1).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Exibir foto 3' })).toBeNull();
  });

  it('escolhida a foto 3, a lista encolhe para 1 e volta a 3: a foto grande volta à primeira e só ela fica marcada', async () => {
    const usuario = userEvent.setup();
    const { rerender } = render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);
    await usuario.click(botaoFoto(3));
    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/c.jpg');

    rerender(<GaleriaVeiculoProposta fotos={[foto('a')]} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);
    rerender(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/a.jpg');
    expect(botaoFoto(1).getAttribute('aria-pressed')).toBe('true');
    expect(botaoFoto(2).getAttribute('aria-pressed')).toBe('false');
    expect(botaoFoto(3).getAttribute('aria-pressed')).toBe('false');
  });

  it('o sobreFoto fica dentro do envoltório relative da foto grande e fora do fieldset das miniaturas', () => {
    render(
      <GaleriaVeiculoProposta
        fotos={TRES}
        titulo={TITULO}
        erro={null}
        aoFalharFoto={vi.fn()}
        sobreFoto={<span data-testid="km-sobre-foto">30.000 km</span>}
      />,
    );

    const sobre = screen.getByTestId('km-sobre-foto');
    const envoltorio = sobre.parentElement;
    const grade = screen.getByRole('group', { name: 'Fotos do veículo' });

    expect(envoltorio).not.toBeNull();
    expect(envoltorio?.classList.contains('relative')).toBe(true);
    expect(envoltorio?.contains(fotoGrande())).toBe(true);
    expect(grade.contains(sobre)).toBe(false);
    expect(envoltorio?.contains(grade)).toBe(false);
  });

  it('depois de falha da foto grande, a mesma lista com URL renovada tira o texto de falha e mostra a imagem nova', async () => {
    const aoFalharFoto = vi.fn();
    const { rerender } = render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={aoFalharFoto} />);

    fireEvent.error(fotoGrande());
    expect(screen.getByText('Não foi possível carregar esta foto.')).toBeTruthy();
    expect(aoFalharFoto).toHaveBeenCalledTimes(1);

    const renovada = [{ ...TRES[0], url: 'https://arquivo.test/a-renovada.jpg' }, TRES[1], TRES[2]];
    rerender(<GaleriaVeiculoProposta fotos={renovada} titulo={TITULO} erro={null} aoFalharFoto={aoFalharFoto} />);

    await waitFor(() => expect(screen.queryByText('Não foi possível carregar esta foto.')).toBeNull());
    expect(fotoGrande().getAttribute('src')).toBe('https://arquivo.test/a-renovada.jpg');
    expect(aoFalharFoto).toHaveBeenCalledTimes(1);
  });
});
