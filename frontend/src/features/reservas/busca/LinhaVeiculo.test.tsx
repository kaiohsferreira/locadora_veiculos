import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';
import type { VeiculoDisponivel } from '@/types/veiculos';
import { LinhaVeiculo } from './LinhaVeiculo';

const VEICULO: VeiculoDisponivel = {
  idVeiculo: 7,
  idCategoria: 3,
  categoriaNome: 'Econômico',
  marca: 'Fiat',
  modelo: 'Argo',
  anoModelo: 2024,
  cor: 'Prata',
  valorDiaria: 129.9,
  valorDiariaStr: 'R$ 129,90',
  locadoraNomeFantasia: 'Locadora Paulista',
  locadoraCidade: 'São Paulo',
  locadoraUf: 'SP',
};

function renderizar(veiculo: VeiculoDisponivel): string {
  return renderToStaticMarkup(
    <StaticRouter location="/veiculos?cidade=S%C3%A3o+Paulo">
      <ul>
        <LinhaVeiculo veiculo={veiculo} consulta="?dataRetirada=2099-06-10" aoFalharFoto={() => undefined} />
      </ul>
    </StaticRouter>,
  );
}

describe('LinhaVeiculo (cartão da busca)', () => {
  it('segue a ordem do desenho: nome, preço, Ano e Cor, locadora e os dois botões', () => {
    const html = renderizar(VEICULO);
    const posicoes = [
      html.indexOf('>Fiat Argo<'),
      html.indexOf('R$ 129,90'),
      html.indexOf('<dl'),
      html.indexOf('Locadora Paulista'),
      html.indexOf('Reservar agora'),
    ];
    for (const posicao of posicoes) expect(posicao).toBeGreaterThan(-1);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
  });

  it('mostra Ano e Cor entre duas linhas, sem caixa, com texto de 14 px', () => {
    const html = renderizar(VEICULO);
    expect(html).toMatch(/<dl class="grid grid-cols-2 gap-x-4 border-y border-linha py-3 text-corpo-denso">/);
    expect(html).not.toContain('divide-x');
    expect(html).toContain('<dt class="text-texto-secundario">Ano</dt><dd class="break-words font-semibold text-preto">2024</dd>');
    expect(html).toContain('<dt class="text-texto-secundario">Cor</dt><dd class="break-words font-semibold text-preto">Prata</dd>');
  });

  it('põe "/ dia" em 14 px, sem a fonte de 12 px', () => {
    const html = renderizar(VEICULO);
    expect(html).toMatch(/<span class="whitespace-nowrap text-corpo-denso">\/ dia<\/span>/);
    expect(html).not.toMatch(/whitespace-nowrap text-legenda/);
  });

  it('não mostra o item de cor quando a cor vem vazia', () => {
    const html = renderizar({ ...VEICULO, cor: '   ' });
    expect(html).toContain('>Ano</dt>');
    expect(html).not.toContain('>Cor</dt>');
  });

  it('não mostra a lista quando nem ano nem cor têm valor', () => {
    const html = renderizar({ ...VEICULO, anoModelo: 0, cor: null });
    expect(html).not.toContain('<dl');
    expect(html).not.toContain('>Ano</dt>');
    expect(html).not.toContain('>Cor</dt>');
    expect(html).toContain('Reservar agora');
  });
});
