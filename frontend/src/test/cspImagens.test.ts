import configuracao from '../../vercel.json?raw';
import { describe, expect, it } from 'vitest';

interface ItemCabecalho {
  key: string;
  value: string;
}

interface ConfiguracaoVercel {
  headers: { source: string; headers: ItemCabecalho[] }[];
}

/** Cada diretiva da CSP como nome e lista de fontes, na ordem do cabeçalho. */
function diretivasDaPolitica(): Map<string, string[]> {
  const config = JSON.parse(configuracao) as ConfiguracaoVercel;
  const cabecalho = config.headers[0]?.headers.find((item) => item.key === 'Content-Security-Policy');
  if (cabecalho === undefined) throw new Error('Sem cabeçalho Content-Security-Policy no vercel.json.');
  const mapa = new Map<string, string[]>();
  for (const trecho of cabecalho.value.split(';')) {
    const [nome, ...fontes] = trecho.trim().split(/\s+/);
    if (nome !== undefined && nome !== '') mapa.set(nome, fontes);
  }
  return mapa;
}

describe('CSP do vercel.json: imagens', () => {
  it('img-src aceita o próprio site, data:, blob: e https:', () => {
    const imagens = diretivasDaPolitica().get('img-src');
    expect(imagens).toEqual(["'self'", 'data:', 'blob:', 'https:']);
  });

  it('data: não aparece em nenhuma outra diretiva da CSP', () => {
    const diretivas = diretivasDaPolitica();
    const outras = [
      'default-src',
      'script-src',
      'style-src',
      'font-src',
      'connect-src',
      'frame-src',
      'object-src',
      'base-uri',
      'form-action',
      'frame-ancestors',
    ];
    for (const nome of outras) {
      expect(diretivas.has(nome), nome).toBe(true);
      expect(diretivas.get(nome), nome).not.toContain('data:');
    }
    for (const [nome, fontes] of diretivas) {
      if (nome !== 'img-src') expect(fontes, nome).not.toContain('data:');
    }
  });
});
