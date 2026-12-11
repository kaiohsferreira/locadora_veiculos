import { useState, type ReactNode } from 'react';
import { generatePath, useParams, useSearchParams } from 'react-router-dom';
import { BotaoLink, Esqueleto, EstadoErro, FaixaDestaque } from '@/components/ui';
import { useAoFalharFotoCapa } from '@/features/area-cliente/hooks/useAoFalharFotoCapa';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_BUSCA } from '@/lib/mensagensBusca';
import { MENSAGENS_DETALHE_VEICULO as texto } from '@/lib/mensagensDetalheVeiculo';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import type { PeriodoLocacaoVeiculo, VeiculoLocacao } from '@/types/veiculos';
import { avaliarPeriodo, hojeLocal, lerBuscaDaUrl, montarParametrosBusca } from '../busca/parametrosBusca';
import { TrilhaVeiculo } from '../detalhe/CabecalhoVeiculo';
import { BlocoLocadora } from '../detalhe/BlocoLocadora';
import { FichaVeiculo } from '../detalhe/FichaVeiculo';
import { GaleriaVeiculo } from '../detalhe/GaleriaVeiculo';
import { ResumoLocacaoVeiculo } from '../detalhe/ResumoLocacaoVeiculo';
import { situacaoParaResumo } from '../detalhe/situacaoResumo';
import { useDetalheVeiculo } from '../hooks/useDetalheVeiculo';

const MAIOR_ID_VEICULO = 2_147_483_647;

/** Página do veículo (Veiculo.html): faixa preta com a trilha, galeria escura, e a ficha e o resumo sobre fundo branco. */
export default function DetalheVeiculoPagina() {
  const { veiculoId = '' } = useParams<'veiculoId'>();
  const [parametros] = useSearchParams();
  const id = Number(veiculoId);
  if (!/^\d+$/.test(veiculoId) || id < 1 || id > MAIOR_ID_VEICULO) {
    return <IdInvalido parametros={parametros} />;
  }

  return <DetalheVeiculo key={id} idVeiculo={id} />;
}

interface EstruturaDetalheProps {
  parametros: URLSearchParams;
  titulo: string;
  children: ReactNode;
}

/** Id que não é um veículo válido: define o título da página uma única vez e mostra o aviso de indisponível. */
function IdInvalido({ parametros }: { parametros: URLSearchParams }) {
  useTituloDocumento(texto.titulo);
  return (
    <EstruturaDetalhe parametros={parametros} titulo={texto.titulo}>
      <EstadoErro titulo={texto.ausente} mensagem={texto.dicaAusente} />
    </EstruturaDetalhe>
  );
}

/**
 * Casca usada enquanto o veículo não carrega, quando não existe e quando o id é inválido. Não define o título do documento:
 * quem a usa (DetalheVeiculo ou IdInvalido) já define, uma vez.
 */
function EstruturaDetalhe({ parametros, titulo, children }: EstruturaDetalheProps) {
  return (
    <div className="bg-branco">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-[clamp(20px,5vw,72px)] py-10">
        <BotaoLink
          to={{ pathname: CAMINHOS.resultadosBusca, search: parametros.toString() }}
          variante="fantasma"
          icone="arrow_back"
          className="self-start"
        >
          {texto.voltar}
        </BotaoLink>
        <h1 className="break-words text-titulo-lista text-preto">{titulo}</h1>
        {children}
      </div>
    </div>
  );
}

function DetalheVeiculo({ idVeiculo }: { idVeiculo: number }) {
  const [parametros, definirParametros] = useSearchParams();
  const datas: PeriodoLocacaoVeiculo = {
    dataRetirada: parametros.get('dataRetirada') ?? '',
    dataDevolucao: parametros.get('dataDevolucao') ?? '',
  };
  const hoje = hojeLocal();
  const { diarias } = avaliarPeriodo(datas, hoje);
  const consulta = useDetalheVeiculo(idVeiculo, diarias > 0 ? datas : undefined);
  const [ultimoDetalhe, guardarDetalhe] = useState<VeiculoLocacao>();
  // A consulta corrente controla o resumo; a última ficha fica visível enquanto o novo período é consultado.
  if (consulta.data && consulta.data !== ultimoDetalhe) guardarDetalhe(consulta.data);

  const refazerConsulta = () => void consulta.refetch();
  const [renovandoFotos, definirRenovandoFotos] = useState(false);
  // Renova só as URLs das fotos: refaz a mesma consulta (veículo e período), uma vez por visita. Enquanto roda, o total
  // continua na tela (ver situacaoParaResumo).
  const renovarFotos = () => {
    definirRenovandoFotos(true);
    void consulta.refetch().finally(() => definirRenovandoFotos(false));
  };
  const atualizarFotos = useAoFalharFotoCapa(renovarFotos);
  const naoEncontrado = consulta.error instanceof ErroApi && consulta.error.status === 404;
  const veiculo = naoEncontrado ? undefined : consulta.data ?? ultimoDetalhe;
  const titulo = veiculo ? `${veiculo.marca} ${veiculo.modelo}` : texto.titulo;
  // Antes de qualquer retorno condicional: o título do documento segue o veículo carregado.
  useTituloDocumento(titulo);

  function aplicarPeriodo(periodo: PeriodoLocacaoVeiculo) {
    if (datas.dataRetirada === periodo.dataRetirada && datas.dataDevolucao === periodo.dataDevolucao) {
      refazerConsulta();
      return;
    }
    const novosParametros = new URLSearchParams(parametros);
    novosParametros.set('dataRetirada', periodo.dataRetirada);
    novosParametros.set('dataDevolucao', periodo.dataDevolucao);
    definirParametros(novosParametros);
  }

  // O checkout recebe a consulta inteira do endereço (filtros, página e período), para o voltar não perder nada.
  const destinoCheckout = `${generatePath(CAMINHOS.checkoutReserva, { veiculoId: String(idVeiculo) })}?${parametros.toString()}`;

  if (naoEncontrado) {
    return (
      <EstruturaDetalhe parametros={parametros} titulo={titulo}>
        <EstadoErro titulo={texto.ausente} mensagem={texto.dicaAusente} />
      </EstruturaDetalhe>
    );
  }

  if (!veiculo) {
    return (
      <EstruturaDetalhe parametros={parametros} titulo={titulo}>
        {consulta.isError ? (
          <EstadoErro
            titulo={texto.erro}
            mensagem={obterMensagemErro(consulta.error)}
            aoTentarNovamente={refazerConsulta}
            tentando={consulta.fetchStatus !== 'idle'}
          />
        ) : (
          <div aria-busy="true" className="space-y-4">
            <output className="block text-corpo-denso text-texto-secundario">
              {consulta.fetchStatus === 'paused' ? texto.aguardandoConexao : texto.carregando}
            </output>
            <div className="grid gap-6 lg:grid-cols-3" aria-hidden="true">
              <Esqueleto className="aspect-[16/9] w-full lg:col-span-2" />
              <Esqueleto className="h-52 w-full" />
            </div>
          </div>
        )}
      </EstruturaDetalhe>
    );
  }

  const trilha = (
    <TrilhaVeiculo
      parametros={parametros}
      parametrosCategoria={montarParametrosBusca({
        ...lerBuscaDaUrl(parametros).rascunho,
        idCategoria: String(veiculo.idCategoria),
      })}
      categoria={veiculo.categoriaNome}
      veiculo={titulo}
    />
  );

  return (
    <div className="bg-branco">
      <FaixaDestaque
        preenchimento="pagina"
        trilha={trilha}
        titulo={titulo}
        descricao={texto.faixaDescricao(veiculo.categoriaNome, veiculo.anoFabricacao)}
        informacao={(
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-preco-detalhe largura-125 text-branco">{veiculo.valorDiariaStr}</span>
            <span className="text-apoio-faixa text-sobre-preto-secundario">{MENSAGENS_BUSCA.porDia}</span>
          </p>
        )}
        classeTitulo="text-titulo-detalhe largura-125 break-words text-branco"
        classeDescricao="text-apoio-faixa text-sobre-preto-secundario"
      />

      <div className="bg-preto px-[clamp(20px,5vw,72px)] pb-14">
        <div className="mx-auto w-full max-w-[1440px]">
          <GaleriaVeiculo
            fotos={veiculo.fotos}
            titulo={titulo}
            erroFotos={veiculo.erroFotos}
            aoFalharFoto={() => {
              if (consulta.fetchStatus === 'idle') atualizarFotos();
            }}
          />
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-[clamp(20px,5vw,72px)] pb-24 pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-start lg:gap-14">
        <div className="min-w-0 space-y-12">
          <FichaVeiculo veiculo={veiculo} />
          <BlocoLocadora veiculo={veiculo} />
        </div>
        <ResumoLocacaoVeiculo
          datas={datas}
          hoje={hoje}
          veiculo={veiculo}
          detalhe={consulta.data}
          diarias={diarias}
          situacaoConsulta={situacaoParaResumo(renovandoFotos, consulta.data !== undefined, consulta.fetchStatus)}
          falhou={consulta.isError}
          destinoCheckout={destinoCheckout}
          aoAplicar={aplicarPeriodo}
          aoTentarNovamente={refazerConsulta}
        />
      </div>
    </div>
  );
}
