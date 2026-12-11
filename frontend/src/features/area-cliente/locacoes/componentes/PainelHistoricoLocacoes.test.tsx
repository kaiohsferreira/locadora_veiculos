import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  PainelHistoricoLocacoes,
  type PainelHistoricoLocacoesProps,
} from '@/features/area-cliente/locacoes/componentes/PainelHistoricoLocacoes';
import { LOCACAO_CANCELADA, LOCACAO_FINALIZADA, respostaComItens } from '@/features/area-cliente/locacoes/fixturasLocacoes';
import { ErroApi } from '@/types/api';
import type { LocacaoCliente } from '@/types/locacoesCliente';

const PROIBIDOS = [
  'prorrogar',
  'recibo',
  'nota fiscal',
  'whatsapp',
  'sac',
  'gold',
  'vaga',
  'loc-',
  '0800',
  'franquia',
  'ilimitada',
  'ver contrato',
];

function renderizar(parcial: Partial<PainelHistoricoLocacoesProps['estado']>, pagina = 1): string {
  const props: PainelHistoricoLocacoesProps = {
    estado: {
      dados: undefined,
      carregando: false,
      erro: null,
      atualizando: false,
      aoTentarNovamente: () => undefined,
      ...parcial,
    },
    pagina,
    aoMudarPagina: () => undefined,
    aoFalharFotoCapa: () => undefined,
  };
  return renderToStaticMarkup(
    <MemoryRouter>
      <PainelHistoricoLocacoes {...props} />
    </MemoryRouter>,
  );
}

/** Trecho da tabela do histórico (computador). */
function tabelaDe(html: string): string {
  return html.match(/<table\b[^>]*>([\s\S]*?)<\/table>/)?.[1] ?? '';
}

/** Trecho dos cartões do celular (lista sem tabela). */
function cartoesDe(html: string): string {
  return html.match(/<ul[^>]*aria-label="Locações encerradas e canceladas"[^>]*>([\s\S]*?)<\/ul>/)?.[1] ?? '';
}

describe('PainelHistoricoLocacoes (aba Histórico)', () => {
  it('tem o título "Histórico" e a descrição aprovada', () => {
    const html = renderizar({ dados: respostaComItens([LOCACAO_FINALIZADA], 1) });
    expect(html).toContain('Histórico</h2>');
    expect(html).toContain('Suas últimas locações encerradas ou canceladas.');
  });

  it('a tabela tem as cinco colunas (Veículo, Retirada, Devolução, Valor total e Situação)', () => {
    const tabela = tabelaDe(renderizar({ dados: respostaComItens([LOCACAO_FINALIZADA], 1) }));
    expect(tabela.match(/<th /g)?.length).toBe(5);
    expect(tabela).toContain('Veículo');
    expect(tabela).toContain('Retirada');
    expect(tabela).toContain('Devolução');
    expect(tabela).toContain('Valor total');
    expect(tabela).toContain('Situação');
  });

  it('a linha mostra o número da locação, as datas, o valor total e a situação', () => {
    const tabela = tabelaDe(renderizar({ dados: respostaComItens([LOCACAO_FINALIZADA], 1) }));
    expect(tabela).toContain('Locação nº 9');
    expect(tabela).toContain(LOCACAO_FINALIZADA.dataRetiradaStr);
    expect(tabela).toContain('Finalizada');
    expect(tabela).toContain('R$ 780,00');
  });

  it('locação finalizada não tem valor riscado no cartão do celular', () => {
    const cartoes = cartoesDe(renderizar({ dados: respostaComItens([LOCACAO_FINALIZADA], 1) }));
    expect(cartoes).toContain('Finalizada');
    expect(cartoes).not.toContain('line-through');
  });

  it('cancelada: o valor do cartão fica riscado e em cinza, e a situação usa o chip vermelho com o texto', () => {
    const cartoes = cartoesDe(renderizar({ dados: respostaComItens([LOCACAO_CANCELADA], 1) }));
    expect(cartoes).toContain('line-through');
    expect(cartoes).toContain('Cancelada');
    expect(cartoes).toContain('bg-situacao-atraso-fundo');
  });

  it('locação sem valor total (em andamento ou cancelada) mostra "Sem valor"', () => {
    const semValor: LocacaoCliente = { ...LOCACAO_CANCELADA, valorTotal: null, valorTotalStr: null };
    const tabela = tabelaDe(renderizar({ dados: respostaComItens([semValor], 1) }));
    expect(tabela).toContain('Sem valor');
  });

  it('a tabela fica numa caixa que rola na horizontal (sem rolar a página)', () => {
    const html = renderizar({ dados: respostaComItens([LOCACAO_FINALIZADA], 1) });
    expect(html).toMatch(/<div class="[^"]*overflow-x-auto[^"]*"><table/);
  });

  it('sem histórico: o título e a descrição aprovados de vazio, sem lista', () => {
    const html = renderizar({ dados: respostaComItens([], 0) });
    expect(html).toContain('Nenhuma locação no histórico.');
    expect(html).toContain('Locações encerradas e canceladas aparecem aqui.');
    expect(html).not.toContain('Locação nº');
  });

  it('erro sem dado: título de erro aprovado e a tentativa de novo', () => {
    const html = renderizar({ erro: new ErroApi({ status: 500, mensagem: 'Falha.' }) });
    expect(html).toContain('Não foi possível carregar suas locações.');
    expect(html).toContain('Tentar novamente');
  });

  it('carregando: o esqueleto fica dentro de uma área ocupada, sem dado', () => {
    const html = renderizar({ carregando: true });
    expect(html).toContain('aria-busy="true"');
    expect(html).not.toContain('Locação nº');
  });

  it('falha de foto de capa: o aviso aparece uma vez, com a mensagem do servidor', () => {
    const MENSAGEM = 'Não foi possível carregar as fotos agora. Tente novamente em instantes.';
    const comFalha: LocacaoCliente[] = [
      { ...LOCACAO_FINALIZADA, fotoCapa: null, erroFotoCapa: MENSAGEM },
      { ...LOCACAO_CANCELADA, fotoCapa: null, erroFotoCapa: MENSAGEM },
    ];
    const html = renderizar({ dados: respostaComItens(comFalha, 2) });
    expect(html.split('<output').length - 1).toBe(1);
    expect(html.split(MENSAGEM).length - 1).toBe(1);
  });

  it('nenhum termo sem lastro aparece no histórico', () => {
    const html = renderizar({ dados: respostaComItens([LOCACAO_FINALIZADA, LOCACAO_CANCELADA], 2) }).toLowerCase();
    for (const termo of PROIBIDOS) {
      expect(html, `termo proibido: ${termo}`).not.toContain(termo);
    }
  });
});
