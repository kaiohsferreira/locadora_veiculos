import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FaixaDestaque } from './FaixaDestaque';

describe('FaixaDestaque', () => {
  it('traz o título em h1 sobre fundo preto', () => {
    const html = renderToStaticMarkup(<FaixaDestaque titulo="Jeep Renegade Longitude" />);
    expect(html).toContain('<h1');
    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('bg-preto');
    expect(html).toContain('text-branco');
  });

  it('mostra situação, informação principal e ações quando informadas', () => {
    const html = renderToStaticMarkup(
      <FaixaDestaque
        titulo="Proposta"
        situacao={<span>Reservado</span>}
        informacao={<span>AV-00042</span>}
        acoes={<button type="button">Voltar</button>}
      />,
    );
    expect(html).toContain('Reservado');
    expect(html).toContain('AV-00042');
    expect(html).toContain('Voltar');
  });

  it('mantém o recuo padrão quando nenhum preenchimento é pedido', () => {
    const html = renderToStaticMarkup(<FaixaDestaque titulo="Proposta" />);
    expect(html).toContain('px-[clamp(16px,3.5vw,48px)] py-7');
    expect(html).not.toContain('px-[clamp(20px,5vw,72px)]');
  });

  it('usa o recuo do conteúdo da página quando preenchimento é "pagina"', () => {
    const html = renderToStaticMarkup(<FaixaDestaque titulo="Jeep Renegade" preenchimento="pagina" />);
    expect(html).toContain('px-[clamp(20px,5vw,72px)] pb-6 pt-5');
    expect(html).not.toContain('py-7');
  });

  it('usa a faixa de página inteira com respiro maior quando preenchimento é "pagina-ampla" (confirmação de locadora)', () => {
    const html = renderToStaticMarkup(<FaixaDestaque titulo="Locadora cadastrada" preenchimento="pagina-ampla" />);
    expect(html).toContain('px-[clamp(20px,5vw,72px)] py-12');
    expect(html).not.toContain('pb-6 pt-5');
    expect(html).not.toContain('py-7');
  });

  it('põe a trilha acima da linha do título, dentro da mesma faixa preta', () => {
    const html = renderToStaticMarkup(
      <FaixaDestaque titulo="Jeep Renegade" trilha={<nav aria-label="Trilha">Aluguel</nav>} />,
    );
    const posicaoTrilha = html.indexOf('aria-label="Trilha"');
    expect(posicaoTrilha).toBeGreaterThan(html.indexOf('bg-preto'));
    expect(posicaoTrilha).toBeLessThan(html.indexOf('<h1'));
  });

  it('aceita classes próprias para o título e a descrição, no lugar das padrão', () => {
    const html = renderToStaticMarkup(
      <FaixaDestaque
        titulo="Jeep Renegade"
        descricao="SUVs, frota 2024"
        classeTitulo="text-titulo-detalhe"
        classeDescricao="text-apoio-faixa"
      />,
    );
    expect(html).toContain('<h1 class="text-titulo-detalhe">Jeep Renegade</h1>');
    expect(html).toContain('<p class="text-apoio-faixa">SUVs, frota 2024</p>');
    expect(html).not.toContain('text-titulo-pagina');
  });
});
