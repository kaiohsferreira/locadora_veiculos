import { describe, expect, it } from 'vitest';
import { textoMarcaModelo, textoSinistrosEmAberto } from './mensagensSeguros';

describe('textoSinistrosEmAberto (frase "segue em aberto" do resumo)', () => {
  it('1 sinistro: singular, com o número e o nome em negrito', () => {
    expect(textoSinistrosEmAberto(1)).toEqual({ destaque: '1 sinistro', restante: ' segue em aberto.' });
  });

  it('2 ou mais: plural, com o separador de milhar do pt-BR', () => {
    expect(textoSinistrosEmAberto(2)).toEqual({ destaque: '2 sinistros', restante: ' seguem em aberto.' });
    expect(textoSinistrosEmAberto(1500)).toEqual({ destaque: '1.500 sinistros', restante: ' seguem em aberto.' });
  });
});

describe('textoMarcaModelo (linha pequena sob a placa)', () => {
  it('marca e modelo juntos, separados por espaço, como no desenho', () => {
    expect(textoMarcaModelo('Jeep', 'Renegade Longitude')).toBe('Jeep Renegade Longitude');
  });

  it('sem os dois campos (API antiga, ausentes ou vazios), não há linha', () => {
    expect(textoMarcaModelo(undefined, undefined)).toBeNull();
    expect(textoMarcaModelo(null, null)).toBeNull();
    expect(textoMarcaModelo('', '   ')).toBeNull();
  });

  it('com só um dos campos, mostra o que veio, sem espaço sobrando', () => {
    expect(textoMarcaModelo('Jeep', '')).toBe('Jeep');
    expect(textoMarcaModelo(' ', 'Argo ')).toBe('Argo');
  });
});
