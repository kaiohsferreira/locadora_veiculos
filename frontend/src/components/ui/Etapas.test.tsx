import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Etapas } from './Etapas';

const etapas = [
  { chave: 'conferencia', rotulo: 'Conferência' },
  { chave: 'vistoria', rotulo: 'Vistoria' },
  { chave: 'contrato', rotulo: 'Contrato' },
];

const descricoes = { concluida: 'concluída', atual: 'etapa atual', pendente: 'pendente' };

describe('Etapas', () => {
  it('marca a etapa atual com aria-current e as anteriores como concluídas', () => {
    const html = renderToStaticMarkup(
      <Etapas etapas={etapas} atual={1} rotuloLista="Etapas da retirada" descricoes={descricoes} />,
    );
    expect(html).toContain('aria-label="Etapas da retirada"');
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toContain('bg-situacao-disponivel-fundo');
    expect(html).toContain('>check<');
  });

  it('anuncia a situação de cada etapa em texto, sempre (a cor e o ícone não bastam)', () => {
    const html = renderToStaticMarkup(
      <Etapas etapas={etapas} atual={1} rotuloLista="Etapas" descricoes={descricoes} />,
    );
    expect(html).toContain('<span class="sr-only">concluída</span>');
    expect(html).toContain('<span class="sr-only">etapa atual</span>');
    expect(html).toContain('<span class="sr-only">pendente</span>');
  });

  it('na coluna usa o círculo maior e a lista em coluna', () => {
    const html = renderToStaticMarkup(
      <Etapas etapas={etapas} atual={0} rotuloLista="Etapas" orientacao="coluna" descricoes={descricoes} />,
    );
    expect(html).toContain('flex flex-col gap-5');
    expect(html).toContain('h-8 w-8');
  });

  it('no tema sobre preto, o foco vira o anel de foco sobre preto', () => {
    const html = renderToStaticMarkup(
      <Etapas etapas={etapas} atual={0} rotuloLista="Etapas" tema="sobrePreto" descricoes={descricoes} />,
    );
    expect(html).toContain('outline-acento-foco-sobre-preto');
  });
});
