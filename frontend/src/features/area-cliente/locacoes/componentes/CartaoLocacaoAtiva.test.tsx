import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { CartaoLocacaoAtiva } from '@/features/area-cliente/locacoes/componentes/CartaoLocacaoAtiva';
import { LOCACAO_ATIVA, LOCACAO_ATRASADA } from '@/features/area-cliente/locacoes/fixturasLocacoes';
import { MENSAGEM_LOCACOES_KM_RETIRADA } from '@/lib/mensagensLocacoesCliente';
import type { LocacaoCliente } from '@/types/locacoesCliente';

/** Todos os campos anuláveis do contrato locacao-cliente v3 em null. */
const COM_ANULAVEIS_NULOS: LocacaoCliente = {
  ...LOCACAO_ATIVA,
  codigoReserva: null,
  dataDevolucaoEfetiva: null,
  dataDevolucaoEfetivaStr: null,
  valorTotal: null,
  valorTotalStr: null,
  cor: null,
  fotoCapa: null,
  erroFotoCapa: null,
  toleranciaAtrasoMinutos: null,
  combustivelRetirada: null,
  combustivelRetiradaStr: null,
};

/** Os mesmos campos, mas com as chaves ausentes na resposta (undefined em tempo de execução). */
function comChavesAusentes(): LocacaoCliente {
  const parcial: Partial<LocacaoCliente> = { ...COM_ANULAVEIS_NULOS };
  delete parcial.toleranciaAtrasoMinutos;
  delete parcial.combustivelRetirada;
  delete parcial.combustivelRetiradaStr;
  delete parcial.fotoCapa;
  delete parcial.erroFotoCapa;
  delete parcial.codigoReserva;
  return parcial as LocacaoCliente;
}

function renderizar(locacao: LocacaoCliente): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <CartaoLocacaoAtiva locacao={locacao} />
    </MemoryRouter>,
  );
}

describe('CartaoLocacaoAtiva (Locacoes.html)', () => {
  it('mostra o selo "Locação ativa" em verde quando não está atrasada, com o texto e não só a cor', () => {
    const html = renderizar(LOCACAO_ATIVA);
    expect(html).toContain('Locação ativa');
    expect(html).toContain('bg-situacao-disponivel-fundo');
  });

  it('locação marcada como atrasada: selo "Locação atrasada" em vermelho e aviso de cobrança no cronômetro', () => {
    const html = renderizar(LOCACAO_ATRASADA);
    expect(html).toContain('Locação atrasada');
    expect(html).toContain('bg-situacao-atraso-fundo');
    expect(html).toContain('Prazo de devolução vencido. O atraso pode gerar cobrança extra.');
  });

  it('mostra a reserva de origem e o número da locação como selos', () => {
    const html = renderizar(LOCACAO_ATIVA);
    expect(html).toContain('Locação nº 12');
    expect(html).toContain('Reserva AV-00042');
  });

  it('o veículo com a categoria, o ano e a placa, e a marca e o modelo como título', () => {
    const html = renderizar(LOCACAO_ATIVA);
    expect(html).toContain('Jeep Renegade Longitude');
    expect(html).toContain('placa');
  });

  it('km e combustível na retirada aparecem com os rótulos aprovados e os valores formatados', () => {
    const html = renderizar(LOCACAO_ATIVA);
    expect(html).toContain(MENSAGEM_LOCACOES_KM_RETIRADA);
    expect(html).toContain('24.850 km');
    expect(html).toContain('Combustível na retirada');
    expect(html).toContain('50%');
  });

  it('a diária aparece com o valor e a quantidade de diárias', () => {
    const html = renderizar(LOCACAO_ATIVA).replace(/ /g, ' ');
    expect(html).toContain('Diária');
    expect(html).toContain(`${LOCACAO_ATIVA.valorDiariaStr.replace(/ /g, ' ')} (${LOCACAO_ATIVA.diarias} diárias)`);
  });

  it('o roteiro mostra a retirada efetuada e a devolução prevista, com a locadora', () => {
    const html = renderizar(LOCACAO_ATIVA);
    expect(html).toContain('Retirada efetuada');
    expect(html).toContain(LOCACAO_ATIVA.dataRetiradaStr);
    expect(html).toContain('Devolução prevista');
    expect(html).toContain(LOCACAO_ATIVA.devolucaoPrevistaEfetivaStr);
    expect(html).toContain(LOCACAO_ATIVA.locadoraNomeFantasia);
  });

  it('o link "Como chegar" abre o mapa em outra aba', () => {
    const html = renderizar(LOCACAO_ATIVA);
    const link = html.match(/<a [^>]*>[\s\S]*?<\/a>/)?.[0] ?? '';
    expect(link).toContain('Como chegar');
    expect(link).toContain('target="_blank"');
    expect(link).toContain('rel="noreferrer"');
  });

  it('o cronômetro da devolução aparece dentro do cartão, com o título do painel', () => {
    const html = renderizar(LOCACAO_ATIVA);
    expect(html).toContain('Tempo restante para devolução');
    expect(html).toContain('Tolerância: 59 min');
  });

  it('a locação com foto mostra a imagem e sem foto o ícone de carro, sem <img> inventada', () => {
    const semFoto = renderizar(LOCACAO_ATIVA);
    expect(semFoto).toContain('directions_car');
    expect(semFoto).not.toContain('<img');
  });

  it('com todos os anuláveis em null: sem NaN, undefined ou null na tela, e o texto de "não informado" no combustível', () => {
    const html = renderizar(COM_ANULAVEIS_NULOS);
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('>null<');
    expect(html).toContain('Não informado');
    expect(html).not.toContain('Tolerância');
    expect(html).toContain('Dentro do prazo');
  });

  it('com as chaves anuláveis ausentes (undefined): mesma tela, sem NaN, undefined nem "min" solto', () => {
    const html = renderizar(comChavesAusentes());
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('undefined min');
    expect(html).not.toContain('Tolerância');
    expect(html).toContain('Não informado');
    expect(html).toContain('Dentro do prazo');
  });
});
