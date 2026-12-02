// Código-fonte das três tabelas da plataforma lido como texto (Vite, ?raw). Se uma delas ganhar um botão próprio de ação de
// linha, este teste falha: a ação passa pelo BotaoAcaoDeLinha (aria-disabled, nunca disabled nativo).
import tabelaLocadoras from '../locadoras/componentes/TabelaLocadoras.tsx?raw';
import tabelaFuncionarios from '../usuarios/componentes/TabelaFuncionarios.tsx?raw';
import tabelaClientes from '../usuarios/componentes/TabelaClientes.tsx?raw';
import { describe, expect, it } from 'vitest';

const TABELAS: readonly (readonly [string, string])[] = [
  ['locadoras', tabelaLocadoras],
  ['funcionários', tabelaFuncionarios],
  ['clientes', tabelaClientes],
];

const IMPORTA_BOTAO_DE_LINHA =
  /import \{ BotaoAcaoDeLinha \} from '@\/features\/plataforma\/compartilhado\/BotaoAcaoDeLinha';/;

describe('tabelas da plataforma: ação de linha pelo BotaoAcaoDeLinha', () => {
  it.each(TABELAS)('a tabela de %s importa o BotaoAcaoDeLinha e o usa nas ações', (_nome, codigo) => {
    expect(codigo).toMatch(IMPORTA_BOTAO_DE_LINHA);
    expect(codigo).toContain('<BotaoAcaoDeLinha');
  });

  it.each(TABELAS)('a tabela de %s não tem <button próprio', (_nome, codigo) => {
    expect(codigo).not.toMatch(/<button[\s>]/);
  });
});
