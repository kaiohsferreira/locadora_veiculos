// Código-fonte das tabelas e do painel de locadoras lido como texto (Vite, ?raw).
//
// Funcionários e clientes: a ação de linha passa pelo BotaoAcaoDeLinha (aria-disabled, nunca disabled nativo).
// Locadoras (redesign de 11/12/2026): a linha tem só o nome que abre o painel, sem ação que possa ficar indisponível; por isso
// a tabela de locadoras sai desta lista. A prova equivalente fica no painel de detalhe: Desativar e Reativar usam o Botao com
// aria-disabled e não têm `disabled` nativo, e o nome da linha tem 40 px de altura.
import tabelaFuncionarios from '../usuarios/componentes/TabelaFuncionarios.tsx?raw';
import tabelaClientes from '../usuarios/componentes/TabelaClientes.tsx?raw';
import tabelaLocadoras from '../locadoras/componentes/TabelaLocadoras.tsx?raw';
import painelLocadora from '../locadoras/componentes/GavetaDetalheLocadora.tsx?raw';
import { describe, expect, it } from 'vitest';

const TABELAS: readonly (readonly [string, string])[] = [
  ['funcionários', tabelaFuncionarios],
  ['clientes', tabelaClientes],
];

const IMPORTA_BOTAO_DE_LINHA =
  /import \{ BotaoAcaoDeLinha \} from '@\/features\/plataforma\/compartilhado\/BotaoAcaoDeLinha';/;

/** `disabled` nativo: o atributo sem o prefixo `aria-`. */
const DISABLED_NATIVO = /(?<!aria-)\bdisabled=/;

describe('tabelas da plataforma: ação de linha pelo BotaoAcaoDeLinha', () => {
  it.each(TABELAS)('a tabela de %s importa o BotaoAcaoDeLinha e o usa nas ações', (_nome, codigo) => {
    expect(codigo).toMatch(IMPORTA_BOTAO_DE_LINHA);
    expect(codigo).toContain('<BotaoAcaoDeLinha');
  });

  it.each(TABELAS)('a tabela de %s não tem <button próprio', (_nome, codigo) => {
    expect(codigo).not.toMatch(/<button[\s>]/);
  });
});

describe('locadoras: a linha e o painel de detalhe seguem a mesma regra de ação', () => {
  it('o nome da linha abre o painel e tem 40 px de altura (min-h-10), sem disabled nativo', () => {
    expect(tabelaLocadoras).toContain('min-h-10');
    expect(tabelaLocadoras).not.toMatch(DISABLED_NATIVO);
  });

  it('o painel usa o Botao com aria-disabled para Desativar e Reativar, sem disabled nativo', () => {
    expect(painelLocadora).toContain('aria-disabled={ocupado || undefined}');
    expect(painelLocadora).not.toMatch(DISABLED_NATIVO);
  });

  it('o painel só dispara a ação quando não está ocupado (o clique é ignorado)', () => {
    expect(painelLocadora).toMatch(/if \(!ocupado\) aoDesativar\(/);
    expect(painelLocadora).toMatch(/if \(!ocupado\) aoReativar\(/);
  });
});
