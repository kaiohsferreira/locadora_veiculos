import { useState } from 'react';
import { generatePath } from 'react-router-dom';
import { BotaoLink, EstadoErro, EstadoVazio, Etiqueta, Paginacao, Tabela, type ColunaTabela } from '@/components/ui';
import { colunaLocadora } from '@/features/consulta-plataforma/componentes/colunaLocadora';
import { useSinistros } from '@/features/seguros/hooks/useSinistros';
import { codigoSinistro } from '@/features/seguros/regras/regrasSinistro';
import { formatarPlaca } from '@/lib/formatters';
import { obterMensagemErro } from '@/lib/erros';
import {
  SINISTROS_COLUNA_CODIGO,
  SINISTROS_COLUNA_DATA,
  SINISTROS_COLUNA_DETALHE,
  SINISTROS_COLUNA_STATUS,
  SINISTROS_COLUNA_TIPO,
  SINISTROS_COLUNA_VEICULO,
  SINISTROS_ERRO_TITULO,
  SINISTROS_ITENS_POR_PAGINA,
  SINISTROS_LEGENDA_TABELA,
  SINISTROS_RODAPE_ITENS,
  SINISTROS_TITULO_LISTA,
  SINISTROS_VAZIO_TITULO,
  SINISTROS_VER_DETALHE,
  textoQuantidadeSinistros,
  textoVerDetalheSinistro,
} from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import { ROTULO_TIPO_SINISTRO } from '@/types/enums';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { FiltroSinistros, Sinistro } from '@/types/sinistros';

/** Tamanhos de página oferecidos na lista (10, 20 ou 50). */
const OPCOES_TAMANHO_SINISTROS: readonly number[] = [10, 20, 50];
const TAMANHO_PADRAO_SINISTROS = 10;

/** Link "Ver detalhe": leva à tela 07 do sinistro. O nome acessível já traz o código (aria-label). */
function LinkDetalhe({ sinistro }: { sinistro: Sinistro }) {
  const codigo = codigoSinistro(sinistro);
  return (
    <BotaoLink
      to={generatePath(CAMINHOS.detalheSinistro, { sinistroId: String(sinistro.idSinistro) })}
      variante="contorno"
      tamanho="pequeno"
      aria-label={textoVerDetalheSinistro(codigo)}
    >
      {SINISTROS_VER_DETALHE}
    </BotaoLink>
  );
}

const COLUNAS: readonly ColunaTabela<Sinistro>[] = [
  {
    chave: 'codigo',
    titulo: SINISTROS_COLUNA_CODIGO,
    renderizar: (sinistro) => <span className="font-semibold tabular-nums text-navy">{codigoSinistro(sinistro)}</span>,
  },
  {
    chave: 'veiculo',
    titulo: SINISTROS_COLUNA_VEICULO,
    renderizar: (sinistro) => (
      <span className="flex flex-col">
        <span className="font-semibold tracking-wider text-texto-desenho">{formatarPlaca(sinistro.placaVeiculo)}</span>
        <span className="text-legenda text-texto-suave">{`${sinistro.marcaVeiculo} ${sinistro.modeloVeiculo}`.trim()}</span>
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
    renderizar: (sinistro) => <Etiqueta status={sinistro.status} />,
  },
  {
    chave: 'detalhe',
    titulo: SINISTROS_COLUNA_DETALHE,
    alinhamento: 'direita',
    renderizar: (sinistro) => <LinkDetalhe sinistro={sinistro} />,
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
 * Lista mínima de sinistros da locadora (tela 13, abaixo das apólices): código, veículo, data, tipo, status e o link para o
 * detalhe (tela 07). Paginada no servidor, com 10, 20 ou 50 por página; a página fica na própria lista, sem mexer no endereço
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
    <section aria-labelledby="titulo-lista-sinistros" className="overflow-hidden rounded-cartao bg-branco shadow-cartao">
      <div className="flex items-center gap-2 p-4 sm:p-6">
        <span aria-hidden="true" className="h-6 w-1.5 rounded-full bg-orange" />
        <h2 id="titulo-lista-sinistros" className="text-secao font-bold text-navy">
          {SINISTROS_TITULO_LISTA}
        </h2>
        {dados && (
          <span className="rounded-full bg-steel-suave px-2 py-0.5 text-legenda font-semibold text-navy" data-testid="selo-sinistros">
            {textoQuantidadeSinistros(dados.total)}
          </span>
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
        <>
          <div className={consulta.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <Tabela<Sinistro>
              colunas={colunas}
              dados={dados?.itens ?? []}
              obterChave={(sinistro) => sinistro.idSinistro}
              legenda={SINISTROS_LEGENDA_TABELA}
              carregando={consulta.isPending}
              vazio={<EstadoVazio titulo={SINISTROS_VAZIO_TITULO} />}
            />
          </div>
          {dados && dados.total > 0 && (
            <div className="border-t border-borda">
              <Paginacao
                pagina={dados.pagina}
                tamanhoPagina={dados.tamanhoPagina}
                total={dados.total}
                aoMudarPagina={setPagina}
                desabilitada={consulta.isFetching}
                rotuloItens={SINISTROS_RODAPE_ITENS}
                complemento={<ItensPorPaginaSinistros valor={tamanhoPagina} aoMudar={mudarTamanho} />}
              />
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** Seletor "Itens por página" do rodapé da lista de sinistros. */
function ItensPorPaginaSinistros({ valor, aoMudar }: { valor: number; aoMudar: (tamanho: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-corpo-denso text-texto-suave">
      {SINISTROS_ITENS_POR_PAGINA}
      <select
        value={valor}
        onChange={(evento) => aoMudar(Number(evento.target.value))}
        className="h-8 rounded-md border border-borda bg-branco px-2 text-corpo-denso text-texto focus:outline-none focus:ring-2 focus:ring-orange"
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
