import { describe, expect, it } from 'vitest';
import type { StatusSinistro } from '@/types/enums';
import { TOM_STATUS_SINISTRO } from './tomSinistro';

describe('TOM_STATUS_SINISTRO (tom do selo de cada status de sinistro)', () => {
  it.each<[StatusSinistro, string]>([
    ['ABERTO', 'perigo'],
    ['EM_ANALISE', 'pendente'],
    ['APROVADO', 'sucesso'],
    ['NEGADO', 'neutro'],
    ['ENCERRADO', 'neutro'],
  ])('%s usa o tom "%s"', (status, tom) => {
    expect(TOM_STATUS_SINISTRO[status]).toBe(tom);
  });

  it('cobre exatamente os cinco status do sinistro', () => {
    expect(Object.keys(TOM_STATUS_SINISTRO).sort()).toEqual(['ABERTO', 'APROVADO', 'EM_ANALISE', 'ENCERRADO', 'NEGADO']);
  });
});
