import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CampoBuscaPessoa } from './CampoBuscaPessoa';
import { MENSAGEM_FUNCIONARIOS_BOTAO_BUSCAR } from '@/lib/mensagens';

const DICA = 'Digite pelo menos 3 letras do nome, o CPF completo ou o e-mail completo.';

function montar(dicaRecusa: string | undefined, comFiltros: boolean, dicaAjuda: string | undefined = DICA): string {
  return renderToStaticMarkup(
    <CampoBuscaPessoa
      rotuloBusca="Buscar funcionário"
      dicaAjuda={dicaAjuda}
      dicaRecusa={dicaRecusa}
      valor=""
      aoMudar={() => undefined}
      aoEnviar={() => undefined}
      filtros={comFiltros ? <span>filtro de situação</span> : undefined}
    />,
  );
}

/** Classes do botão cujo texto é o informado (cada botão começa em "<button"). */
function classesDoBotao(html: string, texto: string): string[] {
  const parte = html.split('<button').find((pedaco) => pedaco.includes(`>${texto}</button>`));
  const classe = parte?.match(/class="([^"]*)"/);
  return classe ? classe[1].split(' ') : [];
}

// Trava de classe (R14), não prova de layout: a prova no navegador é do orquestrador.
describe('CampoBuscaPessoa: topo alinhado, sem caixa (protótipo .flt)', () => {
  it('o formulário alinha pelo topo e não tem caixa, sombra nem canto de cartão', () => {
    const html = montar(undefined, false);

    expect(html).toContain('class="flex flex-wrap items-start gap-4"');
    expect(html).not.toContain('items-end');
    expect(html).not.toContain('shadow-cartao');
    expect(html).not.toContain('rounded-cartao');
  });

  it('a dica de ajuda fica sempre visível abaixo do campo', () => {
    expect(montar(undefined, false)).toContain(DICA);
  });

  it('com o termo recusado, o erro aparece no lugar da dica e como alerta', () => {
    const html = montar('Termo recusado.', true);

    expect(html).toContain('role="alert"');
    expect(html).toContain('Termo recusado.');
  });

  it('o campo ocupa a largura do formulário abaixo de sm e 28rem a partir de sm', () => {
    expect(montar(undefined, false)).toContain('class="w-full min-w-0 sm:w-[28rem]"');
  });

  it('o Buscar é primário, ocupa a largura abaixo de sm e alinha ao campo com sm:mt-6', () => {
    const classes = classesDoBotao(montar(undefined, false), MENSAGEM_FUNCIONARIOS_BOTAO_BUSCAR);

    expect(classes).toEqual(expect.arrayContaining(['w-full', 'sm:w-auto', 'sm:mt-6']));
  });

  it('os filtros entram na mesma linha do formulário', () => {
    expect(montar(undefined, true)).toContain('filtro de situação');
  });
});
