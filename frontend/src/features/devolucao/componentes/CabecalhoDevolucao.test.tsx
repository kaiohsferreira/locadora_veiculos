import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { ContextoDevolucao } from '@/types/devolucao';
import { CabecalhoDevolucao } from './CabecalhoDevolucao';

const contextoBase: ContextoDevolucao = {
  locacao: { idLocacao: 8, idReserva: 5, idVeiculo: 3, kmSaida: 1000, status: 'EM_ANDAMENTO', valorCaucao: 1200 },
  entrada: null, avariasEntrada: [], comparacao: null,
  placa: 'PRV2B34', marca: 'Fiat', modelo: 'Strada', diariasPrevistas: 2, valorDiaria: 100, valorDiariaStr: 'R$ 100,00',
  totalDiarias: 200, totalDiariasStr: 'R$ 200,00', totalExtras: null, totalExtrasStr: null, valorTotalPrevisto: null,
  valorTotalPrevistoStr: null, idConfiguracao: null, versaoEsperada: null, caucao: { situacao: 'PENDENTE', acao: null },
};

const SUBTITULO_SEM_NOME = 'Locação nº 8, Fiat Strada, placa PRV2B34.';

function renderizar(contexto: ContextoDevolucao): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <CabecalhoDevolucao contexto={contexto} />
    </MemoryRouter>,
  );
}

describe('descrição da devolução com o nome do cliente', () => {
  it('com o nome, o nome vira a segunda frase da descrição, como veio do servidor', () => {
    const html = renderizar({ ...contextoBase, nomeCliente: 'Cliente Prova' });
    expect(html).toContain('Locação nº 8, Fiat Strada, placa PRV2B34. Cliente Prova.');
  });

  it('sem o campo (API antiga), a descrição fica como hoje, sem undefined e sem ponto sobrando', () => {
    const html = renderizar(contextoBase);
    expect(html).toContain(SUBTITULO_SEM_NOME);
    expect(html).not.toContain('undefined');
    expect(html).not.toMatch(/PRV2B34\. /);
  });

  it('com texto vazio ou só espaços, a descrição fica como sem o campo', () => {
    for (const nomeCliente of ['', '   ']) {
      const html = renderizar({ ...contextoBase, nomeCliente });
      expect(html).toContain(SUBTITULO_SEM_NOME);
      expect(html).not.toMatch(/PRV2B34\. /);
      expect(html).not.toContain('undefined');
    }
  });

  it('nome com caracteres especiais aparece como texto, sem HTML', () => {
    const html = renderizar({ ...contextoBase, nomeCliente: '<img src=x onerror="alert(1)"> Ana & Filhos' });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x');
    expect(html).toContain('Ana &amp; Filhos.');
  });

  it('o nome não muda de caixa e não ganha ponto quando já termina com ponto', () => {
    expect(renderizar({ ...contextoBase, nomeCliente: 'maria de SOUZA' })).toContain('placa PRV2B34. maria de SOUZA.');
    const html = renderizar({ ...contextoBase, nomeCliente: 'Ana Jr.' });
    expect(html).toContain('placa PRV2B34. Ana Jr.');
    expect(html).not.toContain('Jr..');
  });
});
