import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { ItemPainelOperacional } from '@/types/painelOperacional';
import { ColunaDevolucoesHoje } from './ColunaDevolucoesHoje';

/** Nome longo, marca e modelo longos: é o caso em que a linha da placa e do modelo aperta. */
const NOME_LONGO = 'Maria Aparecida dos Santos Figueiredo Carvalho';
const MODELO_LONGO = 'T-Cross Comfortline Turbo Automático Extra Longo';

const DEVOLUCAO: ItemPainelOperacional = {
  origem: 'LOCACAO',
  idReserva: 54,
  idLocacao: 60,
  codigoReserva: 'AV-00060',
  dataHora: '30/11/2026 10:00',
  status: 'ATRASADA',
  idCliente: 1,
  nomeCliente: NOME_LONGO,
  cpfMascarado: null,
  idVeiculo: 3,
  placa: 'KCK1A90',
  marca: 'Volkswagen',
  modelo: MODELO_LONGO,
  categoriaVeiculo: 'Grupo B',
  vistoriaPendente: null,
};

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Renderiza a coluna com uma devolução, como a tela faz (dentro de um roteador). */
function renderizar(somenteConsulta: boolean): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <ColunaDevolucoesHoje devolucoes={[DEVOLUCAO]} cargo="ATENDENTE" somenteConsulta={somenteConsulta} />
    </MemoryRouter>,
  );
}

/** Lista de classes do elemento de texto exato (um span que só tem o texto dentro). */
function classesDoTexto(html: string, texto: string): string[] {
  const achou = new RegExp(`<span class="([^"]*)"[^>]*>${escaparRegex(texto)}</span>`).exec(html);
  return (achou?.[1] ?? '').split(' ').filter(Boolean);
}

for (const somenteConsulta of [false, true]) {
  const visao = somenteConsulta ? 'visão da equipe' : 'visão da locadora';

  describe(`ColunaDevolucoesHoje no celular (${visao}): nome, placa, marca e modelo`, () => {
    it('o nome do cliente tem break-words e sm:truncate, sem truncate solto', () => {
      const classes = classesDoTexto(renderizar(somenteConsulta), NOME_LONGO);

      expect(classes).toContain('break-words');
      expect(classes).toContain('sm:truncate');
      expect(classes).not.toContain('truncate');
    });

    it('o nome sai inteiro na marcação', () => {
      const html = renderizar(somenteConsulta);

      expect(html).toContain(NOME_LONGO);
    });

    it('o elemento que envolve a placa tem flex e shrink-0, e é o pai direto da placa', () => {
      // Apoia-se na marcação da raiz da PlacaMercosul (inline-flex flex-col overflow-hidden): se a placa mudar de marcação, este teste precisa acompanhar.
      const achou = /<div class="([^"]*)"><div class="inline-flex flex-col overflow-hidden/.exec(renderizar(somenteConsulta));
      const classes = (achou?.[1] ?? '').split(' ').filter(Boolean);

      expect(achou).not.toBeNull();
      expect([...classes].sort()).toEqual(['flex', 'shrink-0']);
    });

    it('a marca e o modelo continuam com break-words e sem truncate', () => {
      const html = renderizar(somenteConsulta);

      for (const texto of ['Volkswagen', MODELO_LONGO]) {
        const classes = classesDoTexto(html, texto);
        expect(classes).toContain('break-words');
        expect(classes).not.toContain('truncate');
      }
    });
  });
}
