// Guarda da letra: nenhum arquivo de produção usa tamanhos de texto abaixo de 14 px.
//
// Os tokens antigos (micro, legenda, rotulo, emblema, dado-tabular, xs e o apoio sem sufixo) saíram do tailwind.config.js.
// Legenda (12 px) e micro (11 px) continuam existindo só para o número de um marcador e para o contador de um botão;
// por isso há uma lista de exceção fechada, com um arquivo e uma classe por arquivo. Tamanhos arbitrários abaixo de 14 px
// (text-[12px], text-[0.75rem]) também são bloqueados. apoio-leitura, apoio-faixa e apoio-hero são tokens válidos e não entram.
//
// Lê o código-fonte de src/** como texto (Vite, import.meta.glob com ?raw). Arquivos *.test.* ficam de fora.
import { describe, expect, it } from 'vitest';

const FONTES: Record<string, string> = import.meta.glob('../**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Classes de tamanho removidas ou só permitidas em exceção. `apoio` com (?![\w-]) pega só o token antigo, não apoio-leitura. */
const CLASSES_PROIBIDAS = /(?<![\w-])text-(?:micro|legenda|rotulo|emblema|dado-tabular|xs|apoio)(?![\w-])/g;

/** Tamanho arbitrário em px ou rem; a regra compara com 14 px (rem convertido a 16 px). */
const TAMANHO_ARBITRARIO = /(?<![\w-])text-\[(\d+(?:\.\d+)?)(px|rem)\]/g;

const TAMANHO_MINIMO_PX = 14;

/**
 * Exceções fechadas: cada arquivo pode ter exatamente uma ocorrência, da classe indicada.
 * Qualquer outra ocorrência nesse arquivo quebra o teste.
 */
const EXCECOES: ReadonlyMap<string, string> = new Map([
  ['features/locacoes/vistoria/ListaAvarias.tsx', 'text-legenda'],
  ['features/vendas/pages/CatalogoSeminovosPagina.tsx', 'text-micro'],
]);

/** Devolve as classes de tamanho proibidas encontradas no código. */
function acharTamanhosProibidos(codigo: string): string[] {
  const achados = [...codigo.matchAll(CLASSES_PROIBIDAS)].map((m) => m[0]);
  for (const m of codigo.matchAll(TAMANHO_ARBITRARIO)) {
    const px = m[2] === 'rem' ? Number(m[1]) * 16 : Number(m[1]);
    if (px < TAMANHO_MINIMO_PX) achados.push(m[0]);
  }
  return achados;
}

/** Caminho relativo a src/, sem o prefixo do glob. */
function caminhoDeProducao(chave: string): string {
  return chave.replace(/^\.\.\//, '');
}

const PRODUCAO: ReadonlyMap<string, string> = new Map(
  Object.entries(FONTES)
    .map(([chave, codigo]): [string, string] => [caminhoDeProducao(chave), codigo])
    .filter(([caminho]) => !/\.test\.tsx?$/.test(caminho)),
);

describe('letra: a produção não usa texto abaixo de 14 px', () => {
  it('lê os arquivos de produção de src (a leitura do glob não pode vir vazia)', () => {
    expect(PRODUCAO.size).toBeGreaterThan(100);
    expect(PRODUCAO.has('features/vendas/pages/GestaoVendasPagina.tsx')).toBe(true);
  });

  it('nenhum arquivo de produção fora da exceção usa tamanho abaixo de 14 px', () => {
    const violacoes: string[] = [];

    for (const [caminho, codigo] of PRODUCAO) {
      const classeExcecao = EXCECOES.get(caminho);
      const achados = acharTamanhosProibidos(codigo);

      if (classeExcecao === undefined) {
        if (achados.length > 0) violacoes.push(`${caminho}: ${achados.join(', ')}`);
        continue;
      }
      if (achados.length !== 1 || achados[0] !== classeExcecao) {
        violacoes.push(`${caminho}: a exceção permite só uma ocorrência de ${classeExcecao}, achou [${achados.join(', ')}]`);
      }
    }

    for (const caminho of EXCECOES.keys()) {
      if (!PRODUCAO.has(caminho)) violacoes.push(`${caminho}: arquivo da exceção não existe mais`);
    }

    expect(violacoes).toEqual([]);
  });

  it('o detector acusa as classes proibidas e aceita os tokens válidos (prova do próprio critério)', () => {
    expect(acharTamanhosProibidos('<span className="text-legenda">')).toEqual(['text-legenda']);
    expect(acharTamanhosProibidos('<p className="md:text-micro">')).toEqual(['text-micro']);
    expect(acharTamanhosProibidos('<p className="text-apoio">')).toEqual(['text-apoio']);
    expect(acharTamanhosProibidos('<p className="text-[12px]">')).toEqual(['text-[12px]']);
    expect(acharTamanhosProibidos('<p className="text-[0.75rem]">')).toEqual(['text-[0.75rem]']);
    expect(acharTamanhosProibidos('<p className="text-[1.25rem] text-corpo-denso">')).toEqual([]);
    expect(acharTamanhosProibidos('<p className="text-apoio-leitura text-apoio-faixa text-apoio-hero">')).toEqual([]);
  });
});
