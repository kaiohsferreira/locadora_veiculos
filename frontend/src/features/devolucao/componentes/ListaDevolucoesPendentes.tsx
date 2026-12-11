import { useId, useState } from 'react';
import { generatePath } from 'react-router-dom';
import { Botao, BotaoLink, EstadoErro, EstadoVazio, Esqueleto, Etiqueta, Paginacao, Placa } from '@/components/ui';
import { colunaLocadora } from '@/features/consulta-plataforma/componentes/colunaLocadora';
import { obterMensagemErro } from '@/lib/erros';
import { formatarPlaca } from '@/lib/formatters';
import { MENSAGENS_DEVOLUCAO as M } from '@/lib/mensagensDevolucao';
import { MENSAGENS_RETIRADA, mensagemAcaoLinhaRetirada } from '@/lib/mensagensRetirada';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { CAMINHOS } from '@/routes/caminhos';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { DevolucaoPendente, FiltroDevolucoesPendentes } from '@/types/devolucao';
import { useDevolucoesPendentes } from '../hooks/useDevolucoesPendentes';
import { TAMANHO_PAGINA_DEVOLUCOES, podeEncerrarLocacao } from '../regras/regrasDevolucao';

interface AcaoDevolucaoProps {
  item: DevolucaoPendente;
  podeRegistrar: boolean;
  /** Visão da equipe da plataforma (só consulta): "Ver detalhe" no lugar do botão de registrar. */
  somenteConsulta: boolean;
  /** Id da célula Locação da linha, para o "Ver detalhe" apontar para ela (usado só na visão da equipe). */
  idDescricao: string;
}

/**
 * Botão "Registrar devolução" da linha (leva à tela 06 da locação). Para os cargos que não encerram, fica desligado (N7).
 * O nome para o leitor de tela leva a referência da linha, como nas retiradas. Na visão da equipe, o link é "Ver detalhe",
 * para a mesma tela 06, em leitura.
 */
function AcaoDevolucao({ item, podeRegistrar, somenteConsulta, idDescricao }: AcaoDevolucaoProps) {
  if (somenteConsulta) {
    return (
      <BotaoLink
        to={generatePath(CAMINHOS.devolucaoLocacao, { locacaoId: String(item.idLocacao) })}
        variante="contorno"
        tamanho="medio"
        icone="visibility"
        aria-describedby={idDescricao}
      >
        {SINISTROS_VER_DETALHE}
      </BotaoLink>
    );
  }
  if (!podeRegistrar) {
    return <Botao variante="contorno" tamanho="medio" disabled>{M.pendentes.botao}</Botao>;
  }
  return (
    <BotaoLink
      to={generatePath(CAMINHOS.devolucaoLocacao, { locacaoId: String(item.idLocacao) })}
      variante="contorno"
      tamanho="medio"
      aria-label={mensagemAcaoLinhaRetirada(M.pendentes.botao, MENSAGENS_RETIRADA.locacaoNumero(item.idLocacao))}
    >
      {M.pendentes.botao}
    </BotaoLink>
  );
}

export interface ListaDevolucoesPendentesProps {
  /**
   * Locadora escolhida no filtro, só na visão da equipe da plataforma (null = "Todas"). Ausente fora da equipe: a consulta
   * sai sem o id e com a chave de sempre.
   */
  idLocadora?: number | null;
  /** Opções do filtro, para o nome e a cidade da locadora na linha (só na visão da equipe). */
  opcoesLocadora?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Bloco "Devoluções pendentes" da página de entrada da retirada (locacao.contract.json v7, decisão D7; textos aprovados pelo
 * Kaio em 26/11/2026). Desenho do protótipo BoReservas.html ("Devoluções previstas"): cada devolução é um item com o cliente,
 * a locação, o veículo, a placa em destaque, a devolução prevista e o botão de registrar. Lista as locações em andamento e as
 * atrasadas da locadora do funcionário (ou de todas, na equipe).
 */
export function ListaDevolucoesPendentes({ idLocadora, opcoesLocadora }: ListaDevolucoesPendentesProps = {}) {
  const [pagina, setPagina] = useState(1);
  const prefixo = useId();
  const { cargo, somenteConsulta } = usePermissoes();
  const podeRegistrar = podeEncerrarLocacao(cargo);
  const filtro: FiltroDevolucoesPendentes = {
    status: 'EM_ANDAMENTO',
    pagina,
    tamanhoPagina: TAMANHO_PAGINA_DEVOLUCOES,
    ...(idLocadora !== undefined ? { idLocadora } : {}),
  };
  const consulta = useDevolucoesPendentes(filtro);

  const idDaCelulaLocacao = (item: DevolucaoPendente): string => `${prefixo}-locacao-${item.idLocacao}`;
  const colunaLocadoraRender = somenteConsulta ? colunaLocadora<DevolucaoPendente>(item => item, opcoesLocadora).renderizar : null;

  if (consulta.isError) {
    return (
      <section aria-labelledby={`${prefixo}-titulo`} className="flex min-w-0 flex-col gap-4">
        <h2 id={`${prefixo}-titulo`} className="text-titulo-secao text-preto">{M.pendentes.titulo}</h2>
        <EstadoErro mensagem={obterMensagemErro(consulta.error)} aoTentarNovamente={() => { void consulta.refetch(); }} tentando={consulta.isFetching} />
      </section>
    );
  }
  const dados = consulta.data;
  const itens = dados?.itens ?? [];
  return (
    <section aria-labelledby={`${prefixo}-titulo`} className="flex min-w-0 flex-col gap-4">
      <h2 id={`${prefixo}-titulo`} className="text-titulo-secao text-preto">{M.pendentes.titulo}</h2>
      <div aria-busy={consulta.isPending || undefined}>
        {consulta.isPending && (
          <div className="flex flex-col gap-3">
            <Esqueleto className="h-24 w-full" />
            <Esqueleto className="h-24 w-full" />
          </div>
        )}
        {!consulta.isPending && itens.length === 0 && <EstadoVazio titulo={M.pendentes.vazio} />}
        {!consulta.isPending && itens.length > 0 && (
          <ul className="flex flex-col">
            {itens.map(item => {
              const situacao = item.atrasada
                ? <Etiqueta rotulo={M.pendentes.atrasada} tom="perigo" />
                : <Etiqueta status="EM_ANDAMENTO" />;
              return (
                <li key={String(item.idLocacao)} className="flex flex-col gap-3 border-b border-linha-clara py-4 last:border-b-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="break-words text-subtitulo text-preto">{item.nomeCliente}</span>
                      <span
                        id={somenteConsulta ? idDaCelulaLocacao(item) : undefined}
                        className="text-corpo-denso text-texto-secundario"
                      >
                        {MENSAGENS_RETIRADA.locacaoNumero(item.idLocacao)}
                      </span>
                    </div>
                    {situacao}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="break-words font-semibold text-preto">{`${item.marca} ${item.modelo}`}</span>
                      {colunaLocadoraRender !== null && (
                        <span className="text-corpo-denso text-texto-secundario">{colunaLocadoraRender(item)}</span>
                      )}
                    </div>
                    <Placa placa={formatarPlaca(item.placa)} />
                  </div>
                  <p className="text-corpo-denso text-texto-secundario">
                    {M.pendentes.colunas.devolucaoPrevista}: {item.devolucaoPrevistaEfetivaStr}
                  </p>
                  <div>
                    <AcaoDevolucao
                      item={item}
                      podeRegistrar={podeRegistrar}
                      somenteConsulta={somenteConsulta}
                      idDescricao={idDaCelulaLocacao(item)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {dados && dados.total > 0 && (
        <Paginacao
          pagina={dados.pagina}
          tamanhoPagina={dados.tamanhoPagina}
          total={dados.total}
          aoMudarPagina={setPagina}
          desabilitada={consulta.isFetching}
          rotuloItens="devoluções"
        />
      )}
    </section>
  );
}
