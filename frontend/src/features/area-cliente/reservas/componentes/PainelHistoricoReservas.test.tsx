import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AvisoProvider } from '@/components/ui';
import { PainelHistoricoReservas } from '@/features/area-cliente/reservas/componentes/PainelHistoricoReservas';
import type { EstadoListaReservas } from '@/features/area-cliente/reservas/estadoLista';
import {
  RESERVA_HISTORICO,
  semTextosAprovadosDoDesenho,
  TERMOS_SEM_LASTRO,
} from '@/features/area-cliente/reservas/fixturasReservas';
import { ErroApi } from '@/types/api';
import type { RespostaReservas } from '@/types/reservas';

function estado(parcial: Partial<EstadoListaReservas>): EstadoListaReservas {
  return {
    dados: undefined,
    carregando: false,
    erro: null,
    atualizando: false,
    aoTentarNovamente: vi.fn(),
    ...parcial,
  };
}

interface OpcoesPainel {
  estado?: Partial<EstadoListaReservas>;
  buscaAplicada?: string;
}

function renderizar({ estado: parcial = {}, buscaAplicada = '' }: OpcoesPainel): string {
  return renderToStaticMarkup(
    <AvisoProvider>
      <PainelHistoricoReservas
        estado={estado(parcial)}
        pagina={1}
        aoMudarPagina={vi.fn()}
        buscaDigitada={buscaAplicada}
        buscaAplicada={buscaAplicada}
        aoMudarBusca={vi.fn()}
        aoEnviarBusca={vi.fn()}
        aoLimparBusca={vi.fn()}
      />
    </AvisoProvider>,
  );
}

const COM_DADOS: RespostaReservas = {
  itens: [RESERVA_HISTORICO],
  total: 3,
  pagina: 1,
  tamanhoPagina: 10,
};

/** Trecho da tabela do histórico (computador). */
function tabelaDe(html: string): string {
  return html.match(/<table\b[^>]*>([\s\S]*?)<\/table>/)?.[1] ?? '';
}

/** Trecho da lista do celular (cartões). */
function cartoesDe(html: string): string {
  return html.match(/<ul[^>]*aria-label="Histórico de reservas"[^>]*>([\s\S]*?)<\/ul>/)?.[1] ?? '';
}

describe('PainelHistoricoReservas', () => {
  it('tabela com 6 colunas e sem coluna de ações', () => {
    const tabela = tabelaDe(renderizar({ estado: { dados: COM_DADOS } }));
    expect(tabela.match(/<th /g)?.length).toBe(6);
    expect(tabela).toContain('Reserva / data');
    expect(tabela).toContain('Veículo e categoria');
    expect(tabela).toContain('Locadora');
    expect(tabela).toContain('Período');
    expect(tabela).toContain('Valor estimado');
    expect(tabela).toContain('Status');
    expect(tabela).not.toContain('Ações');
  });

  it('a linha mostra código, período com datas, diárias, locadora, status e "—" quando o valor é nulo', () => {
    const tabela = tabelaDe(renderizar({ estado: { dados: COM_DADOS } }));
    expect(tabela).toContain('AV-00017');
    expect(tabela).toContain('18/10/2026 a 21/10/2026');
    expect(tabela).toContain('3 diárias');
    expect(tabela).toContain('Jeep Renegade Longitude');
    expect(tabela).toContain('SUV Compacto Especial');
    expect(tabela).toContain('Locadora Centro');
    expect(tabela).toContain('São Paulo - SP');
    expect(tabela).toContain('Cancelada');
    expect(tabela).toContain('—');
  });

  it('a tabela fica dentro de uma caixa que rola na horizontal (sem rolar a página)', () => {
    const html = renderizar({ estado: { dados: COM_DADOS } });
    expect(html).toMatch(/<div class="[^"]*overflow-x-auto[^"]*"><table/);
  });

  it('os cartões do celular mostram status, código e valor antes dos dados do veículo', () => {
    const cartoes = cartoesDe(renderizar({ estado: { dados: COM_DADOS } }));
    expect(cartoes).toMatch(/Cancelada.*AV-00017.*—.*Jeep Renegade Longitude.*18\/10\/2026 a 21\/10\/2026/);
    expect(cartoes).toContain('São Paulo - SP, Placa BRA2E19');
  });

  it('o cartão do celular mostra a cidade e o total de diárias quando falta a placa', () => {
    const reserva = { ...RESERVA_HISTORICO, placa: '' };
    const cartoes = cartoesDe(renderizar({ estado: { dados: { ...COM_DADOS, itens: [reserva] } } }));
    expect(cartoes).toContain('São Paulo - SP, 3 diárias');
    expect(cartoes).not.toContain('Placa ');
  });

  it('a busca aparece com o rótulo visível, o placeholder e o botão Filtrar', () => {
    const html = renderizar({ estado: { dados: COM_DADOS } });
    expect(html).toContain('Filtrar por código ou modelo');
    expect(html).toContain('placeholder="Filtrar por código ou modelo..."');
    expect(html).toContain('Filtrar');
  });

  it('carregando: linhas de esqueleto e área ocupada', () => {
    const html = renderizar({ estado: { carregando: true } });
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('AV-00017');
  });

  it('vazio sem busca: título do histórico vazio e descrição', () => {
    const html = renderizar({ estado: { dados: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 } } });
    expect(html).toContain('Nenhuma reserva no histórico.');
    expect(html).toContain('Reservas concluídas e canceladas aparecem aqui.');
    expect(html).not.toContain('Limpar busca');
  });

  it('vazio com busca: "Nenhuma reserva encontrada." e o botão Limpar busca', () => {
    const html = renderizar({
      estado: { dados: { itens: [], total: 0, pagina: 1, tamanhoPagina: 10 } },
      buscaAplicada: 'AV-99999',
    });
    expect(html).toContain('Nenhuma reserva encontrada.');
    expect(html).toContain('Limpar busca');
  });

  it('erro sem dado: EstadoErro com Tentar novamente', () => {
    const html = renderizar({ estado: { erro: new ErroApi({ status: 0, mensagem: 'Falha de conexão.' }) } });
    expect(html).toContain('Não foi possível carregar suas reservas.');
    expect(html).toContain('Tentar novamente');
  });

  it('a paginação de 10 em 10 com o resumo das reservas', () => {
    const html = renderizar({ estado: { dados: COM_DADOS } });
    expect(html).toContain('Exibindo');
    expect(html).toContain('reservas');
  });

  it('cartão do celular: o código sai pequeno e em cinza (texto secundário)', () => {
    const cartoes = cartoesDe(renderizar({ estado: { dados: COM_DADOS } }));
    expect(cartoes).toMatch(/<span class="text-corpo-denso text-texto-secundario">AV-00017<\/span>/);
  });

  it('cartão do celular: o valor da concluída fica em negrito e em preto, sem riscado', () => {
    const reserva = { ...RESERVA_HISTORICO, status: 'CONCLUIDA' as const };
    const cartoes = cartoesDe(renderizar({ estado: { dados: { ...COM_DADOS, itens: [reserva] } } }));
    expect(cartoes).toMatch(/<span class="ml-auto text-corpo-denso font-semibold tabular-nums text-preto">—<\/span>/);
    expect(cartoes).not.toContain('line-through');
  });

  it('cartão do celular: o valor da cancelada fica riscado e em cinza', () => {
    const cartoes = cartoesDe(renderizar({ estado: { dados: COM_DADOS } }));
    expect(cartoes).toMatch(/<span class="ml-auto text-corpo-denso tabular-nums text-texto-secundario line-through">—<\/span>/);
  });

  it('cartão do celular: a cancelada usa o chip vermelho com o texto Cancelada (a cor nunca é o único sinal)', () => {
    const cartoes = cartoesDe(renderizar({ estado: { dados: COM_DADOS } }));
    expect(cartoes).toContain('Cancelada');
    expect(cartoes).toContain('bg-situacao-atraso-fundo');
    expect(cartoes).toContain('text-situacao-atraso-texto');
  });

  it('cartão do celular: a concluída usa o chip neutro, sem vermelho', () => {
    const reserva = { ...RESERVA_HISTORICO, status: 'CONCLUIDA' as const };
    const cartoes = cartoesDe(renderizar({ estado: { dados: { ...COM_DADOS, itens: [reserva] } } }));
    expect(cartoes).toContain('Concluída');
    expect(cartoes).toContain('bg-situacao-neutra-fundo');
    expect(cartoes).not.toContain('bg-situacao-atraso-fundo');
  });

  it('cartão do celular sem cidade, com placa: mostra "Placa XXX" (sem as diárias)', () => {
    const reserva = { ...RESERVA_HISTORICO, locadoraCidade: '', locadoraUf: '' };
    const cartoes = cartoesDe(renderizar({ estado: { dados: { ...COM_DADOS, itens: [reserva] } } }));
    expect(cartoes).toContain('Placa BRA2E19');
    expect(cartoes).not.toContain('diárias</p>');
  });

  it('cartão do celular: a última linha junta a cidade e a placa com o prefixo "Placa "', () => {
    const cartoes = cartoesDe(renderizar({ estado: { dados: COM_DADOS } }));
    expect(cartoes).toContain('São Paulo - SP, Placa BRA2E19');
  });

  it('foto do cartão do celular: com capa mostra a miniatura (quando existe) ou a imagem; sem capa, o ícone de carro', () => {
    const URL_IMAGEM = 'https://armazenamento.exemplo/bucket/veiculos/7/fotos/abc.jpg?assinatura=teste';
    const URL_MINIATURA = 'https://armazenamento.exemplo/bucket/veiculos/7/fotos/abc-mini.jpg?assinatura=teste';
    const cartoesComItens = (itens: typeof COM_DADOS.itens): string =>
      cartoesDe(renderizar({ estado: { dados: { ...COM_DADOS, itens } } }));

    const comMiniatura = cartoesComItens([
      { ...RESERVA_HISTORICO, fotoCapa: { url: URL_IMAGEM, urlMiniatura: URL_MINIATURA, expiraEm: '2026-11-16T21:15:00' } },
    ]);
    expect(comMiniatura).toContain(`src="${URL_MINIATURA}"`);
    expect(comMiniatura).not.toContain(`src="${URL_IMAGEM}"`);

    const comImagem = cartoesComItens([
      { ...RESERVA_HISTORICO, fotoCapa: { url: URL_IMAGEM, urlMiniatura: null, expiraEm: '2026-11-16T21:15:00' } },
    ]);
    expect(comImagem).toContain(`src="${URL_IMAGEM}"`);

    const semCapa = cartoesComItens([{ ...RESERVA_HISTORICO, fotoCapa: null }]);
    expect(semCapa).not.toContain('<img');
    expect(semCapa).toContain('directions_car');
  });

  it('nenhum termo sem lastro do desenho aparece no histórico', () => {
    const html = renderizar({ estado: { dados: COM_DADOS } });
    const limpo = semTextosAprovadosDoDesenho(html).toLowerCase();
    for (const termo of TERMOS_SEM_LASTRO) {
      expect(limpo, `termo proibido: ${termo}`).not.toContain(termo.toLowerCase());
    }
  });
});
