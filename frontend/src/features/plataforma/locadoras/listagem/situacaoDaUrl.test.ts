import { describe, expect, it } from 'vitest';
import { PARAMETRO_URL_SITUACAO, situacaoDaUrl } from './parametros';

describe('situacaoDaUrl: filtro inicial lido do endereço', () => {
  it('ATIVAS e DESATIVADAS valem', () => {
    expect(situacaoDaUrl('ATIVAS')).toBe('ATIVAS');
    expect(situacaoDaUrl('DESATIVADAS')).toBe('DESATIVADAS');
  });

  it('ausente, vazio, minúsculo ou desconhecido cai em TODAS', () => {
    expect(situacaoDaUrl(null)).toBe('TODAS');
    expect(situacaoDaUrl('')).toBe('TODAS');
    expect(situacaoDaUrl('TODAS')).toBe('TODAS');
    expect(situacaoDaUrl('ativas')).toBe('TODAS');
    expect(situacaoDaUrl('XPTO')).toBe('TODAS');
  });

  it('o parâmetro é o mesmo das listas de compras (situacao)', () => {
    expect(PARAMETRO_URL_SITUACAO).toBe('situacao');
  });
});
