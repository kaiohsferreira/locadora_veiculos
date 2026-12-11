import { Esqueleto, Etiqueta, ImagemVeiculo, type TomEtiqueta } from '@/components/ui';
import { montarCidadeUf } from '@/features/area-cliente/reservas/enderecoLocadora';
import { periodoDaLocacao } from '@/features/area-cliente/locacoes/regrasLocacoes';
import { urlDaImagem } from '@/lib/fotosVeiculo';
import { formatarPlaca, VALOR_AUSENTE } from '@/lib/formatters';
import {
  mensagemLocacoesCategoriaPlaca,
  MENSAGEM_LOCACOES_COLUNA_DEVOLUCAO,
  MENSAGEM_LOCACOES_COLUNA_RETIRADA,
  MENSAGEM_LOCACOES_COLUNA_SITUACAO,
  MENSAGEM_LOCACOES_COLUNA_VEICULO,
  MENSAGEM_LOCACOES_SEM_VALOR,
  MENSAGEM_LOCACOES_TABELA_LEGENDA,
  MENSAGEM_LOCACOES_VALOR_TOTAL,
} from '@/lib/mensagensLocacoesCliente';
import { mensagemLocacaoNumero } from '@/lib/mensagensPagamentosCliente';
import { mensagemReservasLocalOuDiarias } from '@/lib/mensagensReservas';
import { ROTULO_STATUS_LOCACAO, type StatusLocacao } from '@/types/enums';
import type { LocacaoCliente } from '@/types/locacoesCliente';

export interface ListaHistoricoLocacoesProps {
  itens: readonly LocacaoCliente[];
  /** Primeira resposta ainda não chegou: mostra o esqueleto. */
  carregando: boolean;
  /** Chamado quando a foto de capa falha. A tela decide se refaz a consulta. */
  aoFalharFotoCapa?: () => void;
}

/** Tom de cada situação, com o texto sempre visível: em andamento verde, atrasada e cancelada vermelhas, finalizada cinza. */
const TOM_LOCACAO: Readonly<Record<StatusLocacao, TomEtiqueta>> = {
  EM_ANDAMENTO: 'sucesso',
  ATRASADA: 'perigo',
  FINALIZADA: 'neutro',
  CANCELADA: 'perigo',
};

const LINHAS_ESQUELETO = 3;

/**
 * Histórico de locações (Locacoes.html). Abaixo de md, uma lista de cartões compactos; a partir de md, uma tabela com
 * cinco colunas (Veículo, Retirada, Devolução, Valor total, Situação) que rola dentro da própria caixa. As duas são
 * renderizadas e o CSS escolhe qual aparece.
 */
export function ListaHistoricoLocacoes({ itens, carregando, aoFalharFotoCapa }: ListaHistoricoLocacoesProps) {
  return (
    <>
      <ul
        aria-label={MENSAGEM_LOCACOES_TABELA_LEGENDA}
        aria-hidden={carregando || undefined}
        className="divide-y divide-linha-clara [overflow-wrap:anywhere] md:hidden"
      >
        {carregando
          ? Array.from({ length: LINHAS_ESQUELETO }, (_, indice) => (
              <li key={indice} className="space-y-3 p-4">
                <Esqueleto className="h-4 w-24" />
                <Esqueleto className="h-4 w-3/4" />
                <Esqueleto className="h-4 w-1/2" />
              </li>
            ))
          : itens.map((locacao) => (
              <li key={locacao.idLocacao} className="p-4">
                <CartaoHistoricoLocacao locacao={locacao} aoFalharFotoCapa={aoFalharFotoCapa} />
              </li>
            ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[640px] text-left [overflow-wrap:anywhere]">
          <caption className="sr-only">{MENSAGEM_LOCACOES_TABELA_LEGENDA}</caption>
          <thead>
            <tr className="border-b border-preto">
              <th scope="col" className="px-3 pb-3 text-corpo-denso font-semibold text-texto-secundario">
                {MENSAGEM_LOCACOES_COLUNA_VEICULO}
              </th>
              <th scope="col" className="px-3 pb-3 text-corpo-denso font-semibold text-texto-secundario">
                {MENSAGEM_LOCACOES_COLUNA_RETIRADA}
              </th>
              <th scope="col" className="px-3 pb-3 text-corpo-denso font-semibold text-texto-secundario">
                {MENSAGEM_LOCACOES_COLUNA_DEVOLUCAO}
              </th>
              <th scope="col" className="px-3 pb-3 text-right text-corpo-denso font-semibold text-texto-secundario">
                {MENSAGEM_LOCACOES_VALOR_TOTAL}
              </th>
              <th scope="col" className="px-3 pb-3 text-corpo-denso font-semibold text-texto-secundario">
                {MENSAGEM_LOCACOES_COLUNA_SITUACAO}
              </th>
            </tr>
          </thead>
          <tbody>
            {carregando
              ? Array.from({ length: LINHAS_ESQUELETO }, (_, indice) => (
                  <tr key={indice} aria-hidden="true" className="border-b border-linha-clara">
                    {Array.from({ length: 5 }, (__, coluna) => (
                      <td key={coluna} className="px-3 py-4">
                        <Esqueleto className="h-4 w-full max-w-32" />
                      </td>
                    ))}
                  </tr>
                ))
              : itens.map((locacao) => (
                  <LinhaTabelaLocacao key={locacao.idLocacao} locacao={locacao} aoFalharFotoCapa={aoFalharFotoCapa} />
                ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Linha da tabela do histórico: veículo com miniatura, datas, valor (ou "Sem valor") e situação. Altura de 40 px de alvo. */
function LinhaTabelaLocacao({ locacao, aoFalharFotoCapa }: { locacao: LocacaoCliente; aoFalharFotoCapa?: () => void }) {
  const titulo = `${locacao.marca} ${locacao.modelo}`;
  return (
    <tr className="border-b border-linha-clara last:border-b-0">
      <td className="px-3 py-4 align-middle">
        <div className="flex items-center gap-3">
          <ImagemVeiculo
            url={locacao.fotoCapa ? urlDaImagem(locacao.fotoCapa) : null}
            alt=""
            ajuste="cover"
            className="h-10 w-14 shrink-0 rounded-miudo"
            tamanhoIcone={20}
            aoFalhar={aoFalharFotoCapa}
          />
          <div className="min-w-0">
            <p className="font-semibold text-preto">{titulo}</p>
            <p className="text-corpo-denso text-texto-secundario">
              {mensagemLocacoesCategoriaPlaca(locacao.categoriaNome, formatarPlaca(locacao.placa))}
            </p>
            <p className="text-corpo-denso text-texto-secundario">{mensagemLocacaoNumero(locacao.idLocacao)}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-4 align-middle text-corpo-denso tabular-nums text-preto">{locacao.dataRetiradaStr}</td>
      <td className="px-3 py-4 align-middle text-corpo-denso tabular-nums text-preto">
        {locacao.dataDevolucaoEfetivaStr ?? VALOR_AUSENTE}
      </td>
      <td className="px-3 py-4 text-right align-middle font-semibold tabular-nums text-preto">
        {locacao.valorTotalStr ?? MENSAGEM_LOCACOES_SEM_VALOR}
      </td>
      <td className="px-3 py-4 align-middle">
        <Etiqueta rotulo={ROTULO_STATUS_LOCACAO[locacao.status]} tom={TOM_LOCACAO[locacao.status]} />
      </td>
    </tr>
  );
}

/**
 * Cartão do histórico no celular: situação, número e valor na primeira linha; miniatura, veículo, período e local na
 * segunda. Locação cancelada: valor riscado.
 */
function CartaoHistoricoLocacao({ locacao, aoFalharFotoCapa }: { locacao: LocacaoCliente; aoFalharFotoCapa?: () => void }) {
  const cancelada = locacao.status === 'CANCELADA';
  const cidadeUf = montarCidadeUf(locacao);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Etiqueta rotulo={ROTULO_STATUS_LOCACAO[locacao.status]} tom={TOM_LOCACAO[locacao.status]} />
        <span className="text-corpo-denso text-texto-secundario">{mensagemLocacaoNumero(locacao.idLocacao)}</span>
        <span
          className={
            cancelada
              ? 'ml-auto text-corpo-denso tabular-nums text-texto-secundario line-through'
              : 'ml-auto text-corpo-denso font-semibold tabular-nums text-preto'
          }
        >
          {locacao.valorTotalStr ?? MENSAGEM_LOCACOES_SEM_VALOR}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <ImagemVeiculo
          url={locacao.fotoCapa ? urlDaImagem(locacao.fotoCapa) : null}
          alt=""
          ajuste="cover"
          className="h-12 w-16 shrink-0 rounded-miudo"
          tamanhoIcone={24}
          aoFalhar={aoFalharFotoCapa}
        />
        <div className="min-w-0">
          <p className="font-semibold text-preto">
            {locacao.marca} {locacao.modelo}
          </p>
          <p className="text-corpo-denso text-texto-secundario">{periodoDaLocacao(locacao)}</p>
          <p className="text-corpo-denso text-texto-secundario">
            {mensagemReservasLocalOuDiarias(cidadeUf, formatarPlaca(locacao.placa), locacao.diarias)}
          </p>
        </div>
      </div>
    </div>
  );
}
