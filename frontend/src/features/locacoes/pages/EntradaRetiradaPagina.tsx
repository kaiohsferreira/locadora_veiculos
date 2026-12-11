import { useId } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Botao, BotaoLink, Cartao, EstadoErro, EstadoVazio, Etiqueta, Icone, Placa, Tabela, type ColunaTabela } from '@/components/ui';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { AvisoListaCortada } from '@/features/consulta-plataforma/componentes/AvisoListaCortada';
import { colunaLocadora } from '@/features/consulta-plataforma/componentes/colunaLocadora';
import { FiltroLocadoraConsulta } from '@/features/consulta-plataforma/componentes/FiltroLocadoraConsulta';
import { useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { formatarPlaca } from '@/lib/formatters';
import { MENSAGENS_RETIRADA as M, mensagemAcaoLinhaRetirada } from '@/lib/mensagensRetirada';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { ItemPainelOperacional } from '@/types/painelOperacional';
import { ListaDevolucoesPendentes } from '@/features/devolucao/componentes/ListaDevolucoesPendentes';
import { useRetiradasDeHoje } from '../hooks/useRetiradasDeHoje';
import { lerCodigoReserva } from '../retirada/codigoReserva';
import { acaoDaLinha, ehStatusConhecido, textoColunaReserva } from '../retirada/regrasEntradaRetirada';

type Consulta = ReturnType<typeof useRetiradasDeHoje>;

interface CamposCodigo { codigo: string }

/** Só o formato é checado aqui. Se a reserva existe e é desta locadora, quem diz é a tela 16 (consulta da retirada). */
const esquemaCodigo = z.object({
  codigo: z.string().refine((valor) => lerCodigoReserva(valor) !== null, M.entradaCampoErro),
});

/**
 * Bloco preto "Abrir retirada" (protótipo BoRetirada, entrada): o rótulo e um campo branco grande com o botão ao lado, em
 * sm e acima; abaixo de sm, o botão desce para a linha de baixo. Valida o formato e leva à tela 16 daquela reserva. Não
 * consulta a reserva. A dica e o erro ficam embaixo do campo e são lidos por ele (aria-describedby).
 */
function CampoCodigoReserva() {
  const navegar = useNavigate();
  const idCampo = useId();
  const idDica = `${idCampo}-dica`;
  const idErro = `${idCampo}-erro`;
  const { register, handleSubmit, formState: { errors } } = useForm<CamposCodigo>({
    resolver: zodResolver(esquemaCodigo),
    defaultValues: { codigo: '' },
  });
  const erro = errors.codigo?.message;

  function abrir(campos: CamposCodigo) {
    const idReserva = lerCodigoReserva(campos.codigo);
    if (idReserva === null) return;
    navegar(generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(idReserva) }));
  }

  return (
    <form noValidate onSubmit={handleSubmit(abrir)} className="flex max-w-[760px] flex-col gap-4 rounded-painel bg-preto p-7">
      <label htmlFor={idCampo} className="text-corpo font-semibold text-sobre-preto">{M.entradaCampoRotulo}</label>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <input
          id={idCampo}
          type="text"
          inputMode="text"
          required
          aria-required="true"
          aria-invalid={erro ? 'true' : 'false'}
          aria-describedby={erro ? `${idDica} ${idErro}` : idDica}
          autoComplete="off"
          placeholder={M.entradaCampoPlaceholder}
          className="h-14 min-w-0 flex-none sm:flex-1 rounded-controle bg-branco px-4 text-frase-visao font-semibold text-preto outline-none focus-visible:outline-acento-foco-sobre-preto"
          {...register('codigo')}
        />
        <Botao type="submit" variante="sobrePretoCheio" icone="arrow_forward" className="h-14 shrink-0">{M.entradaCampoBotao}</Botao>
      </div>
      <p id={idDica} className="text-corpo-denso text-sobre-preto-secundario">{M.entradaCampoDica}</p>
      {erro && (
        <p id={idErro} role="alert" className="flex items-start gap-2 rounded-bloco bg-erro-fundo p-3 text-corpo-denso text-erro-texto">
          <Icone nome="error" tamanho={18} />
          <span>{erro}</span>
        </p>
      )}
    </form>
  );
}

/** Chave de React de uma linha. Na lista de retiradas, origem mais id (a locação antes da reserva). */
function chaveDaLinha(item: ItemPainelOperacional): string {
  return `${item.origem}-${item.idReserva ?? item.idLocacao}`;
}

/** Id da célula Reserva da linha, para o "Ver detalhe" da equipe apontar para ela (aria-describedby). */
function idCelulaReserva(prefixo: string, item: ItemPainelOperacional): string {
  return `${prefixo}-reserva-${chaveDaLinha(item)}`;
}

interface AcaoLinhaProps {
  item: ItemPainelOperacional;
  /** Visão da equipe da plataforma (só consulta): o "Ver detalhe" substitui o botão de ação. */
  somenteConsulta: boolean;
  /** Id da célula Reserva, usado só na visão da equipe. */
  idDescricao: string;
}

/**
 * Ação da linha: origem RESERVA leva à tela 16; origem LOCACAO já aberta leva à vistoria. Sem o id, sem ação. O nome para o
 * leitor de tela leva a referência da linha (ex.: "Iniciar retirada AV-00042"), porque todas as linhas têm o mesmo texto.
 * Na visão da equipe, o único link é "Ver detalhe", para o mesmo destino, e aponta para a célula Reserva.
 */
function AcaoLinha({ item, somenteConsulta, idDescricao }: AcaoLinhaProps) {
  const acao = acaoDaLinha(item);
  if (acao === null) return null;
  if (somenteConsulta) {
    const destino = acao.tipo === 'retirada'
      ? generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(acao.id) })
      : generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(acao.id) });
    return (
      <BotaoLink to={destino} variante="contorno" tamanho="medio" icone="visibility" aria-describedby={idDescricao}>
        {SINISTROS_VER_DETALHE}
      </BotaoLink>
    );
  }
  const referencia = textoColunaReserva(item);
  if (acao.tipo === 'retirada') {
    return (
      <BotaoLink
        to={generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(acao.id) })}
        variante="secundario"
        tamanho="medio"
        aria-label={mensagemAcaoLinhaRetirada(M.entradaAcaoReserva, referencia)}
      >
        {M.entradaAcaoReserva}
      </BotaoLink>
    );
  }
  return (
    <BotaoLink
      to={generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(acao.id) })}
      variante="contorno"
      tamanho="medio"
      aria-label={mensagemAcaoLinhaRetirada(M.continuarVistoria, referencia)}
    >
      {M.continuarVistoria}
    </BotaoLink>
  );
}

interface ListaRetiradasDeHojeProps {
  consulta: Consulta;
  /** Visão da equipe da plataforma: coluna Locadora e "Ver detalhe" no lugar das ações. */
  somenteConsulta: boolean;
  /** Opções do filtro, para o nome e a cidade da locadora na coluna (só na visão da equipe). */
  opcoesLocadora: readonly OpcaoLocadoraConsulta[] | undefined;
}

/** Lista das retiradas previstas para hoje, com o estado de carregando, vazio e erro da consulta. */
function ListaRetiradasDeHoje({ consulta, somenteConsulta, opcoesLocadora }: ListaRetiradasDeHojeProps) {
  const prefixo = useId();
  if (consulta.isError) {
    return (
      <EstadoErro
        mensagem={obterMensagemErro(consulta.error)}
        aoTentarNovamente={() => { void consulta.refetch(); }}
        tentando={consulta.isFetching}
      />
    );
  }
  const dados = consulta.data;
  const colunas: readonly ColunaTabela<ItemPainelOperacional>[] = [
    {
      chave: 'reserva',
      titulo: M.entradaColunaReserva,
      renderizar: (item) => (somenteConsulta
        ? <span id={idCelulaReserva(prefixo, item)}>{textoColunaReserva(item)}</span>
        : textoColunaReserva(item)),
    },
    ...(somenteConsulta ? [colunaLocadora<ItemPainelOperacional>((item) => item, opcoesLocadora)] : []),
    { chave: 'cliente', titulo: M.entradaColunaCliente, renderizar: (item) => item.nomeCliente },
    { chave: 'veiculo', titulo: M.entradaColunaVeiculo, renderizar: (item) => `${item.marca} ${item.modelo}` },
    { chave: 'placa', titulo: M.entradaColunaPlaca, renderizar: (item) => <Placa placa={formatarPlaca(item.placa)} /> },
    {
      chave: 'situacao',
      titulo: M.entradaColunaSituacao,
      renderizar: (item) => (ehStatusConhecido(item.status) ? <Etiqueta status={item.status} /> : <Etiqueta rotulo={item.status} tom="neutro" />),
    },
    {
      chave: 'acao',
      titulo: M.entradaColunaAcao,
      renderizar: (item) => <AcaoLinha item={item} somenteConsulta={somenteConsulta} idDescricao={idCelulaReserva(prefixo, item)} />,
    },
  ];
  return (
    <>
      <AvisoListaCortada cortada={dados?.listasCortadas === true} />
      <Cartao titulo={dados ? M.entradaListaTitulo(dados.dataStr) : undefined} semEspacamento>
        <Tabela
          colunas={colunas}
          dados={dados?.retiradas ?? []}
          obterChave={chaveDaLinha}
          legenda={M.entradaTitulo}
          carregando={consulta.isPending}
          vazio={<EstadoVazio titulo={M.entradaListaVazia} />}
        />
      </Cartao>
    </>
  );
}

/**
 * Página de entrada da retirada (locacao.contract.json, pagina_de_entrada_da_retirada; sem desenho). Entra pelo item
 * Locações do menu. Acesso: qualquer funcionário, como a tela 16 e a rota da API. Na equipe da plataforma (só consulta), o
 * filtro "Locadora" ocupa o lugar do campo de código, e as listas trazem a coluna Locadora e o "Ver detalhe".
 */
export default function EntradaRetiradaPagina() {
  useTituloDocumento(M.entradaTitulo);
  // Filtro "Locadora" (só a equipe da plataforma). Fora dela, a lista de hoje é a de sempre: sem id e com a mesma chave.
  const filtro = useConsultaPlataforma();
  const consulta = useRetiradasDeHoje(filtro.ativo ? filtro.idLocadora : undefined);
  const opcoesLocadora = filtro.opcoes.data?.itens;
  return (
    <ConteudoBackOffice>
      <CabecalhoPaginaBackOffice
        titulo={M.entradaTitulo}
        descricao={filtro.ativo ? M.entradaSubtituloEquipe : M.entradaSubtitulo}
      />
      {filtro.ativo
        ? (
          <Cartao>
            <FiltroLocadoraConsulta consulta={filtro} variante="padrao" ocultarRotulo={false} />
          </Cartao>
        )
        : <CampoCodigoReserva />}
      <ListaRetiradasDeHoje consulta={consulta} somenteConsulta={filtro.ativo} opcoesLocadora={opcoesLocadora} />
      {/* A chave muda com a locadora: a lista de devoluções volta à página 1 quando a equipe troca o filtro. */}
      <ListaDevolucoesPendentes
        key={filtro.ativo ? `equipe-${filtro.idLocadora ?? 'todas'}` : 'locadora'}
        idLocadora={filtro.ativo ? filtro.idLocadora : undefined}
        opcoesLocadora={opcoesLocadora}
      />
    </ConteudoBackOffice>
  );
}
