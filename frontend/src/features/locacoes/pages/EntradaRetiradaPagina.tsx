import { useId } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Botao, BotaoLink, Campo, Cartao, EstadoErro, EstadoVazio, Etiqueta, Tabela, type ColunaTabela } from '@/components/ui';
import { CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM } from '@/components/ui/estilosCampo';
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

/** Campo "Código da reserva": valida o formato e leva à tela 16 daquela reserva. Não consulta a reserva. */
function CampoCodigoReserva() {
  const navegar = useNavigate();
  const { register, handleSubmit, formState: { errors } } = useForm<CamposCodigo>({
    resolver: zodResolver(esquemaCodigo),
    defaultValues: { codigo: '' },
  });

  function abrir(campos: CamposCodigo) {
    const idReserva = lerCodigoReserva(campos.codigo);
    if (idReserva === null) return;
    navegar(generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(idReserva) }));
  }

  return (
    <form noValidate onSubmit={handleSubmit(abrir)} className="flex flex-col gap-4 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        <Campo
          rotulo={M.entradaCampoRotulo}
          obrigatorio
          required
          dica={M.entradaCampoDica}
          erro={errors.codigo?.message}
          {...register('codigo')}
        />
      </div>
      {/* A dica do campo fica só embaixo dele, então o botão se alinha ao campo só a partir de sm. */}
      <Botao type="submit" icone="arrow_forward" className={CLASSE_ALINHAR_BOTAO_AO_CAMPO_SM}>{M.entradaCampoBotao}</Botao>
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
      <BotaoLink to={destino} variante="contorno" tamanho="pequeno" icone="visibility" aria-describedby={idDescricao}>
        {SINISTROS_VER_DETALHE}
      </BotaoLink>
    );
  }
  const referencia = textoColunaReserva(item);
  if (acao.tipo === 'retirada') {
    return (
      <BotaoLink
        to={generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(acao.id) })}
        tamanho="pequeno"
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
      tamanho="pequeno"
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
    { chave: 'placa', titulo: M.entradaColunaPlaca, renderizar: (item) => formatarPlaca(item.placa) },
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
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-navy">{M.entradaTitulo}</h1>
        <p className="text-texto-suave">{filtro.ativo ? M.entradaSubtituloEquipe : M.entradaSubtitulo}</p>
      </header>
      <Cartao>
        {filtro.ativo
          ? <FiltroLocadoraConsulta consulta={filtro} variante="padrao" ocultarRotulo={false} />
          : <CampoCodigoReserva />}
      </Cartao>
      <ListaRetiradasDeHoje consulta={consulta} somenteConsulta={filtro.ativo} opcoesLocadora={opcoesLocadora} />
      {/* A chave muda com a locadora: a lista de devoluções volta à página 1 quando a equipe troca o filtro. */}
      <ListaDevolucoesPendentes
        key={filtro.ativo ? `equipe-${filtro.idLocadora ?? 'todas'}` : 'locadora'}
        idLocadora={filtro.ativo ? filtro.idLocadora : undefined}
        opcoesLocadora={opcoesLocadora}
      />
    </div>
  );
}
