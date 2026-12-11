// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { FotoCapaVeiculo } from '@/types/fotosVeiculo';
import { GaleriaVeiculo } from './GaleriaVeiculo';

afterEach(cleanup);

const TITULO = 'Jeep Renegade';

function fotosNumeradas(quantidade: number): FotoCapaVeiculo[] {
  return Array.from({ length: quantidade }, (_, indice) => ({
    url: `https://fotos.example/${indice + 1}.jpg`,
    urlMiniatura: null,
    expiraEm: '2099-06-10T10:00:00Z',
  }));
}

describe('GaleriaVeiculo (clique)', () => {
  it('com 5 fotos, clicar nas miniaturas em sequência leva cada uma das 5 à foto principal', () => {
    render(<GaleriaVeiculo fotos={fotosNumeradas(5)} titulo={TITULO} erroFotos={null} aoFalharFoto={() => undefined} />);

    for (let numero = 1; numero <= 5; numero += 1) {
      const principal = screen.getByRole('img', { name: `Foto ${numero} de ${TITULO}` });
      expect(principal.getAttribute('src')).toBe(`https://fotos.example/${numero}.jpg`);
      if (numero < 5) {
        // A miniatura seguinte é sempre a próxima foto da sequência (a janela avança junto com a principal).
        fireEvent.click(screen.getByRole('button', { name: `Exibir foto ${numero + 1}` }));
      }
    }
  });

  it('com 5 fotos, a foto 1 também volta a aparecer depois da 5 (a sequência é cíclica)', () => {
    render(<GaleriaVeiculo fotos={fotosNumeradas(5)} titulo={TITULO} erroFotos={null} aoFalharFoto={() => undefined} />);
    for (let numero = 2; numero <= 5; numero += 1) {
      fireEvent.click(screen.getByRole('button', { name: `Exibir foto ${numero}` }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Exibir foto 1' }));
    expect(screen.getByRole('img', { name: `Foto 1 de ${TITULO}` }).getAttribute('src')).toBe('https://fotos.example/1.jpg');
  });
});
