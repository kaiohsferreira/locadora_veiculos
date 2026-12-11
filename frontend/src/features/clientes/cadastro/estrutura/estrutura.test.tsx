import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { BlocoFormulario } from './BlocoFormulario';
import { ItemLinha, LinhaCampos } from './LinhaCampos';
import { MoldituraFormulario } from './MoldituraFormulario';
import { PainelEscuroCadastro } from './PainelEscuroCadastro';
import { RodapeFormulario } from './RodapeFormulario';
import { DESCRICOES_ETAPAS_CADASTRO } from './descricoesEtapasCadastro';
import { ETAPAS_CLIENTE_DADOS, ETAPAS_CLIENTE_DOCUMENTOS, ITENS_APOIO_CLIENTE } from './trilhoClienteCadastro';
import { TrilhoCadastro } from './TrilhoCadastro';
import { ZonaEnvioArquivo } from './ZonaEnvioArquivo';

describe('TrilhoCadastro (.rail)', () => {
  it('tem um único h1 com o título, a lista de etapas rotulada e a etapa atual marcada', () => {
    const html = renderToStaticMarkup(
      <TrilhoCadastro
        titulo="Crie sua conta AutoVia"
        descricao="Cadastre-se para reservar veículos."
        etapas={ETAPAS_CLIENTE_DADOS}
        atual={0}
        rotuloLista="Etapas do cadastro"
      />,
    );

    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain('Crie sua conta AutoVia');
    expect(html).toContain('aria-label="Etapas do cadastro"');
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('Cadastre-se para reservar veículos.');
  });

  it('mostra o apoio de cada etapa em texto, e o bloco de apoio (dl) só quando há itens', () => {
    const comApoio = renderToStaticMarkup(
      <TrilhoCadastro
        titulo="T"
        etapas={ETAPAS_CLIENTE_DOCUMENTOS}
        atual={1}
        rotuloLista="Etapas"
        apoio={ITENS_APOIO_CLIENTE}
      />,
    );
    const semApoio = renderToStaticMarkup(
      <TrilhoCadastro titulo="T" etapas={ETAPAS_CLIENTE_DOCUMENTOS} atual={1} rotuloLista="Etapas" />,
    );

    expect(comApoio).toContain('Concluída');
    expect(comApoio).toContain('Em preenchimento');
    expect(comApoio).toContain('<dl');
    expect(comApoio).toContain(ITENS_APOIO_CLIENTE[0].titulo);
    expect(semApoio).not.toContain('<dl');
  });

  it('usa o texto de situação para leitores de tela (concluída, etapa atual, pendente)', () => {
    const html = renderToStaticMarkup(
      <TrilhoCadastro titulo="T" etapas={ETAPAS_CLIENTE_DOCUMENTOS} atual={1} rotuloLista="Etapas" />,
    );

    expect(html).toContain(DESCRICOES_ETAPAS_CADASTRO.concluida);
    expect(html).toContain(DESCRICOES_ETAPAS_CADASTRO.atual);
    expect(html).toContain(DESCRICOES_ETAPAS_CADASTRO.pendente);
  });
});

describe('TrilhoCadastro escuro (.dkr, tela de locadora)', () => {
  it('com escuro, o trilho tem fundo preto, h1 branco, descrição clara e a etapa atual sobre preto', () => {
    const html = renderToStaticMarkup(
      <TrilhoCadastro
        titulo="Cadastre a sua locadora"
        descricao="Informe os dados da empresa."
        etapas={ETAPAS_CLIENTE_DADOS}
        atual={0}
        rotuloLista="Etapas do cadastro"
        escuro
      />,
    );

    expect(html.startsWith('<div class="rounded-painel bg-preto')).toBe(true);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain('text-branco');
    expect(html).toContain('text-sobre-preto-secundario');
    expect(html).toContain('aria-current="step"');
    // O círculo da etapa atual é branco com texto preto (o desenho); o título e a descrição não usam preto.
    expect(html).not.toMatch(/<h1[^>]*text-preto/);
    expect(html).not.toMatch(/<p[^>]*text-preto/);
  });

  it('com escuro, o bloco de apoio usa a borda de preto e os textos claros', () => {
    const html = renderToStaticMarkup(
      <TrilhoCadastro
        titulo="T"
        etapas={ETAPAS_CLIENTE_DADOS}
        atual={0}
        rotuloLista="Etapas"
        apoio={ITENS_APOIO_CLIENTE}
        escuro
      />,
    );

    expect(html).toContain('<dl class="flex flex-col border-t border-preto-borda">');
    expect(html).toContain('<dt class="font-semibold text-branco">');
    expect(html).toContain(ITENS_APOIO_CLIENTE[0].titulo);
  });

  it('sem escuro (padrão), o trilho continua claro, sem fundo preto', () => {
    const html = renderToStaticMarkup(<TrilhoCadastro titulo="T" etapas={ETAPAS_CLIENTE_DADOS} atual={0} rotuloLista="Etapas" />);

    expect(html.startsWith('<div class="flex min-w-0 max-w-[440px]')).toBe(true);
    expect(html).not.toContain('rounded-painel');
    expect(html).toContain('text-preto');
  });
});

describe('MoldituraFormulario (.cd.fm)', () => {
  it('é um formulário rotulado, com o título em h2 e o contexto ao lado, e sem validação nativa', () => {
    const html = renderToStaticMarkup(
      <MoldituraFormulario titulo="Dados pessoais" contexto="Etapa 1 de 3, pessoa física" rotuloFormulario="Dados pessoais" noValidate>
        <p>campo</p>
      </MoldituraFormulario>,
    );

    expect(html.startsWith('<form')).toBe(true);
    expect(html).toContain('aria-label="Dados pessoais"');
    expect(html).toContain('<h2');
    expect(html).toContain('Etapa 1 de 3, pessoa física');
    expect(html).toContain('novalidate');
    expect(html).toContain('bg-branco');
    expect(html).toContain('max-w-[760px]');
  });
});

describe('BlocoFormulario (.blk)', () => {
  it('liga o título e a descrição do bloco por id, para leitores de tela', () => {
    const html = renderToStaticMarkup(
      <BlocoFormulario id="endereco" titulo="Endereço (opcional)" descricao="Você pode informar agora ou depois.">
        <p>campo</p>
      </BlocoFormulario>,
    );

    expect(html).toContain('aria-labelledby="endereco-titulo"');
    expect(html).toContain('id="endereco-titulo"');
    expect(html).toContain('id="endereco-texto"');
    expect(html).toContain('border-t border-linha');
  });
});

describe('ZonaEnvioArquivo (.up2)', () => {
  it('é tracejada quando vazia, sólida e verde quando enviada e sólida vermelha com erro', () => {
    const vazia = renderToStaticMarkup(<ZonaEnvioArquivo>x</ZonaEnvioArquivo>);
    const enviada = renderToStaticMarkup(<ZonaEnvioArquivo situacao="enviada">x</ZonaEnvioArquivo>);
    const erro = renderToStaticMarkup(<ZonaEnvioArquivo situacao="erro">x</ZonaEnvioArquivo>);

    expect(vazia).toContain('border-dashed');
    expect(vazia).not.toContain('bg-sucesso-suave');
    expect(enviada).toContain('border-solid');
    expect(enviada).toContain('bg-sucesso-suave');
    expect(enviada).toContain('border-situacao-disponivel-bolinha');
    expect(erro).toContain('border-erro');
    expect(erro).toContain('bg-erro-fundo');
  });

  it('usa o raio de 10 px (rounded-zona) do protótipo', () => {
    expect(renderToStaticMarkup(<ZonaEnvioArquivo>x</ZonaEnvioArquivo>)).toContain('rounded-zona');
  });
});

describe('LinhaCampos e ItemLinha (.fr e .fg)', () => {
  it('dá a largura de cada item pelo tamanho: padrão divide, médio e estreito têm base fixa', () => {
    const html = renderToStaticMarkup(
      <LinhaCampos>
        <ItemLinha>a</ItemLinha>
        <ItemLinha tamanho="medio">b</ItemLinha>
        <ItemLinha tamanho="estreito">c</ItemLinha>
      </LinhaCampos>,
    );

    expect(html).toContain('flex-[1_1_200px]');
    expect(html).toContain('flex-[0_1_180px]');
    expect(html).toContain('flex-[0_1_120px]');
    expect(html).toContain('flex flex-wrap');
  });
});

describe('RodapeFormulario (.ft) e PainelEscuroCadastro (.dkr)', () => {
  it('o rodapé tem a linha de separação em cima e o painel escuro usa o preto de fundo com texto branco', () => {
    const rodape = renderToStaticMarkup(<RodapeFormulario>x</RodapeFormulario>);
    const painel = renderToStaticMarkup(<PainelEscuroCadastro>x</PainelEscuroCadastro>);

    expect(rodape).toContain('border-t border-linha');
    expect(painel).toContain('bg-preto');
    expect(painel).toContain('text-branco');
    expect(painel).toContain('rounded-painel');
  });
});

describe('etapas do cliente', () => {
  it('a tela de documentos mostra a etapa 1 concluída e a 2 em preenchimento', () => {
    expect(ETAPAS_CLIENTE_DOCUMENTOS[0].apoio).toBe('Concluída');
    expect(ETAPAS_CLIENTE_DOCUMENTOS[1].apoio).toBe('Em preenchimento');
  });

  it('a tela de dados pessoais mostra a etapa 1 em preenchimento e as três etapas com nome', () => {
    expect(ETAPAS_CLIENTE_DADOS).toHaveLength(3);
    expect(ETAPAS_CLIENTE_DADOS[0].apoio).toBe('Em preenchimento');
  });
});
