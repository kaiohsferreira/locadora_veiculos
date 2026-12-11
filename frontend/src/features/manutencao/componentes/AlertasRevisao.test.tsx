import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AlertaRevisaoRetorno, AlertasRevisaoRetorno } from '@/types/manutencao';
import { LinhaAlertaRevisao } from './LinhaAlertaRevisao';
import { ListaAlertasRevisao } from './ListaAlertasRevisao';

// As linhas só montam marcação: nenhum clique acontece aqui (o comportamento dos botões é da página).
const ACOES = { aoAbrirOrdem: vi.fn(), aoVerHistorico: vi.fn(), aoFalharFotoCapa: vi.fn() };

function alerta(parcial: Partial<AlertaRevisaoRetorno>): AlertaRevisaoRetorno {
  return {
    idVeiculo: 1,
    placa: 'BRA2E19',
    marca: 'Chevrolet',
    modelo: 'Onix Plus LTZ',
    categoriaNome: 'Grupo B',
    kmAtual: 19820,
    kmUltimaPreventiva: 10000,
    kmProximaRevisao: 20000,
    faltamKm: 180,
    percentualCiclo: 98.2,
    situacao: 'PROXIMA',
    fotoCapa: null,
    erroFotoCapa: null,
    ...parcial,
  };
}

/** Uma linha dentro de uma tabela, para o HTML ficar válido na renderização estática. */
function linha(parcial: Partial<AlertaRevisaoRetorno>, extra: Partial<Parameters<typeof LinhaAlertaRevisao>[0]> = {}) {
  return renderToStaticMarkup(
    <table>
      <tbody>
        <LinhaAlertaRevisao alerta={alerta(parcial)} {...ACOES} {...extra} />
      </tbody>
    </table>,
  );
}

/** Textos que o desenho mostrava e que o P7 cortou: nenhum pode aparecer, nem desligado. */
const TEXTOS_CORTADOS = [
  'Programar',
  'Revisão Nível 3',
  'Revisão Nível 5',
  'Mais Opções',
  'Ver Telemetria',
  'Agendar Revisão',
  'Agendar manutenção',
  'Exportar Relatório',
  'Crítico',
  'Revisão Iminente',
];

describe('LinhaAlertaRevisao: faixa vermelha', () => {
  const marcado = linha({ faltamKm: 180 });

  it('mostra quanto falta e o ciclo, no texto e na barra acessível', () => {
    expect(marcado).toContain('Faltam apenas 180 km');
    expect(marcado).toContain('98% do ciclo');
    expect(marcado).toContain('aria-label="98% do ciclo"');
  });

  it('tem Bloquear para oficina e Ver histórico, e não tem Abrir ordem', () => {
    expect(marcado).toContain('Bloquear para oficina');
    expect(marcado).toContain('Ver histórico');
    expect(marcado).not.toContain('Abrir ordem');
  });

  it('pinta a barra e o texto de quanto falta com a cor de erro', () => {
    expect(marcado).toContain('bg-erro');
    expect(marcado).toContain('text-erro-texto');
  });

  it('não mostra a categoria (a linha tem só modelo e placa)', () => {
    expect(marcado).not.toContain('Grupo B');
  });

  it('a revisão vencida diz quanto passou do limite', () => {
    const vencido = linha({ situacao: 'VENCIDA', faltamKm: -320, percentualCiclo: 103.2 });

    expect(vencido).toContain('Passou 320 km do limite');
    expect(vencido).toContain('103% do ciclo');
  });
});

describe('LinhaAlertaRevisao: faixa laranja', () => {
  const marcado = linha({ faltamKm: 1060, percentualCiclo: 89.4, kmAtual: 38940 });

  it('mostra a quilometragem atual, a próxima revisão, o que falta e o ciclo', () => {
    expect(marcado).toContain('38.940');
    expect(marcado).toContain('Próxima: 20.000');
    expect(marcado).toContain('Faltam 1.060 km');
    expect(marcado).toContain('89% do ciclo');
  });

  it('o botão é Abrir ordem e não há Bloquear nem Ver histórico', () => {
    expect(marcado).toContain('Abrir ordem');
    expect(marcado).not.toContain('Bloquear para oficina');
    expect(marcado).not.toContain('Ver histórico');
  });

  it('pinta a barra com a cor pendente, sem a cor de erro', () => {
    expect(marcado).toContain('bg-situacao-pendente-bolinha');
    expect(marcado).not.toContain('bg-erro');
  });
});

describe('LinhaAlertaRevisao: faixa neutra', () => {
  const marcado = linha({ faltamKm: 1500, percentualCiclo: 85 });

  it('mostra Faltam X km com o ciclo, sem ação de bloqueio', () => {
    expect(marcado).toContain('Faltam 1.500 km');
    expect(marcado).toContain('85% do ciclo');
    expect(marcado).not.toContain('Bloquear para oficina');
  });

  it('usa a barra preta do protótipo', () => {
    expect(marcado).toContain('bg-preto');
    expect(marcado).not.toContain('bg-erro');
  });
});

describe('LinhaAlertaRevisao: textos cortados e foto', () => {
  it('nenhuma faixa mostra os textos que o P7 cortou', () => {
    for (const faltam of [180, 1060, 1500]) {
      const marcado = linha({ faltamKm: faltam });
      for (const texto of TEXTOS_CORTADOS) expect(marcado).not.toContain(texto);
    }
  });

  it('usa a capa do veículo na foto, com o nome no texto alternativo', () => {
    const marcado = linha({
      fotoCapa: { url: 'https://arquivo.exemplo/capa.jpg', urlMiniatura: null, expiraEm: '2026-11-20T10:00:00Z' },
    });

    expect(marcado).toContain('src="https://arquivo.exemplo/capa.jpg"');
    expect(marcado).toContain('alt="Foto do veículo Chevrolet Onix Plus LTZ"');
  });

  it('sem capa, mostra o ícone de carro no lugar da foto', () => {
    const marcado = linha({});

    expect(marcado).not.toContain('<img');
    expect(marcado).toContain('directions_car');
  });
});

describe('LinhaAlertaRevisao: equipe da plataforma (só consulta)', () => {
  it('sem as ações de ordem: some Bloquear e Abrir ordem, e Ver histórico fica na faixa vermelha', () => {
    const vermelha = linha({ faltamKm: 180 }, { somenteConsulta: true });
    const laranja = linha({ faltamKm: 1060, percentualCiclo: 89 }, { somenteConsulta: true });

    expect(vermelha).not.toContain('Bloquear para oficina');
    expect(vermelha).toContain('Ver histórico');
    expect(laranja).not.toContain('Abrir ordem');
  });
});

describe('ListaAlertasRevisao: estados', () => {
  const dados: AlertasRevisaoRetorno = {
    total: 2,
    intervaloRevisaoKm: 10000,
    itens: [alerta({ idVeiculo: 1, faltamKm: 180 }), alerta({ idVeiculo: 2, placa: 'ONX9A11', faltamKm: 1060, percentualCiclo: 89 })],
  };
  const base = {
    mensagemErro: null,
    tentando: false,
    aoTentarNovamente: vi.fn(),
    ...ACOES,
  };

  it('com dados: título, frase com a contagem, intervalo padrão e uma linha por alerta', () => {
    const marcado = renderToStaticMarkup(<ListaAlertasRevisao {...base} carregando={false} alertas={dados} />);

    expect(marcado).toContain('Veículos próximos da revisão');
    expect(marcado).toContain('2 requerem atenção');
    expect(marcado).toContain('Intervalo padrão: 10.000 km');
    expect(marcado).toContain('Faltam apenas 180 km');
    expect(marcado).toContain('Faltam 1.060 km');
  });

  it('a tabela tem as quatro colunas do protótipo, dentro de uma área com rolagem própria', () => {
    const marcado = renderToStaticMarkup(<ListaAlertasRevisao {...base} carregando={false} alertas={dados} />);

    expect(marcado).toContain('overflow-x-auto');
    const cabecalhos = ['Veículo', 'Quilometragem', 'Ciclo de revisão', 'Ação'];
    let posicao = -1;
    for (const titulo of cabecalhos) {
      const nova = marcado.indexOf(`>${titulo}<`, posicao + 1);
      expect(nova).toBeGreaterThan(posicao);
      posicao = nova;
    }
  });

  it('um só alerta usa o singular no resumo', () => {
    const marcado = renderToStaticMarkup(
      <ListaAlertasRevisao {...base} carregando={false} alertas={{ ...dados, total: 1, itens: [dados.itens[0]] }} />,
    );

    expect(marcado).toContain('1 requer atenção');
  });

  it('cita os vencidos quando a lista traz todos os alertas', () => {
    const marcado = renderToStaticMarkup(
      <ListaAlertasRevisao
        {...base}
        carregando={false}
        alertas={{ ...dados, itens: [alerta({ situacao: 'VENCIDA', faltamKm: -320, percentualCiclo: 103 }), dados.itens[1]] }}
      />,
    );

    expect(marcado).toContain('1 com revisão vencida');
  });

  it('não cita vencidos quando a lista vem cortada (menos itens que o total)', () => {
    const marcado = renderToStaticMarkup(
      <ListaAlertasRevisao
        {...base}
        carregando={false}
        alertas={{ total: 5, intervaloRevisaoKm: 10000, itens: [alerta({ situacao: 'VENCIDA', faltamKm: -320 })] }}
      />,
    );

    expect(marcado).not.toContain('com revisão vencida');
  });

  it('com foto de capa que falhou, mostra o aviso com a mensagem do servidor', () => {
    const marcado = renderToStaticMarkup(
      <ListaAlertasRevisao
        {...base}
        carregando={false}
        alertas={{ ...dados, itens: [alerta({ erroFotoCapa: 'Não foi possível carregar as fotos agora.' })] }}
      />,
    );

    expect(marcado).toContain('Não foi possível carregar as fotos agora.');
  });

  it('carregando: esqueletos e aria-busy, sem linhas', () => {
    const marcado = renderToStaticMarkup(<ListaAlertasRevisao {...base} carregando alertas={undefined} />);

    expect(marcado).toContain('aria-busy="true"');
    expect(marcado).not.toContain('requerem atenção');
  });

  it('erro: mensagem do alerta com Tentar de novo, e as linhas somem', () => {
    const marcado = renderToStaticMarkup(
      <ListaAlertasRevisao
        {...base}
        carregando={false}
        alertas={undefined}
        mensagemErro="Não foi possível carregar os alertas de revisão."
      />,
    );

    expect(marcado).toContain('Não foi possível carregar os alertas de revisão.');
    expect(marcado).toContain('Tentar de novo');
    expect(marcado).not.toContain('Faltam');
  });

  it('vazio: a mensagem de nenhum alerta, sem o resumo', () => {
    const marcado = renderToStaticMarkup(
      <ListaAlertasRevisao {...base} carregando={false} alertas={{ total: 0, itens: [], intervaloRevisaoKm: 10000 }} />,
    );

    expect(marcado).toContain('Nenhum veículo próximo da revisão.');
    expect(marcado).not.toContain('requerem atenção');
    expect(marcado).not.toContain('requer atenção');
  });
});

describe('ListaAlertasRevisao: controle "Ver os N veículos"', () => {
  const acoes = { aoTentarNovamente: vi.fn(), aoAbrirOrdem: vi.fn(), aoVerHistorico: vi.fn(), aoFalharFotoCapa: vi.fn() };
  function lista(alertas: AlertasRevisaoRetorno | undefined) {
    return renderToStaticMarkup(
      <ListaAlertasRevisao {...acoes} mensagemErro={null} tentando={false} carregando={false} alertas={alertas} />,
    );
  }
  function itens(quantidade: number): AlertaRevisaoRetorno[] {
    return Array.from({ length: quantidade }, (_, indice) => alerta({ idVeiculo: indice + 1, faltamKm: 1100 + indice }));
  }

  it('total igual ao que a tela mostra (seis): sem controle', () => {
    const marcado = lista({ total: 6, intervaloRevisaoKm: 10000, itens: itens(6) });
    expect(marcado).not.toContain('Ver os');
    expect(marcado).not.toContain('aria-expanded');
  });

  it('total maior que o mostrado: controle com N = total e aria-expanded falso, recolhido', () => {
    const marcado = lista({ total: 11, intervaloRevisaoKm: 10000, itens: itens(11) });
    expect(marcado).toContain('Ver os 11 veículos');
    expect(marcado).toContain('aria-expanded="false"');
    expect(marcado).not.toContain('Mostrando os');
  });

  it('total 250 com 100 recebidos: o rótulo usa 100, a nota fica visível e o controle tem o hover de link', () => {
    const marcado = lista({ total: 250, intervaloRevisaoKm: 10000, itens: itens(100) });
    expect(marcado).toContain('Ver os 100 veículos');
    expect(marcado).not.toContain('Ver os 250 veículos');
    expect(marcado).toContain('A lista traz os 100 primeiros de 250 veículos.');
    expect(marcado).toContain('hover:text-texto-secundario');
  });

  it('total igual aos recebidos: sem nota e com o rótulo do total', () => {
    const marcado = lista({ total: 11, intervaloRevisaoKm: 10000, itens: itens(11) });
    expect(marcado).toContain('Ver os 11 veículos');
    expect(marcado).not.toContain('A lista traz');
  });

  it('um só veículo nunca vira "Ver os 1 veículos": sem controle com um ou dois alertas', () => {
    expect(lista({ total: 1, intervaloRevisaoKm: 10000, itens: itens(1) })).not.toContain('Ver os');
    expect(lista({ total: 2, intervaloRevisaoKm: 10000, itens: itens(2) })).not.toContain('Ver os');
  });

  it('sem o campo total (API antiga): sem controle e com todos os itens recebidos, como antes', () => {
    const semTotal = { intervaloRevisaoKm: 10000, itens: itens(8) } as unknown as AlertasRevisaoRetorno;
    const marcado = lista(semTotal);
    expect(marcado).not.toContain('Ver os');
    expect(marcado).not.toContain('undefined');
    expect(marcado.match(/<tr class="border-b border-linha-clara/g)?.length).toBe(8);
  });
});

/** Texto visível de um nó do React (sem os elementos de ícone). */
function textoDoNo(no: ReactNode): string {
  if (typeof no === 'string' || typeof no === 'number') return String(no);
  if (Array.isArray(no)) return no.map(textoDoNo).join('');
  if (isValidElement<{ children?: ReactNode }>(no)) return textoDoNo(no.props.children);
  return '';
}

/** Primeiro botão (qualquer elemento com onClick) da árvore cujo texto contém o rótulo. */
function acharBotao(no: ReactNode, rotulo: string): ReactElement<{ onClick: () => void }> | undefined {
  if (Array.isArray(no)) {
    for (const item of no) {
      const achado = acharBotao(item, rotulo);
      if (achado) return achado;
    }
    return undefined;
  }
  if (!isValidElement<{ children?: ReactNode; onClick?: () => void }>(no)) return undefined;
  if (typeof no.props.onClick === 'function' && textoDoNo(no.props.children).includes(rotulo)) {
    return no as ReactElement<{ onClick: () => void }>;
  }
  return acharBotao(no.props.children, rotulo);
}

describe('LinhaAlertaRevisao: o que o botão manda para o formulário de ordem', () => {
  it('Bloquear para oficina (faixa vermelha) pede a ordem com o tipo Preventiva', () => {
    const aoAbrirOrdem = vi.fn();
    const arvore = LinhaAlertaRevisao({
      alerta: alerta({ idVeiculo: 9, faltamKm: 180 }),
      aoAbrirOrdem,
      aoVerHistorico: vi.fn(),
      aoFalharFotoCapa: vi.fn(),
    });
    acharBotao(arvore, 'Bloquear para oficina')?.props.onClick();
    expect(aoAbrirOrdem).toHaveBeenCalledWith(9, 'PREVENTIVA');
  });

  it('Abrir ordem (faixa laranja) pede a ordem só com o veículo, sem tipo', () => {
    const aoAbrirOrdem = vi.fn();
    const arvore = LinhaAlertaRevisao({
      alerta: alerta({ idVeiculo: 9, faltamKm: 1060, percentualCiclo: 89.4 }),
      aoAbrirOrdem,
      aoVerHistorico: vi.fn(),
      aoFalharFotoCapa: vi.fn(),
    });
    acharBotao(arvore, 'Abrir ordem')?.props.onClick();
    expect(aoAbrirOrdem).toHaveBeenCalledTimes(1);
    expect(aoAbrirOrdem.mock.calls[0]).toHaveLength(1);
    expect(aoAbrirOrdem.mock.calls[0][0]).toBe(9);
  });

  it('Ver histórico (faixa vermelha) manda o id do veículo para a tabela', () => {
    const aoVerHistorico = vi.fn();
    const arvore = LinhaAlertaRevisao({
      alerta: alerta({ idVeiculo: 4, faltamKm: 180 }),
      aoAbrirOrdem: vi.fn(),
      aoVerHistorico,
      aoFalharFotoCapa: vi.fn(),
    });
    acharBotao(arvore, 'Ver histórico')?.props.onClick();
    expect(aoVerHistorico).toHaveBeenCalledWith(4);
  });
});
