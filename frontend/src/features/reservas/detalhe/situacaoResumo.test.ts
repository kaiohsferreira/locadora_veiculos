import { describe, expect, it } from 'vitest';
import { situacaoParaResumo } from './situacaoResumo';

describe('situacaoParaResumo', () => {
  it('mantém o total enquanto renova as fotos da mesma consulta (buscando, com dados na tela)', () => {
    expect(situacaoParaResumo(true, true, 'fetching')).toBe('idle');
  });

  it('não mascara consulta pausada: a renovação sem conexão segue mostrando aguardando conexão', () => {
    expect(situacaoParaResumo(true, true, 'paused')).toBe('paused');
  });

  it('mostra a consulta real quando é de período novo, sem dados ainda', () => {
    expect(situacaoParaResumo(true, false, 'fetching')).toBe('fetching');
    expect(situacaoParaResumo(true, false, 'paused')).toBe('paused');
  });

  it('segue a situação real fora da renovação de fotos', () => {
    expect(situacaoParaResumo(false, true, 'fetching')).toBe('fetching');
    expect(situacaoParaResumo(false, true, 'paused')).toBe('paused');
    expect(situacaoParaResumo(false, true, 'idle')).toBe('idle');
  });
});
