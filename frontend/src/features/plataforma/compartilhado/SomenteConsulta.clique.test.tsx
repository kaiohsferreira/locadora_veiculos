// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import VisaoGeralPlataformaPagina from '@/features/plataforma/visao-geral/VisaoGeralPlataformaPagina';
import {
  CASOS,
  CASOS_DE_CLIQUE,
  CASOS_PENDENTES,
  CASOS_SEM_PENDENCIA,
  LIMITE_DO_TESTE_DE_CLIQUES,
  LISTA_LOCACOES,
  LISTA_PROPOSTAS,
  LISTA_RESERVAS,
  LISTA_VENDAS,
  MENSAGEM_FALHAS_DO_CASO,
  NOME_PAGINACAO,
  botoesDaTela,
  botoesFora,
  conferirEnderecoDoAmbiente,
  controlesProibidos,
  criadaPeloReact,
  destinosProibidos,
  esperarUmaVolta,
  expandidosProibidos,
  itensDeCliqueDaTela,
  linksParaArquivo,
  linksSemHref,
  mensagemDe,
  menusEscondidos,
  papeisDeSelecao,
  passarPeloCaso,
  quadrosEmbutidos,
  renderizarCaso,
  replaceStateOriginal,
  textosProibidos,
  voltarAoEnderecoDoAmbiente,
  type CasoTela,
  type Limpeza,
} from './SomenteConsulta.fixture';
import { apiDeMentira } from '@/test/apiDeMentira';

vi.mock('@/api/client', async () => ({ api: (await import('@/test/apiDeMentira')).apiDeMentira }));

describe('somente consulta (RF3-02)', () => {
  it.each(CASOS.map((caso) => [caso.nome, caso] as const))('%s', async (_nome, caso) => {
    // O espião fica ativo também na limpeza: uma chamada de window.print depois de liberar a resposta é falha da limpeza.
    const espiaPrint = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    // AB4: as escritas da API (POST, PATCH, PUT e DELETE) durante o caso inteiro: desenho, limpeza, rechecagem e desmontagem.
    // Cada espião chama o original.
    const escritas: string[] = [];
    const originalPost = apiDeMentira.post;
    const espiaPost = vi.spyOn(apiDeMentira, 'post');
    espiaPost.mockImplementation((...argumentos: Parameters<typeof originalPost>) => {
      escritas.push(`POST ${String(argumentos[0])}`);
      return originalPost(...argumentos);
    });
    const originalPatch = apiDeMentira.patch;
    const espiaPatch = vi.spyOn(apiDeMentira, 'patch');
    espiaPatch.mockImplementation((...argumentos: Parameters<typeof originalPatch>) => {
      escritas.push(`PATCH ${String(argumentos[0])}`);
      return originalPatch(...argumentos);
    });
    const originalPut = apiDeMentira.put;
    const espiaPut = vi.spyOn(apiDeMentira, 'put');
    espiaPut.mockImplementation((...argumentos: Parameters<typeof originalPut>) => {
      escritas.push(`PUT ${String(argumentos[0])}`);
      return originalPut(...argumentos);
    });
    const originalDelete = apiDeMentira.delete;
    const espiaDelete = vi.spyOn(apiDeMentira, 'delete');
    espiaDelete.mockImplementation((...argumentos: Parameters<typeof originalDelete>) => {
      escritas.push(`DELETE ${String(argumentos[0])}`);
      return originalDelete(...argumentos);
    });
    /** Checagens de "só consulta" sobre a tela. Usada no caso e na limpeza; window.print tem de bater com a contagem dada. */
    const conferirSoConsulta = (chamadasDePrintEsperadas: number, comPaginacao: boolean): void => {
      // Y5c: cada checagem sem clique tem o nome na mensagem, no mesmo formato das outras.
      expect(controlesProibidos(), 'checagem controlesProibidos (tela sem clique): controle proibido na tela').toEqual([]);
      expect(botoesFora(), 'checagem botoesFora (tela sem clique): botão fora da lista permitida').toEqual([]);
      expect(papeisDeSelecao(), 'checagem papeisDeSelecao (tela sem clique): papel de seleção ou alternância na tela').toEqual([]);
      expect(linksSemHref(), 'checagem linksSemHref (tela sem clique): link sem href ou fora de a').toEqual([]);
      expect(textosProibidos(), 'checagem textosProibidos (tela sem clique): texto proibido na tela').toEqual([]);
      expect(destinosProibidos(caso.rota), 'checagem destinosProibidos (tela sem clique): destino de link ou envio proibido').toEqual([]);
      expect(expandidosProibidos(), 'checagem expandidosProibidos (tela sem clique): atributo aria-expanded na tela').toEqual([]);
      // Y5b: cada checagem tem o nome na mensagem, como a do quadro embutido (sem clique).
      expect(menusEscondidos(), 'checagem menusEscondidos (tela sem clique): menu de ações escondido na tela').toEqual([]);
      expect(linksParaArquivo(), 'checagem linksParaArquivo (tela sem clique): link para arquivo na tela').toEqual([]);
      expect(
        Array.from(document.querySelectorAll('[download]')).map((elemento) => elemento.outerHTML),
        'checagem atributoDownload (tela sem clique): elemento com download na tela',
      ).toEqual([]);
      // U7: quadro embutido é falha também aqui. Y5: a mensagem diz o nome da checagem (sem o diff do vitest).
      expect(quadrosEmbutidos(), 'checagem quadrosEmbutidos (tela sem clique): iframe, frame, embed ou object na tela').toEqual([]);
      if (comPaginacao) {
        expect(
          screen.queryAllByRole('navigation', { name: NOME_PAGINACAO, hidden: true }),
          'checagem paginacao (tela sem clique): a paginação tem de estar na tela uma vez',
        ).toHaveLength(1);
      }
      expect(espiaPrint, 'checagem espiaWindowPrint (tela sem clique): window.print chamado fora do esperado').toHaveBeenCalledTimes(
        chamadasDePrintEsperadas,
      );
    };
    let limpeza: Limpeza | undefined = undefined;
    // Falhas na ordem em que acontecem: volta ao endereço do ambiente, leitura do endereço, desenho do caso, checagem do
    // caso, limpeza, rechecagem, desmontagem, espera depois da desmontagem, escritas, endereço, print depois de desmontar
    // e restauração dos espiões.
    const falhas: unknown[] = [];
    // AF7: o teste começa do endereço do ambiente; se a volta falhar, a falha sai com o nome do lugar.
    const falhaDaVoltaAoAmbiente = voltarAoEnderecoDoAmbiente();
    if (falhaDaVoltaAoAmbiente !== undefined) {
      falhas.push(new Error(`tela sem clique: ${falhaDaVoltaAoAmbiente}`.slice(0, 200)));
    }
    // AF3: o endereço antes da tela sem clique (definir, desenho, limpeza e desmontagem). Lido aqui, antes de definir.
    let hrefAntesDoCaso: string | undefined;
    try {
      hrefAntesDoCaso = window.location.href;
    } catch (erro) {
      falhas.push(new Error(`checagem endereço (tela sem clique): a leitura falhou: ${mensagemDe(erro)}`));
    }
    try {
      // AF5: o desenho e a conferência são passos separados. Se o desenho falhar, a conferência não roda (como antes).
      let desenhou = false;
      try {
        limpeza = caso.definir();
        renderizarCaso(caso);
        await caso.pronta();
        desenhou = true;
      } catch (erro) {
        falhas.push(new Error(`tela sem clique: o desenho do caso falhou: ${mensagemDe(erro)}`));
      }
      if (desenhou) {
        try {
          conferirSoConsulta(0, caso.comPaginacao);
        } catch (erro) {
          falhas.push(erro);
        }
      }

      // Só conta a chamada feita durante a limpeza: a do caso já foi acusada pela checagem do caso.
      const chamadasAntesDaLimpeza = espiaPrint.mock.calls.length;
      if (limpeza !== undefined) {
        try {
          await limpeza();
        } catch (erro) {
          falhas.push(new Error(`tela sem clique: a limpeza do caso falhou: ${mensagemDe(erro)}`));
        }
        // Rechecagem sempre que houve limpeza. A limpeza libera a resposta antes de esperar, então o estado liberado
        // é conferido mesmo com a espera esgotada. Falha repetida é melhor que escondida. Com a espera esgotada, o estado
        // pode não estar todo desenhado (por exemplo a paginação), e a rechecagem pode somar uma falha que vem do tempo;
        // a falha da limpeza vem antes, na ordem, e é ela que aponta a causa.
        try {
          conferirSoConsulta(chamadasAntesDaLimpeza, caso.comPaginacaoAposLiberar ?? caso.comPaginacao);
        } catch (erro) {
          falhas.push(erro);
        }
      }

      // Desmonta a tela antes de restaurar o espião. Uma falha da desmontagem fica guardada, não apaga as outras.
      try {
        cleanup();
      } catch (erro) {
        falhas.push(new Error(`tela sem clique: a desmontagem falhou: ${mensagemDe(erro)}`));
      }
      // AB4: uma volta do relógio depois da desmontagem, para o que ela deixou agendado acontecer antes das checagens finais.
      try {
        await esperarUmaVolta();
      } catch (erro) {
        falhas.push(new Error(`tela sem clique: a espera depois da desmontagem falhou: ${mensagemDe(erro)}`));
      }
      // AF3: o endereço depois da espera; se mudou desde antes da tela sem clique, é falha e volta pelo replaceState original.
      // A falha entra logo depois da das escritas, na ordem.
      let falhaDoEndereco: Error | undefined;
      try {
        if (hrefAntesDoCaso !== undefined) {
          const hrefDepoisDoCaso = window.location.href;
          if (hrefDepoisDoCaso !== hrefAntesDoCaso) {
            falhaDoEndereco = new Error(
              `checagem endereço (tela sem clique, desenho, limpeza e desmontagem): ${hrefAntesDoCaso} → ${hrefDepoisDoCaso}`.slice(0, 200),
            );
            replaceStateOriginal.call(window.history, window.history.state, '', hrefAntesDoCaso);
          }
        }
      } catch (erro) {
        falhaDoEndereco = new Error(`checagem endereço (tela sem clique): a conferência falhou: ${mensagemDe(erro)}`);
      }
      // AB4: as escritas da API em qualquer estado, na ordem das outras falhas do caso. AF4: num try, com a mensagem.
      try {
        if (escritas.length > 0) {
          falhas.push(new Error(`checagem escritas (tela sem clique, limpeza e desmontagem): ${escritas.join(' | ')}`));
        }
      } catch (erro) {
        falhas.push(new Error(`checagem escritas (tela sem clique, limpeza e desmontagem): a mensagem falhou: ${mensagemDe(erro)}`));
      }
      if (falhaDoEndereco !== undefined) falhas.push(falhaDoEndereco);
      // Roda sempre: um window.print feito na desmontagem não pode ficar escondido.
      try {
        // Z3: a checagem do print depois de desmontar tem nome, como as outras.
        expect(espiaPrint, 'checagem espiaWindowPrint (depois de desmontar): window.print chamado depois da desmontagem').toHaveBeenCalledTimes(
          chamadasAntesDaLimpeza,
        );
      } catch (erro) {
        falhas.push(erro);
      }
    } finally {
      // AC2: cada restauração tem o seu try; uma falha entra em falhas, com o nome do espião, e não impede as outras.
      const restauracoes: Array<[string, () => void]> = [
        ['window.print', () => espiaPrint.mockRestore()],
        ['POST', () => espiaPost.mockRestore()],
        ['PATCH', () => espiaPatch.mockRestore()],
        ['PUT', () => espiaPut.mockRestore()],
        ['DELETE', () => espiaDelete.mockRestore()],
      ];
      for (const [nome, restaurar] of restauracoes) {
        try {
          restaurar();
        } catch (erro) {
          falhas.push(new Error(`restauração falhou (${nome}): ${mensagemDe(erro)}`));
        }
      }
    }

    // Nenhuma falha: passa. Uma: sai sem embrulho. Duas ou mais: o erro combinado mostra todas, na ordem.
    if (falhas.length === 1) throw falhas[0];
    if (falhas.length > 1) throw new AggregateError(falhas, MENSAGEM_FALHAS_DO_CASO);
  });
});

describe('somente consulta: cada botão permitido, clicado (RF3-02)', () => {
  it.each(itensDeCliqueDaTela(VisaoGeralPlataformaPagina).map((item) => [item.nome, item] as const))(
    '%s',
    (_nome, { caso, grupo }) => passarPeloCaso(caso, grupo),
    LIMITE_DO_TESTE_DE_CLIQUES,
  );
});

describe('somente consulta: a passada cobre todas as telas (um arquivo por tela)', () => {
  it('toda tela dos casos tem arquivo, e os cinco arquivos somam todos os itens da passada', () => {
    // X2: os quatro arquivos de lista são lidos como texto (Vite, ?raw). Cada um tem uma só chamada de itensDeCliqueDaTela,
    // com a LISTA_ do próprio nome do arquivo; assim a soma não dá certo por troca de listas.
    const listasDoArquivo: ReadonlyArray<readonly [string, string]> = [
      ['Reservas', 'LISTA_RESERVAS'],
      ['Locacoes', 'LISTA_LOCACOES'],
      ['Vendas', 'LISTA_VENDAS'],
      ['Propostas', 'LISTA_PROPOSTAS'],
    ];
    const textosDasListas = import.meta.glob<string>('./SomenteConsulta{Reservas,Locacoes,Vendas,Propostas}.clique.test.tsx', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const faltasDasListas: string[] = [];
    // Y6: passarPeloCaso e skip/only/todo ficam numa checagem própria, com o nome, para a mensagem do vitest aparecer inteira.
    const faltasDeTeste: string[] = [];
    for (const [nome, constante] of listasDoArquivo) {
      const arquivo = `SomenteConsulta${nome}.clique.test.tsx`;
      const texto = textosDasListas[`./${arquivo}`];
      if (texto === undefined) {
        faltasDasListas.push(`${arquivo}: arquivo não achado na pasta`);
        continue;
      }
      // Y6: a conferência é no texto sem comentários e sem espaços (o formatador pode partir a chamada em linhas). Uma chamada
      // de itensDeCliqueDaTela com a LISTA_ certa, uma só passarPeloCaso( e nenhum skip, only, todo, skipIf ou runIf.
      // Z1: strings ficam como estão (aspas simples, duplas e crase); só comentários de bloco e de linha saem.
      const semComentarios = texto.replace(
        /('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
        (_trecho: string, literal: string | undefined): string => literal ?? '',
      );
      const compacto = semComentarios.replace(/\s+/g, '');
      const esperada = `itensDeCliqueDaTela(${constante}.componente)`;
      const chamadas = compacto.match(/itensDeCliqueDaTela\([^)]*\)/g) ?? [];
      if (chamadas.length !== 1 || chamadas[0] !== esperada) {
        faltasDasListas.push(
          `${arquivo}: esperava uma só chamada ${esperada}; achou ${chamadas.length === 0 ? 'nenhuma' : chamadas.join(', ')}`,
        );
      }
      const passadas = compacto.match(/passarPeloCaso\(/g) ?? [];
      if (passadas.length !== 1) {
        faltasDeTeste.push(`${arquivo}: esperava uma só chamada passarPeloCaso(; achou ${passadas.length}`);
      }
      const proibidos = compacto.match(/\.(skip|only|todo|skipIf|runIf|fails|concurrent)\b/g) ?? [];
      if (proibidos.length > 0) {
        faltasDeTeste.push(`${arquivo}: não pode ter ${Array.from(new Set(proibidos)).join(', ')} no arquivo de lista`);
      }
    }
    // As duas listas de falta saem numa só mensagem, lançada com o texto inteiro (o expect do vitest corta o valor), para o
    // arquivo e o termo aparecerem.
    const todasAsFaltas = [...faltasDasListas, ...faltasDeTeste];
    if (todasAsFaltas.length > 0) {
      throw new Error(
        `arquivo de lista sem a chamada da própria tela, com passarPeloCaso fora de uma só chamada, ou com skip, only, todo, skipIf, runIf, fails ou concurrent: ${todasAsFaltas.join(' | ')}`,
      );
    }
    // Os cinco arquivos: este (a visão, SomenteConsulta.clique.test.tsx) e os de lista (SomenteConsultaReservas, Locacoes,
    // Vendas e Propostas.clique.test.tsx). Uma tela nova em CASOS sem arquivo aparece aqui.
    const telasComArquivo: CasoTela['componente'][] = [
      VisaoGeralPlataformaPagina,
      LISTA_RESERVAS.componente,
      LISTA_LOCACOES.componente,
      LISTA_VENDAS.componente,
      LISTA_PROPOSTAS.componente,
    ];
    // a) toda tela dos casos da passada é uma das cinco; a mensagem diz quais ficaram de fora.
    const telasSemArquivo = Array.from(new Set(CASOS_SEM_PENDENCIA.map((caso) => caso.componente)))
      .filter((componente) => !telasComArquivo.includes(componente))
      .map((componente) => componente.displayName ?? componente.name);
    expect(telasSemArquivo, `telas dos casos de clique sem arquivo: ${telasSemArquivo.join(', ')}`).toEqual([]);
    // b) a soma dos itens dos cinco arquivos é o total da passada.
    const somaDosArquivos = telasComArquivo.reduce(
      (total, componente) => total + itensDeCliqueDaTela(componente).length,
      0,
    );
    expect(
      somaDosArquivos,
      `itens nos cinco arquivos: ${somaDosArquivos}; itens da passada (CASOS_DE_CLIQUE): ${CASOS_DE_CLIQUE.length}`,
    ).toBe(CASOS_DE_CLIQUE.length);
  });
});

describe('somente consulta: detector de imagem criada pelo React (W1)', () => {
  it('a imagem renderizada pelo React tem a chave da fibra; new Image() e createElement não têm', () => {
    render(<img src="/qa.png" alt="imagem da tela" />);
    const daTela = screen.getByRole('img', { name: 'imagem da tela' });
    expect(criadaPeloReact(daTela), 'a imagem renderizada pelo React deveria ter a chave __reactFiber$').toBe(true);
    expect(criadaPeloReact(new Image()), 'new Image() não é criada pelo React').toBe(false);
    expect(criadaPeloReact(document.createElement('img')), 'createElement não é criado pelo React').toBe(false);
    cleanup();
  });

  it('no momento do pedido de src, a imagem do React já tem a chave (X1: o teste acima só via o fim)', () => {
    const pedidosDeSrc: boolean[] = [];
    const ajustarSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')?.set;
    const ajustarAtributo = Element.prototype.setAttribute;
    const espiaSrc = vi.spyOn(HTMLImageElement.prototype, 'src', 'set');
    const espiaAtributo = vi.spyOn(HTMLImageElement.prototype, 'setAttribute');
    espiaSrc.mockImplementation(function (this: HTMLImageElement, valor: string) {
      pedidosDeSrc.push(criadaPeloReact(this));
      ajustarSrc?.call(this, valor);
    });
    espiaAtributo.mockImplementation(function (this: HTMLImageElement, nome: string, valor: string) {
      if (nome.toLowerCase() === 'src') pedidosDeSrc.push(criadaPeloReact(this));
      ajustarAtributo.call(this, nome, valor);
    });
    try {
      render(<img src="/qa.png" alt="imagem do momento do pedido" />);
      expect(pedidosDeSrc.length, 'nenhum pedido de src ao renderizar a imagem').toBeGreaterThan(0);
      expect(pedidosDeSrc.every((daTela) => daTela), 'pedido de src antes de o React pôr a chave no nó').toBe(true);
    } finally {
      espiaSrc.mockRestore();
      espiaAtributo.mockRestore();
      cleanup();
    }
  });
});

describe('somente consulta: pares dos casos com resposta pendente (RF3-02)', () => {
  it.each(CASOS_PENDENTES.map((caso) => [caso.nome, caso] as const))('%s', async (_nome, caso) => {
    // AF5: as falhas saem juntas, na ordem. O endereço é lido antes do primeiro desenho e conferido depois do último cleanup.
    const falhas: unknown[] = [];
    // AF7: o teste começa do endereço do ambiente; se a volta falhar, a falha sai com o nome do lugar.
    const falhaDaVoltaAoAmbiente = voltarAoEnderecoDoAmbiente();
    if (falhaDaVoltaAoAmbiente !== undefined) {
      falhas.push(new Error(`pares: ${falhaDaVoltaAoAmbiente}`.slice(0, 200)));
    }
    let hrefAntes: string | undefined;
    try {
      hrefAntes = window.location.href;
    } catch (erro) {
      falhas.push(new Error(`pares: a leitura do endereço falhou: ${mensagemDe(erro)}`));
    }
    let pendentes: ReturnType<typeof botoesDaTela> | undefined;
    try {
      caso.definir();
      renderizarCaso(caso);
      await caso.pronta();
      pendentes = botoesDaTela().filter((botao) => !botao.desabilitado);
    } catch (erro) {
      falhas.push(new Error(`pares: o desenho do caso falhou (${caso.nome}): ${mensagemDe(erro)}`));
    }
    try {
      cleanup();
    } catch (erro) {
      falhas.push(new Error(`pares: a desmontagem falhou (${caso.nome}): ${mensagemDe(erro)}`));
    }

    // Cada par (tela, botão) do caso pendente tem de aparecer habilitado num caso sem pendência da mesma tela.
    const clicadosNoMesmoComponente = new Set<string>();
    for (const outro of CASOS_SEM_PENDENCIA.filter((c) => c.componente === caso.componente)) {
      try {
        outro.definir();
        renderizarCaso(outro);
        await outro.pronta();
        for (const botao of botoesDaTela()) {
          if (!botao.desabilitado) clicadosNoMesmoComponente.add(botao.rotulo);
        }
      } catch (erro) {
        falhas.push(new Error(`pares: o desenho do caso falhou (${outro.nome}): ${mensagemDe(erro)}`));
      }
      try {
        cleanup();
      } catch (erro) {
        falhas.push(new Error(`pares: a desmontagem falhou (${outro.nome}): ${mensagemDe(erro)}`));
      }
    }
    try {
      await esperarUmaVolta();
    } catch (erro) {
      falhas.push(new Error(`pares: a espera depois da desmontagem falhou: ${mensagemDe(erro)}`));
    }
    try {
      if (hrefAntes !== undefined) {
        const hrefDepois = window.location.href;
        if (hrefDepois !== hrefAntes) {
          falhas.push(new Error(`pares: endereço do navegador mudou: ${hrefAntes} → ${hrefDepois}`.slice(0, 200)));
          replaceStateOriginal.call(window.history, window.history.state, '', hrefAntes);
        }
      }
    } catch (erro) {
      falhas.push(new Error(`pares: a conferência do endereço falhou: ${mensagemDe(erro)}`));
    }
    if (pendentes !== undefined) {
      try {
        const semPar = pendentes.map((botao) => botao.rotulo).filter((rotulo) => !clicadosNoMesmoComponente.has(rotulo));
        expect(semPar, 'pares: botão do caso pendente sem par habilitado num caso sem pendência da mesma tela').toEqual([]);
      } catch (erro) {
        falhas.push(erro);
      }
    }
    if (falhas.length === 1) throw falhas[0];
    if (falhas.length > 1) throw new AggregateError(falhas, MENSAGEM_FALHAS_DO_CASO);
  }, LIMITE_DO_TESTE_DE_CLIQUES);
});

describe('somente consulta: endereço do ambiente (RF3-02)', () => {
  it('o endereço chega aos testes na raiz, sem # e sem ?', () => {
    const falhaDoAmbiente = conferirEnderecoDoAmbiente();
    if (falhaDoAmbiente !== undefined) throw new Error(falhaDoAmbiente);
  });
});
