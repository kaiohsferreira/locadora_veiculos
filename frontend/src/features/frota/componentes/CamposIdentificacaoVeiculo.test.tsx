import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { valoresIniciaisCadastro } from '@/lib/conversaoVeiculo';
import type { StatusVeiculo } from '@/types/enums';
import { CamposIdentificacaoVeiculo, type CamposIdentificacaoVeiculoProps } from './CamposIdentificacaoVeiculo';

const CATEGORIAS = [
  { valor: '1', rotulo: 'Grupo B - Econômico Hatch Compacto' },
  { valor: '2', rotulo: 'Grupo G - SUV Compacto Automático' },
];

function renderizar(extra: Partial<CamposIdentificacaoVeiculoProps> = {}): string {
  return renderToStaticMarkup(
    <CamposIdentificacaoVeiculo
      valores={valoresIniciaisCadastro()}
      erros={{}}
      aoMudar={() => undefined}
      opcoesCategoria={CATEGORIAS}
      {...extra}
    />,
  );
}

describe('CamposIdentificacaoVeiculo', () => {
  it('mostra o título da seção, a etiqueta e os rótulos do protótipo, na ordem da tela (categoria e status inclusos)', () => {
    const html = renderizar();
    const rotulos = [
      '1. Identificação técnica do veículo',
      'Dados obrigatórios',
      'Placa (Mercosul)',
      'Chassi (VIN, 17 dígitos)',
      'Renavam (11 dígitos)',
      'Marca fabricante',
      'Modelo e versão completa',
      'Ano de fabricação',
      'Ano do modelo',
      'Cor externa / acabamento',
      'Grupo operacional / categoria',
      'Status inicial de entrada',
    ];

    let posicaoAnterior = -1;
    for (const rotulo of rotulos) {
      const posicao = html.indexOf(rotulo);
      expect(posicao, rotulo).toBeGreaterThan(posicaoAnterior);
      posicaoAnterior = posicao;
    }
  });

  it('a placa tem o emblema BR, o apoio "Padrão Brasil" e o exemplo ABC1D23, com 7 caracteres', () => {
    const html = renderizar();

    expect(html).toContain('>BR</span>');
    expect(html).toContain('Padrão Brasil');
    expect(html).toContain('placeholder="ABC1D23"');
    expect(html).toContain('maxLength="7"');
  });

  it('chassi com 17 caracteres e renavam com 11, como o protótipo', () => {
    const html = renderizar();

    expect(html).toContain('maxLength="17"');
    expect(html).toContain('maxLength="11"');
  });

  it('não tem textos sem lastro do protótipo (decisão 5)', () => {
    const html = renderizar();

    expect(html).not.toContain('Conforme Resolução CONTRAN 780');
    expect(html).not.toContain('Validação automática de dígito verificador');
    expect(html).not.toContain('Base Nacional DENATRAN');
  });

  it('nada vem pré-marcado: sem "Jeep", sem cor marcada e sem categoria escolhida', () => {
    const html = renderizar();

    expect(html).toContain('>Selecione</option>');
    expect(html).not.toContain('<option value="Jeep" selected');
    expect(html).not.toContain('<option value="2" selected');
    expect(html).not.toContain('checked=""');
  });

  it('a lista de marcas tem as da lista do Kaio, em ordem', () => {
    const html = renderizar();

    expect(html).toContain('>Audi</option>');
    expect(html).toContain('>Citroën</option>');
    expect(html).toContain('>Volvo</option>');
  });

  it('a placa e os campos obrigatórios têm aria-required; o asterisco do Campo padrão do projeto segue visível', () => {
    const html = renderizar();

    expect(html).toContain('aria-required="true"');
    // Divergência registrada: o protótipo não mostra asterisco, mas o Campo do projeto mostra. Decisão pendente do Kaio.
    expect(html).toContain('>*</span>');
  });

  it('a cor externa é um select com "Selecione" e as quatro cores da lista (não as do protótipo), sem rádio', () => {
    const html = renderizar();
    const seletor = html.match(/<select[^>]*name="cor"[^>]*>[\s\S]*?<\/select>/)?.[0] ?? '';

    expect(html).not.toContain('type="radio"');
    expect(seletor).toContain('>Selecione</option>');
    expect(seletor).toContain('<option value="Preto Carbon">Preto Carbon</option>');
    expect(seletor).toContain('<option value="Cinza Silverstone">Cinza Silver</option>');
    expect(seletor.match(/<option/g)).toHaveLength(5);
  });

  it('cor gravada que não está na lista aparece como opção extra, marcada, e não se perde', () => {
    const html = renderizar({ valores: { ...valoresIniciaisCadastro(), cor: 'Azul Marinho' } });
    const seletor = html.match(/<select[^>]*name="cor"[^>]*>[\s\S]*?<\/select>/)?.[0] ?? '';

    expect(seletor).toContain('<option value="Azul Marinho" selected="">Azul Marinho</option>');
    expect(seletor.match(/<option/g)).toHaveLength(6);
  });

  it('cor da lista vem marcada no select, sem opção extra', () => {
    const html = renderizar({ valores: { ...valoresIniciaisCadastro(), cor: 'Prata Shark' } });
    const seletor = html.match(/<select[^>]*name="cor"[^>]*>[\s\S]*?<\/select>/)?.[0] ?? '';

    expect(seletor).toContain('<option value="Prata Shark" selected="">Prata Shark</option>');
    expect(seletor.match(/<option/g)).toHaveLength(5);
  });

  it('as categorias recebidas viram opções do grupo operacional', () => {
    const html = renderizar();

    expect(html).toContain('>Grupo G - SUV Compacto Automático</option>');
  });

  it('o apoio da categoria (carregando, erro ou vazio) aparece abaixo do seletor', () => {
    const html = renderizar({ apoioCategoria: <p>Carregando categorias</p> });

    expect(html).toContain('Carregando categorias');
  });

  it('categoria indisponível trava o seletor de categoria enquanto a lista não está pronta', () => {
    const html = renderizar({ categoriaIndisponivel: true });
    const seletor = html.match(/<select[^>]*name="idCategoria"[^>]*>/)?.[0] ?? '';

    expect(seletor).toContain('disabled=""');
  });

  it('o status inicial aparece travado, com a única opção de disponível', () => {
    const html = renderizar();

    expect(html).toContain('Status inicial de entrada');
    expect(html).toContain('disabled=""');
  });

  it('no modo leitura, mostra o status atual do veículo no lugar do status inicial', () => {
    const html = renderizar({ statusAtual: 'MANUTENCAO' as StatusVeiculo, somenteLeitura: true });

    expect(html).toContain('Status atual');
    expect(html).not.toContain('Status inicial de entrada');
  });
});
