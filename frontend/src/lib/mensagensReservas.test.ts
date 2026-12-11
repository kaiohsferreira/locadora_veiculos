import { describe, expect, it } from 'vitest';
import { mensagemReservasLocalOuDiarias, mensagemReservasPlaca, mensagemReservasVeiculoLegenda } from './mensagensReservas';

describe('mensagemReservasLocalOuDiarias (última linha do cartão do histórico no celular)', () => {
  it('com cidade e placa: "cidade, Placa XXX"', () => {
    expect(mensagemReservasLocalOuDiarias('Rio de Janeiro - RJ', 'GHI4J56', 3)).toBe('Rio de Janeiro - RJ, Placa GHI4J56');
  });

  it('sem placa: "cidade, N diárias" (a cidade fica)', () => {
    expect(mensagemReservasLocalOuDiarias('Curitiba - PR', '', 3)).toBe('Curitiba - PR, 3 diárias');
    expect(mensagemReservasLocalOuDiarias('Curitiba - PR', '   ', 1)).toBe('Curitiba - PR, 1 diária');
  });

  it('sem cidade, com placa: só "Placa XXX" (sem diárias)', () => {
    expect(mensagemReservasLocalOuDiarias('', 'GHI4J56', 4)).toBe('Placa GHI4J56');
    expect(mensagemReservasLocalOuDiarias('  ', 'GHI4J56', 4)).toBe('Placa GHI4J56');
  });

  it('sem cidade e sem placa: só "N diárias"', () => {
    expect(mensagemReservasLocalOuDiarias('', '', 2)).toBe('2 diárias');
    expect(mensagemReservasLocalOuDiarias('', '   ', 1)).toBe('1 diária');
  });
});

describe('mensagemReservasPlaca', () => {
  it('põe o prefixo "Placa " antes da placa já formatada', () => {
    expect(mensagemReservasPlaca('BRA2E19')).toBe('Placa BRA2E19');
  });
});

describe('mensagemReservasVeiculoLegenda (linha abaixo do nome do veículo)', () => {
  it('junta categoria, ano do modelo e cor com vírgulas, em minúsculas no ano', () => {
    expect(mensagemReservasVeiculoLegenda('SUV Compacto', 2025, 'azul')).toBe('SUV Compacto, ano do modelo 2025, azul');
  });

  it('sem cor (nula ou só espaços), a frase segue sem vírgula sobrando', () => {
    expect(mensagemReservasVeiculoLegenda('SUV Compacto', 2025, null)).toBe('SUV Compacto, ano do modelo 2025');
    expect(mensagemReservasVeiculoLegenda('SUV Compacto', 2025, '   ')).toBe('SUV Compacto, ano do modelo 2025');
  });
});
