import { describe, expect, it } from 'vitest';
import { ROTULO_STATUS_VEICULO } from '@/types/enums';
import { montarLegendaFrota, ORDEM_SITUACOES_FROTA } from './frota';

describe('montarLegendaFrota', () => {
  it('traz as quatro situações em operação na ordem do desenho, mesmo as sem veículo', () => {
    const legenda = montarLegendaFrota([{ situacao: 'LOCADO', quantidade: 34 }]);

    expect(legenda.map((linha) => linha.situacao)).toEqual(['DISPONIVEL', 'RESERVADO', 'LOCADO', 'MANUTENCAO']);
    expect(legenda.map((linha) => linha.situacao)).toEqual(ORDEM_SITUACOES_FROTA);
    expect(legenda.find((linha) => linha.situacao === 'DISPONIVEL')).toMatchObject({ quantidade: 0, percentual: 0 });
  });

  it('vendido e baixado não aparecem nas linhas nem entram no total', () => {
    const legenda = montarLegendaFrota([
      { situacao: 'LOCADO', quantidade: 5 },
      { situacao: 'VENDIDO', quantidade: 3 },
      { situacao: 'BAIXADO', quantidade: 2 },
    ]);

    expect(legenda.map((linha) => linha.situacao)).not.toContain('VENDIDO');
    expect(legenda.map((linha) => linha.situacao)).not.toContain('BAIXADO');
    expect(legenda.find((linha) => linha.situacao === 'LOCADO')).toMatchObject({ quantidade: 5, percentual: 100 });
  });

  it('usa os rótulos de StatusVeiculo do projeto (não a categoria "À venda" do desenho)', () => {
    const legenda = montarLegendaFrota([]);

    expect(legenda.map((linha) => linha.rotulo)).toEqual(ORDEM_SITUACOES_FROTA.map((s) => ROTULO_STATUS_VEICULO[s]));
    expect(legenda.map((linha) => linha.rotulo)).not.toContain('À venda (seminovos)');
  });

  it('calcula o percentual de cada situação sobre o total', () => {
    const legenda = montarLegendaFrota([
      { situacao: 'LOCADO', quantidade: 34 },
      { situacao: 'DISPONIVEL', quantidade: 16 },
    ]);

    expect(legenda.find((linha) => linha.situacao === 'LOCADO')?.percentual).toBe(68);
    expect(legenda.find((linha) => linha.situacao === 'DISPONIVEL')?.percentual).toBe(32);
  });

  it('soma quantidades repetidas da mesma situação', () => {
    const legenda = montarLegendaFrota([
      { situacao: 'LOCADO', quantidade: 1 },
      { situacao: 'LOCADO', quantidade: 2 },
    ]);

    expect(legenda.find((linha) => linha.situacao === 'LOCADO')?.quantidade).toBe(3);
  });

  it('total zero: todos os percentuais ficam em zero (sem divisão por zero)', () => {
    const legenda = montarLegendaFrota([]);

    expect(legenda.every((linha) => linha.percentual === 0 && linha.quantidade === 0)).toBe(true);
  });
});
