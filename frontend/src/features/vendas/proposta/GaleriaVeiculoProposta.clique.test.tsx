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

/** O slide ativo (o único que não está com aria-hidden). */
function slideAtivo(): HTMLElement {
  const ativo = document.querySelector('[aria-roledescription="slide"][aria-hidden="false"]');
  if (!(ativo instanceof HTMLElement)) throw new Error('slide ativo não encontrado');
  return ativo;
}

/** Imagem do slide ativo. */
function imagemAtiva(): HTMLImageElement {
  const img = slideAtivo().querySelector('img');
  if (!img) throw new Error('imagem do slide ativo não encontrada');
  return img;
}

function contador(): string | null {
  return screen.getByText(/^\d \/ \d$/).textContent;
}

function botaoIndicador(numero: number): HTMLElement {
  return screen.getByRole('button', { name: `Exibir foto ${numero}` });
}

afterEach(() => {
  cleanup();
});

describe('GaleriaVeiculoProposta: setas, contador e indicadores', () => {
  it('a próxima avança a foto e o contador diz a posição', async () => {
    const usuario = userEvent.setup();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    expect(contador()).toBe('1 / 3');
    await usuario.click(screen.getByRole('button', { name: 'Próxima foto' }));

    expect(contador()).toBe('2 / 3');
    expect(imagemAtiva().getAttribute('src')).toBe('https://arquivo.test/b.jpg');
    expect(botaoIndicador(2).getAttribute('aria-current')).toBe('true');
  });

  it('a anterior na primeira foto volta para a última (a volta dá a roda nos dois sentidos)', async () => {
    const usuario = userEvent.setup();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    await usuario.click(screen.getByRole('button', { name: 'Foto anterior' }));

    expect(contador()).toBe('3 / 3');
    expect(imagemAtiva().getAttribute('src')).toBe('https://arquivo.test/c.jpg');
  });

  it('a próxima na última foto volta para a primeira', async () => {
    const usuario = userEvent.setup();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    await usuario.click(botaoIndicador(3));
    await usuario.click(screen.getByRole('button', { name: 'Próxima foto' }));

    expect(contador()).toBe('1 / 3');
    expect(imagemAtiva().getAttribute('src')).toBe('https://arquivo.test/a.jpg');
  });

  it('um indicador leva direto à foto dele', async () => {
    const usuario = userEvent.setup();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    await usuario.click(botaoIndicador(3));

    expect(contador()).toBe('3 / 3');
    expect(botaoIndicador(3).getAttribute('aria-current')).toBe('true');
    expect(botaoIndicador(1).getAttribute('aria-current')).toBeNull();
  });

  it('pelo teclado, Tab chega às setas e aos indicadores, e Enter na próxima avança', async () => {
    const usuario = userEvent.setup();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    // Ordem da linha de controles: indicadores (1 a 3) à esquerda; anterior e próxima à direita.
    await usuario.tab();
    expect(document.activeElement).toBe(botaoIndicador(1));
    await usuario.tab();
    expect(document.activeElement).toBe(botaoIndicador(2));
    await usuario.tab();
    expect(document.activeElement).toBe(botaoIndicador(3));
    await usuario.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Foto anterior' }));
    await usuario.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Próxima foto' }));

    await usuario.keyboard('{Enter}');
    expect(contador()).toBe('2 / 3');
  });
});

describe('GaleriaVeiculoProposta: falha de imagem', () => {
  it('falha da foto ativa chama aoFalharFoto e mostra o texto de falha', () => {
    const aoFalharFoto = vi.fn();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={aoFalharFoto} />);

    fireEvent.error(imagemAtiva());

    expect(aoFalharFoto).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Não foi possível carregar esta foto.')).toBeTruthy();
  });

  it('a mensagem some quando a pessoa passa para uma foto que carregou', async () => {
    const usuario = userEvent.setup();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);
    fireEvent.error(imagemAtiva());

    await usuario.click(screen.getByRole('button', { name: 'Próxima foto' }));

    expect(screen.queryByText('Não foi possível carregar esta foto.')).toBeNull();
  });

  it('falha numa foto que não está ativa não mostra a mensagem agora', () => {
    const aoFalharFoto = vi.fn();
    render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={aoFalharFoto} />);

    const inativa = document.querySelectorAll('[aria-roledescription="slide"] img')[1];
    if (!(inativa instanceof HTMLImageElement)) throw new Error('imagem inativa não encontrada');
    fireEvent.error(inativa);

    expect(aoFalharFoto).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Não foi possível carregar esta foto.')).toBeNull();
  });
});

describe('GaleriaVeiculoProposta: troca da lista de fotos', () => {
  it('o índice escolhido sobrevive a um rerender com lista nova do mesmo tamanho', async () => {
    const usuario = userEvent.setup();
    const { rerender } = render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);
    await usuario.click(botaoIndicador(2));

    const novas = [foto('x'), foto('y'), foto('z')];
    rerender(<GaleriaVeiculoProposta fotos={novas} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    expect(contador()).toBe('2 / 3');
    expect(imagemAtiva().getAttribute('src')).toBe('https://arquivo.test/y.jpg');
  });

  it('se a lista encolher e o índice ficar fora dela, volta para a primeira foto', async () => {
    const usuario = userEvent.setup();
    const { rerender } = render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);
    await usuario.click(botaoIndicador(3));
    expect(contador()).toBe('3 / 3');

    rerender(<GaleriaVeiculoProposta fotos={[foto('a'), foto('b')]} titulo={TITULO} erro={null} aoFalharFoto={vi.fn()} />);

    expect(contador()).toBe('1 / 2');
    expect(imagemAtiva().getAttribute('src')).toBe('https://arquivo.test/a.jpg');
    expect(screen.queryByRole('button', { name: 'Exibir foto 3' })).toBeNull();
  });

  it('depois de falha, a mesma lista com URL renovada tira o texto de falha e mostra a imagem nova', async () => {
    const aoFalharFoto = vi.fn();
    const { rerender } = render(<GaleriaVeiculoProposta fotos={TRES} titulo={TITULO} erro={null} aoFalharFoto={aoFalharFoto} />);

    fireEvent.error(imagemAtiva());
    expect(screen.getByText('Não foi possível carregar esta foto.')).toBeTruthy();

    const renovada = [{ ...TRES[0], url: 'https://arquivo.test/a-renovada.jpg' }, TRES[1], TRES[2]];
    rerender(<GaleriaVeiculoProposta fotos={renovada} titulo={TITULO} erro={null} aoFalharFoto={aoFalharFoto} />);

    await waitFor(() => expect(screen.queryByText('Não foi possível carregar esta foto.')).toBeNull());
    expect(imagemAtiva().getAttribute('src')).toBe('https://arquivo.test/a-renovada.jpg');
    expect(aoFalharFoto).toHaveBeenCalledTimes(1);
  });
});

describe('GaleriaVeiculoProposta: sobreFoto', () => {
  it('o conteúdo de sobreFoto fica dentro do palco, fora do grupo de slides', () => {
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
    const palco = sobre.parentElement;

    expect(palco?.classList.contains('rounded-palco')).toBe(true);
    expect(palco?.contains(slideAtivo())).toBe(true);
    expect(slideAtivo().contains(sobre)).toBe(false);
  });
});
