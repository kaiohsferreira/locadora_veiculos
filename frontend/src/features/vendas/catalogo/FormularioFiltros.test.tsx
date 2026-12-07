import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CATALOGO_BOTAO_APLICAR,
  CATALOGO_BOTAO_LIMPAR,
  CATALOGO_ERRO_KM_INVALIDO,
  CATALOGO_ERRO_MARCA_TAMANHO,
  CATALOGO_ERRO_PRECO_INVALIDO,
  CATALOGO_ROTULO_ANO,
  CATALOGO_ROTULO_ATE,
  CATALOGO_ROTULO_DE,
  CATALOGO_ROTULO_FAIXA_PRECO,
  CATALOGO_ROTULO_KM,
  CATALOGO_ROTULO_MARCA,
} from '@/lib/mensagensCatalogo';
import { FormularioFiltros, type FormularioFiltrosProps } from './FormularioFiltros';
import { CAMPOS_FILTRO_VAZIOS } from './filtrosCatalogo';

/** Classe do envoltório de Marca e de Km que desce o campo inteiro a partir de `md` (ver FormularioFiltros.tsx). */
const CLASSE_DESCIDA = 'md:pt-7';
/** Classes de espaçamento (padding, margem, gap e space), com ou sem prefixo de tela. */
const ESPACAMENTO = /(^|:)-?(?:p|m|px|py|pt|pr|pb|pl|mx|my|mt|mr|mb|ml|gap|gap-x|gap-y|space-x|space-y)-/;
/** Só margens (o padding interno da caixa, como `px-3`, não conta). */
const MARGEM = /(^|:)-?m[trblxy]?-/;
const ID_BASE = 'filtro';
const ID_JANELA = 'filtro-janela';

/** Caixas de Marca e de Km (cada uma num envoltório próprio) e as quatro caixas dos grupos. */
const CAIXAS_SOZINHAS = [`${ID_BASE}-marca`, `${ID_BASE}-km-maximo`];
const CAIXAS_DOS_GRUPOS = [`${ID_BASE}-preco-minimo`, `${ID_BASE}-preco-maximo`, `${ID_BASE}-ano-minimo`, `${ID_BASE}-ano-maximo`];

function renderizar(sobrescrever: Partial<FormularioFiltrosProps> = {}): string {
  const props: FormularioFiltrosProps = {
    idBase: ID_BASE,
    campos: CAMPOS_FILTRO_VAZIOS,
    erros: {},
    aoMudar: () => undefined,
    aoAplicar: () => undefined,
    aoLimpar: () => undefined,
    ...sobrescrever,
  };
  return renderToStaticMarkup(<FormularioFiltros {...props} />);
}

/** Marcação inteira da caixa de texto com este id (a tag `<input ...>`). */
function caixa(html: string, id: string): string {
  const achado = html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`));
  if (!achado) throw new Error(`Caixa ${id} não encontrada na marcação`);
  return achado[0];
}

/** Classes do atributo `class` de uma caixa. */
function classesDaCaixa(html: string, id: string): string[] {
  const classe = caixa(html, id).match(/class="([^"]*)"/)?.[1] ?? '';
  return classe.split(/\s+/).filter((item) => item.length > 0);
}

/**
 * Classes do envoltório que contém o campo deste id: o `div` cujo filho direto é o campo (rótulo, caixa e erro).
 * Para Marca e Km é o próprio envoltório com a descida; para as caixas dos grupos é a grade do grupo.
 */
function classesDoEnvoltorio(html: string, id: string): string[] {
  const achado = html.match(new RegExp(`<div class="([^"]*)"><div class="flex flex-col gap-1"><label for="${id}"`));
  const classe = achado?.[1];
  if (classe === undefined) throw new Error(`Envoltório do campo ${id} não encontrado na marcação`);
  return classe.split(/\s+/).filter((item) => item.length > 0);
}

function espacamentoDe(classes: string[]): string[] {
  return classes.filter((classe) => ESPACAMENTO.test(classe));
}

function margemDe(classes: string[]): string[] {
  return classes.filter((classe) => MARGEM.test(classe));
}

function escapar(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

describe('FormularioFiltros: Marca e Km descem o campo inteiro a partir de md', () => {
  it('a grade continua com uma coluna no celular, duas a partir de md e quatro a partir de xl', () => {
    const html = renderizar();

    expect(html).toContain('class="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4"');
  });

  it('Marca e Km ficam cada um num envoltório com md:pt-7, que desce rótulo, caixa e erro juntos', () => {
    const html = renderizar();

    for (const id of CAIXAS_SOZINHAS) {
      expect(classesDoEnvoltorio(html, id)).toContain(CLASSE_DESCIDA);
    }
  });

  it('as caixas de Marca e de Km não têm mais classe de margem: a descida fica só no envoltório', () => {
    const html = renderizar();

    for (const id of CAIXAS_SOZINHAS) {
      expect(margemDe(classesDaCaixa(html, id))).toEqual([]);
    }
  });

  it('nenhuma caixa dos grupos "De"/"Até" está num envoltório com a descida: cada fieldset tem a grade de duas colunas e nenhuma descida', () => {
    const html = renderizar();
    const grupos = html.match(/<fieldset[^>]*>.*?<\/fieldset>/g) ?? [];

    expect(grupos.length).toBe(2);
    for (const grupo of grupos) {
      expect(grupo).not.toContain(CLASSE_DESCIDA);
      expect(grupo.match(/class="grid grid-cols-2 gap-3"/g)?.length).toBe(1);
    }
    for (const id of CAIXAS_DOS_GRUPOS) {
      expect(grupos.some((grupo) => grupo.includes(`id="${id}"`))).toBe(true);
    }
  });

  it('o único espaçamento do envoltório de Marca e de Km é md:pt-7: no celular ele não ganha espaço em cima', () => {
    const html = renderizar();

    for (const id of CAIXAS_SOZINHAS) {
      expect(espacamentoDe(classesDoEnvoltorio(html, id))).toEqual([CLASSE_DESCIDA]);
    }
  });

  it('a janela do celular (idBase filtro-janela) tem a mesma marcação e a mesma descida', () => {
    const html = renderToStaticMarkup(
      <FormularioFiltros
        idBase={ID_JANELA}
        campos={CAMPOS_FILTRO_VAZIOS}
        erros={{}}
        aoMudar={() => undefined}
        aoAplicar={() => undefined}
        aoLimpar={() => undefined}
      />,
    );

    expect(html).toContain('class="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4"');
    for (const sufixo of ['marca', 'km-maximo']) {
      const id = `${ID_JANELA}-${sufixo}`;
      expect(espacamentoDe(classesDoEnvoltorio(html, id))).toEqual([CLASSE_DESCIDA]);
      expect(margemDe(classesDaCaixa(html, id))).toEqual([]);
    }
  });
});

describe('FormularioFiltros: rótulos, grupos e textos (inalterados)', () => {
  it('cada caixa tem um rótulo visível ligado a ela pelo id', () => {
    const html = renderizar();
    const pares: [string, string][] = [
      [`${ID_BASE}-marca`, CATALOGO_ROTULO_MARCA],
      [`${ID_BASE}-preco-minimo`, CATALOGO_ROTULO_DE],
      [`${ID_BASE}-preco-maximo`, CATALOGO_ROTULO_ATE],
      [`${ID_BASE}-ano-minimo`, CATALOGO_ROTULO_DE],
      [`${ID_BASE}-ano-maximo`, CATALOGO_ROTULO_ATE],
      [`${ID_BASE}-km-maximo`, CATALOGO_ROTULO_KM],
    ];

    for (const [id, rotulo] of pares) {
      expect(html).toMatch(new RegExp(`<label for="${id}"[^>]*>${escapar(rotulo)}</label>`));
    }
  });

  it('os dois grupos são fieldset com legend, com o título de cada um na legend', () => {
    const html = renderizar();

    for (const titulo of [CATALOGO_ROTULO_FAIXA_PRECO, CATALOGO_ROTULO_ANO]) {
      expect(html).toMatch(new RegExp(`<fieldset[^>]*><legend[^>]*>${escapar(titulo)}</legend>`));
    }
    expect(html.match(/<fieldset/g)?.length).toBe(2);
  });

  it('cada grupo mantém as duas caixas lado a lado em uma grade de duas colunas', () => {
    const html = renderizar();

    expect(html.match(/class="grid grid-cols-2 gap-3"/g)?.length).toBe(2);
  });

  it('mantém os botões Limpar e Aplicar, e o Aplicar envia o formulário', () => {
    const html = renderizar();

    expect(html).toContain(CATALOGO_BOTAO_LIMPAR);
    expect(html).toContain(CATALOGO_BOTAO_APLICAR);
    expect(html).toContain('type="submit"');
  });
});

describe('FormularioFiltros: com erros, a mensagem aparece no campo e o envoltório continua no lugar', () => {
  it('sem erro não há aviso de alerta na tela', () => {
    const html = renderizar();

    expect(html).not.toContain('role="alert"');
  });

  it('cada erro aparece no seu campo, a caixa com erro fica marcada como inválida e Marca e Km seguem no envoltório com a descida (o teste não mede a altura da mensagem)', () => {
    const html = renderizar({
      erros: {
        marca: CATALOGO_ERRO_MARCA_TAMANHO,
        precoMinimo: CATALOGO_ERRO_PRECO_INVALIDO,
        kmMaximo: CATALOGO_ERRO_KM_INVALIDO,
      },
    });

    expect(html.match(/role="alert"/g)?.length).toBe(3);
    expect(html).toContain(CATALOGO_ERRO_MARCA_TAMANHO);
    expect(html).toContain(CATALOGO_ERRO_PRECO_INVALIDO);
    expect(html).toContain(CATALOGO_ERRO_KM_INVALIDO);

    expect(caixa(html, `${ID_BASE}-marca`)).toContain('aria-invalid="true"');
    expect(caixa(html, `${ID_BASE}-preco-minimo`)).toContain('aria-invalid="true"');
    expect(classesDoEnvoltorio(html, `${ID_BASE}-marca`)).toContain(CLASSE_DESCIDA);
    expect(classesDoEnvoltorio(html, `${ID_BASE}-km-maximo`)).toContain(CLASSE_DESCIDA);
    expect(classesDoEnvoltorio(html, `${ID_BASE}-preco-minimo`)).not.toContain(CLASSE_DESCIDA);
  });
});
