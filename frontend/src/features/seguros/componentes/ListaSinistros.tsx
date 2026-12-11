import { useState } from 'react';
import { generatePath, Link } from 'react-router-dom';
import { EstadoErro, EstadoVazio, Etiqueta, Paginacao, Tabela, type ColunaTabela } from '@/components/ui';
import { colunaLocadora } from '@/features/consulta-plataforma/componentes/colunaLocadora';
import { useSinistros } from '@/features/seguros/hooks/useSinistros';
import { codigoSinistro } from '@/features/seguros/regras/regrasSinistro';
import { TOM_STATUS_SINISTRO } from '@/features/seguros/regras/tomSinistro';
import { formatarPlaca } from '@/lib/formatters';
import { obterMensagemErro } from '@/lib/erros';
import {
  SINISTROS_COLUNA_CODIGO,
  SINISTROS_COLUNA_DATA,
  SINISTROS_COLUNA_STATUS,
  SINISTROS_COLUNA_TIPO,
  SINISTROS_COLUNA_VEICULO,
  SINISTROS_ERRO_TITULO,
  SINISTROS_ITENS_POR_PAGINA,
  SINISTROS_LEGENDA_TABELA,
  SINISTROS_RODAPE_ITENS,
  SINISTROS_TITULO_LISTA,
  SINISTROS_VAZIO_TITULO,
  textoQuantidadeSinistros,
  textoVerDetalheSinistro,
} from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import { ROTULO_STATUS_SINISTRO, ROTULO_TIPO_SINISTRO } from '@/types/enums';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { FiltroSinistros, Sinistro } from '@/types/sinistros';

/** Tamanhos de página oferecidos na lista (10, 20 ou 50). */
const OPCOES_TAMANHO_SINISTROS: readonly number[] = [10, 20, 50];
const TAMANHO_PADRAO_SINISTROS = 10;

/**
 * Código do sinistro como link para o detalhe (protótipo BoSeguros, `.vl`). O nome acessível traz o código inteiro.
 */
function CodigoSinistro({ sinistro }: { sinistro: Sinistro }) {
  const codigo = codigoSinistro(sinistro);
  return (
    <Link
      to={generatePath(CAMINHOS.detalheSinistro, { sinistroId: String(sinistro.idSinistro) })}
      aria-label={textoVerDetalheSinistro(codigo)}
      className="inline-flex min-h-10 items-center font-semibold tabular-nums text-preto underline underline-offset-4 motion-reduce:transition-none"
    >
      {codigo}
    </Link>
  );
}

const COLUNAS: readonly ColunaTabela<Sinistro>[] = [
  {
    chave: 'codigo',
    titulo: SINISTROS_COLUNA_CODIGO,
    renderizar: (sinistro) => <CodigoSinistro sinistro={sinistro} />,
  },
  {
    chave: 'veiculo',
    titulo: SINISTROS_COLUNA_VEICULO,
    renderizar: (sinistro) => (
      <span className="flex flex-col">
        <span className="font-bold tracking-wider text-preto">{formatarPlaca(sinistro.placaVeiculo)}</span>
        <span className="text-corpo-denso text-texto-secundario">{`${sinistro.marcaVeiculo} ${sinistro.modeloVeiculo}`.trim()}</span>
      </span>
    ),
  },
  {
    chave: 'data',
    titulo: SINISTROS_COLUNA_DATA,
    renderizar: (sinistro) => sinistro.dataOcorrenciaStr,
    classe: 'whitespace-nowrap tabular-nums',
  },
  {
    chave: 'tipo',
    titulo: SINISTROS_COLUNA_TIPO,
    renderizar: (sinistro) => ROTULO_TIPO_SINISTRO[sinistro.tipo],
  },
  {
    chave: 'status',
    titulo: SINISTROS_COLUNA_STATUS,
    renderizar: (sinistro) => (
      <Etiqueta rotulo={ROTULO_STATUS_SINISTRO[sinistro.status]} tom={TOM_STATUS_SINISTRO[sinistro.status]} />
    ),
  },
];

export interface ListaSinistrosProps {
  /**
   * Locadora escolhida pela equipe da plataforma; `null` = "Todas" dentro da equipe. Ausente fora da equipe: a consulta e
   * a chave são as de sempre.
   */
  idLocadora?: number | null;
  /** Só a equipe da plataforma: entra a coluna "Locadora", logo depois do código. */
  mostrarLocadora?: boolean;
  /** Opções carregadas do filtro (cidade, UF e desativada); `undefined` enquanto carregam ou com erro. */
  opcoesLocadoras?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Lista de sinistros da locadora (protótipo BoSeguros, "Sinistros registrados"): código (link para o detalhe), veículo, data,
 * tipo e status. Paginada no servidor, com 10, 20 ou 50 por página; a página fica na própria lista, sem mexer no endereço
 * das apólices. Trocar a locadora da equipe da plataforma volta para a página 1.
 */
export function ListaSinistros({ idLocadora, mostrarLocadora = false, opcoesLocadoras }: ListaSinistrosProps) {
  const [pagina, setPagina] = useState(1);
  const [tamanhoPagina, setTamanhoPagina] = useState(TAMANHO_PADRAO_SINISTROS);
  const [locadoraAnterior, setLocadoraAnterior] = useState(idLocadora);
  // Ajuste de estado durante o render (padrão do React): trocar a locadora volta à página 1, sem efeito extra.
  if (locadoraAnterior !== idLocadora) {
    setLocadoraAnterior(idLocadora);
    setPagina(1);
  }
  // Fora da equipe (sem idLocadora), o filtro não entra: a chamada e a chave são as de sempre.
  const filtro: FiltroSinistros = idLocadora !== undefined ? { pagina, tamanhoPagina, idLocadora } : { pagina, tamanhoPagina };
  const consulta = useSinistros(filtro);
  const dados = consulta.data;
  const colunas: readonly ColunaTabela<Sinistro>[] = mostrarLocadora
    ? [
        COLUNAS[0],
        colunaLocadora<Sinistro>((sinistro) => ({ idLocadora: sinistro.idLocadora, nomeLocadora: sinistro.nomeLocadora }), opcoesLocadoras),
        ...COLUNAS.slice(1),
      ]
    : COLUNAS;

  function mudarTamanho(novoTamanho: number) {
    setTamanhoPagina(novoTamanho);
    setPagina(1);
  }

  return (
    <section aria-labelledby="titulo-lista-sinistros" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2 border-b border-preto pb-3">
        <h2 id="titulo-lista-sinistros" className="text-titulo-secao text-preto">
          {SINISTROS_TITULO_LISTA}
        </h2>
        {dados && (
          <p className="text-corpo-denso text-texto-secundario" data-testid="selo-sinistros">
            {textoQuantidadeSinistros(dados.total)}
          </p>
        )}
      </div>

      {consulta.isError && !dados ? (
        <EstadoErro
          titulo={SINISTROS_ERRO_TITULO}
          mensagem={obterMensagemErro(consulta.error)}
          aoTentarNovamente={() => void consulta.refetch()}
          tentando={consulta.isFetching}
        />
      ) : (
        <div className={consulta.isPlaceholderData ? 'flex flex-col opacity-60 transition-opacity' : 'flex flex-col transition-opacity'}>
          <Tabela<Sinistro>
            colunas={colunas}
            dados={dados?.itens ?? []}
            obterChave={(sinistro) => sinistro.idSinistro}
            legenda={SINISTROS_LEGENDA_TABELA}
            carregando={consulta.isPending}
            vazio={<EstadoVazio titulo={SINISTROS_VAZIO_TITULO} />}
          />
          {dados && dados.total > 0 && (
            <div className="flex flex-col">
              {/* Seletor numa linha própria acima da Paginacao, sem passar pelo complemento dela. */}
              <div className="flex justify-end px-4 pt-3 sm:px-6">
                <ItensPorPaginaSinistros valor={tamanhoPagina} aoMudar={mudarTamanho} />
              </div>
              <Paginacao
                pagina={dados.pagina}
                tamanhoPagina={dados.tamanhoPagina}
                total={dados.total}
                aoMudarPagina={setPagina}
                desabilitada={consulta.isFetching}
                rotuloItens={SINISTROS_RODAPE_ITENS}
              />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Seletor "Itens por página" do rodapé da lista de sinistros. */
function ItensPorPaginaSinistros({ valor, aoMudar }: { valor: number; aoMudar: (tamanho: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-corpo-denso text-texto-secundario">
      {SINISTROS_ITENS_POR_PAGINA}
      <select
        value={valor}
        onChange={(evento) => aoMudar(Number(evento.target.value))}
        className="h-11 rounded-controle border-[1.5px] border-borda-campo bg-branco px-2 text-corpo-denso text-preto"
      >
        {OPCOES_TAMANHO_SINISTROS.map((opcao) => (
          <option key={opcao} value={opcao}>
            {opcao}
          </option>
        ))}
      </select>
    </label>
  );
}
