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
    expect(html).toContain('flex flex-col gap-[22px]');
    expect(html).toContain('h-8 w-8');
  });

  it('na coluna mostra o apoio de cada etapa embaixo do nome, em texto, quando ele existe', () => {
    const comApoio = [
      { chave: 'conferencia', rotulo: 'Conferência', apoio: 'Em preenchimento' },
      { chave: 'vistoria', rotulo: 'Vistoria' },
    ];
    const html = renderToStaticMarkup(
      <Etapas etapas={comApoio} atual={0} rotuloLista="Etapas" orientacao="coluna" descricoes={descricoes} />,
    );
    expect(html).toContain('Em preenchimento');
    expect(html.match(/Em preenchimento/g)).toHaveLength(1);
    expect(html).toContain('font-bold text-preto');
  });

  it('na linha não mostra apoio, mesmo que a etapa o traga', () => {
    const html = renderToStaticMarkup(
      <Etapas
        etapas={[{ chave: 'c', rotulo: 'Conferência', apoio: 'Não aparece' }]}
        atual={0}
        rotuloLista="Etapas"
        descricoes={descricoes}
      />,
    );
    expect(html).not.toContain('Não aparece');
  });

  it('com o marcador padrão, a etapa concluída mostra o ícone de confere (e não o número)', () => {
    const html = renderToStaticMarkup(
      <Etapas etapas={etapas} atual={1} rotuloLista="Etapas" descricoes={descricoes} />,
    );
    const circuloConcluido = html.match(/bg-situacao-disponivel-fundo[^>]*>([\s\S]*?)<span class="sr-only">/);
    expect(circuloConcluido?.[1]).toContain('>check<');
    expect(circuloConcluido?.[1]).not.toContain('>1<');
  });

  it('com marcadorConcluida="numero", a etapa concluída mostra o número e não o ícone de confere', () => {
    const html = renderToStaticMarkup(
      <Etapas etapas={etapas} atual={1} rotuloLista="Etapas" descricoes={descricoes} marcadorConcluida="numero" />,
    );
    const circuloConcluido = html.match(/bg-situacao-disponivel-fundo[^>]*>([\s\S]*?)<span class="sr-only">/);
    expect(circuloConcluido?.[1]).toContain('1');
    expect(circuloConcluido?.[1]).not.toContain('check');
  });

  it('no tema sobre preto, o foco vira o anel de foco sobre preto', () => {
    const html = renderToStaticMarkup(
      <Etapas etapas={etapas} atual={0} rotuloLista="Etapas" tema="sobrePreto" descricoes={descricoes} />,
    );
    expect(html).toContain('outline-acento-foco-sobre-preto');
  });
});
