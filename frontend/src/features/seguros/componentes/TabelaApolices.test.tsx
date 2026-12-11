import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { SEGUROS_COLUNA_ACOES } from '@/lib/mensagensSeguros';
import type { Apolice } from '@/types/seguros';
import { TabelaApolices } from './TabelaApolices';

const APOLICE: Apolice = {
  idSeguro: 3,
  idVeiculo: 7,
  placaVeiculo: 'BRA2E19',
  seguradora: 'Porto Seguro',
  numeroApolice: 'AP-1001',
  dataInicio: '2026-01-01',
  dataInicioStr: '01/01/2026',
  dataFim: '2027-01-01',
  dataFimStr: '01/01/2027',
  valorPremio: 1200,
  valorPremioStr: 'R$ 1.200,00',
  cobertura: 'Compreensiva',
  diasParaVencer: 200,
  venceEm60Dias: false,
};

/** Padrão: sem edição (aoEditar ausente), como o ADMINISTRATIVO. */
function renderizar(parcial: Partial<Parameters<typeof TabelaApolices>[0]> = {}): string {
  return renderToStaticMarkup(
    <TabelaApolices
      itens={[APOLICE]}
      carregando={false}
      vazio={<p>vazio da tela</p>}
      aoFiltrarVeiculo={() => undefined}
      {...parcial}
    />,
  );
}

/** Só a tabela da tela no computador (a lista do celular repete as linhas, sem cabeçalho). */
function tabelaDo(marcado: string): string {
  return marcado.slice(marcado.indexOf('<table'), marcado.indexOf('</table>'));
}

/** Quantas células `<th>` o cabeçalho tem. */
function cabecalhos(tabela: string): number {
  return (tabela.match(/<th[\s>]/g) ?? []).length;
}

/** Quantas células `<td>` tem cada linha do corpo, na ordem. */
function celulasDoCorpo(tabela: string): number[] {
  return tabela
    .slice(tabela.indexOf('<tbody'))
    .split('<tr')
    .slice(1)
    .map((trecho) => (trecho.match(/<td[\s>]/g) ?? []).length);
}

describe('TabelaApolices: marca e modelo sob a placa', () => {
  it('com marca e modelo do servidor, a linha pequena "marca modelo" aparece sob a placa, como no desenho', () => {
    const html = renderizar({ itens: [{ ...APOLICE, marcaVeiculo: 'Jeep', modeloVeiculo: 'Renegade Longitude' }] });

    expect(html).toMatch(/<button[^>]*>(?:(?!<\/button>).)*BRA2E19(?:(?!<\/button>).)*<\/button><span class="text-corpo-denso text-texto-secundario">Jeep Renegade Longitude<\/span>/s);
  });

  it('sem os campos (API publicada antiga) ou vazios, a linha pequena não aparece e a placa segue igual', () => {
    const semCampos = renderizar();
    const vazios = renderizar({ itens: [{ ...APOLICE, marcaVeiculo: '', modeloVeiculo: null }] });

    expect(semCampos).toContain('BRA2E19');
    expect(semCampos).not.toContain('text-texto-secundario">Jeep');
    expect(vazios).not.toContain('Jeep');
    expect(vazios).not.toContain('undefined');
    expect(vazios).not.toContain('null');
  });
});

describe('TabelaApolices: coluna de ações sem edição (some inteira)', () => {
  it('sem aoEditar, não existe o cabeçalho Ações e cada linha tem o mesmo número de células que o cabeçalho', () => {
    const tabela = tabelaDo(renderizar());

    expect(tabela).not.toContain(SEGUROS_COLUNA_ACOES);
    expect(tabela).not.toContain('Editar AP-1001');
    expect(cabecalhos(tabela)).toBe(6);
    expect(celulasDoCorpo(tabela)).toEqual([6]);
  });

  it('sem aoEditar, a linha de esqueleto e o estado vazio acompanham as 6 colunas', () => {
    const carregando = tabelaDo(renderizar({ itens: [], carregando: true }));
    const vazio = renderizar({ itens: [] });

    expect(celulasDoCorpo(carregando)).toEqual([6, 6, 6, 6, 6]);
    expect(vazio).toContain('colSpan="6"');
    expect(vazio).not.toContain('colSpan="7"');
  });

  it('com aoEditar, a coluna Ações existe: cabeçalho, cada linha com 7 células e o botão Editar da apólice', () => {
    const tabela = tabelaDo(renderizar({ aoEditar: () => undefined }));

    expect(tabela).toContain(SEGUROS_COLUNA_ACOES);
    expect(tabela).toContain('Editar AP-1001');
    expect(cabecalhos(tabela)).toBe(7);
    expect(celulasDoCorpo(tabela)).toEqual([7]);
  });
});
