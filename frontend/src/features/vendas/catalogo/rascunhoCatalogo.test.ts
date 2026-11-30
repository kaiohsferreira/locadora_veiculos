import { describe, expect, it } from 'vitest';
import type { FiltroCatalogo } from '@/types/vendas';
import { CAMPOS_FILTRO_VAZIOS, filtrosValidos, validarCamposFiltro, type CamposFiltro } from './filtrosCatalogo';
import { rascunhoDaJanela } from './rascunhoCatalogo';

const filtroValendo: FiltroCatalogo = { pagina: 1, tamanhoPagina: 20, marca: 'jeep', kmMaximo: 50000 };

function campos(parcial: Partial<CamposFiltro>): CamposFiltro {
  return { ...CAMPOS_FILTRO_VAZIOS, ...parcial };
}

describe('rascunhoDaJanela', () => {
  it('ao abrir, mantém a marca digitada na busca e os outros campos vêm do endereço', () => {
    const rascunho = rascunhoDaJanela(filtroValendo, campos({ marca: 'Fiat', precoMinimo: '30.000,00' }));

    expect(rascunho).toEqual(campos({ marca: 'Fiat', kmMaximo: '50000' }));
  });

  it('ao fechar sem aplicar, descarta o preço inválido digitado na janela e volta o que vale do endereço', () => {
    const digitado = campos({ marca: 'Fiat', precoMinimo: '90.000,00', precoMaximo: '50.000,00' });

    const rascunho = rascunhoDaJanela(filtroValendo, digitado);

    expect(rascunho.precoMinimo).toBe('');
    expect(rascunho.precoMaximo).toBe('');
    expect(rascunho.kmMaximo).toBe('50000');
    expect(filtrosValidos(validarCamposFiltro(rascunho))).toBe(true);
  });

  it('um valor válido digitado na janela e não aplicado não sobrevive ao fechar', () => {
    const rascunho = rascunhoDaJanela(filtroValendo, campos({ marca: 'jeep', anoMinimo: '2021' }));

    expect(rascunho.anoMinimo).toBe('');
  });

  it('sem endereço de filtros, a janela fica com os campos vazios e a marca digitada', () => {
    const rascunho = rascunhoDaJanela({ pagina: 1, tamanhoPagina: 20 }, campos({ marca: 'VW' }));

    expect(rascunho).toEqual(campos({ marca: 'VW' }));
  });
});
