import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { ItemPainelOperacional } from '@/types/painelOperacional';
import { CartaoRetiradaHoje } from './CartaoRetiradaHoje';

/** Nome longo: é o que antes alargava a coluna e hoje quebra em linhas abaixo de 640 px. */
const NOME_LONGO = 'Maria Aparecida dos Santos Figueiredo Carvalho';

const RESERVA: ItemPainelOperacional = {
  origem: 'RESERVA',
  idReserva: 12,
  idLocacao: null,
  codigoReserva: 'AV-00042',
  dataHora: '30/11/2026 00:00',
  status: 'CONFIRMADA',
  idCliente: 1,
  nomeCliente: NOME_LONGO,
  cpfMascarado: null,
  idVeiculo: 3,
  placa: 'BRA2E19',
  marca: 'Jeep',
  modelo: 'Renegade',
  categoriaVeiculo: 'SUV Médio',
  vistoriaPendente: null,
};

/** Locação entregue às 10:00: é a que mostra o selo da hora. */
const LOCACAO: ItemPainelOperacional = {
  ...RESERVA,
  origem: 'LOCACAO',
  idReserva: 54,
  idLocacao: 55,
  nomeCliente: 'Bruno Lima',
  status: 'EM_ANDAMENTO',
  dataHora: '30/11/2026 10:00',
};

function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Renderiza o cartão como a fila da tela (dentro de uma lista e de um roteador). */
function renderizar(item: ItemPainelOperacional, somenteConsulta: boolean): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <ul>
        <CartaoRetiradaHoje item={item} cargo="ATENDENTE" somenteConsulta={somenteConsulta} />
      </ul>
    </MemoryRouter>,
  );
}

/** Lista de classes do elemento de texto exato (um span que só tem o texto dentro). */
function classesDoTexto(html: string, texto: string): string[] {
  const achou = new RegExp(`<span class="([^"]*)"[^>]*>${escaparRegex(texto)}</span>`).exec(html);
  return (achou?.[1] ?? '').split(' ').filter(Boolean);
}

/** Lista de classes do bloco que contém o texto exato como primeiro filho (o contêiner do nome). */
function classesDoContainerDoTexto(html: string, texto: string): string[] {
  const achou = new RegExp(`<div[^>]*class="([^"]*)"[^>]*><span class="[^"]*"[^>]*>${escaparRegex(texto)}</span>`).exec(html);
  return (achou?.[1] ?? '').split(' ').filter(Boolean);
}

for (const somenteConsulta of [false, true]) {
  const visao = somenteConsulta ? 'visão da equipe' : 'visão da locadora';

  describe(`CartaoRetiradaHoje no celular (${visao}): nome do cliente inteiro abaixo de 640 px`, () => {
    it('o nome tem break-words e sm:truncate, sem truncate solto', () => {
      const classes = classesDoTexto(renderizar(RESERVA, somenteConsulta), NOME_LONGO);

      expect(classes).toContain('break-words');
      expect(classes).toContain('sm:truncate');
      expect(classes).not.toContain('truncate');
    });

    it('o texto do nome sai inteiro na marcação', () => {
      const html = renderizar(RESERVA, somenteConsulta);

      expect(html).toContain(NOME_LONGO);
    });

    it('o contêiner do nome tem min-w-0, para o nome não passar por cima do selo ao lado', () => {
      const classes = classesDoContainerDoTexto(renderizar(RESERVA, somenteConsulta), NOME_LONGO);

      expect(classes).toContain('min-w-0');
    });

    it('o selo da hora continua com shrink-0 (locação entregue às 10:00)', () => {
      const html = renderizar(LOCACAO, somenteConsulta);
      const achou = new RegExp(
        '<span class="([^"]*)"[^>]*><span class="material-symbols-outlined[^"]*"[^>]*>schedule</span>10:00</span>',
      ).exec(html);
      const classes = (achou?.[1] ?? '').split(' ').filter(Boolean);

      expect(achou).not.toBeNull();
      expect(classes).toContain('shrink-0');
    });
  });
}
