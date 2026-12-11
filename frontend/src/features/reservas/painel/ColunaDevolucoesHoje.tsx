import { useId } from 'react';
import { generatePath } from 'react-router-dom';
import { BotaoLink, EstadoVazio, Etiqueta, Placa } from '@/components/ui';
import { LinhaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/LinhaLocadoraConsulta';
import { formatarPlaca } from '@/lib/formatters';
import {
  MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO,
  MENSAGEM_RESERVAS_PAINEL_DEVOLUCOES_TITULO,
  MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES,
  mensagemReservasPainelAcao,
} from '@/lib/mensagensPainelReservas';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { ItemPainelOperacional } from '@/types/painelOperacional';
import {
  chaveDoItem,
  idLocacaoParaRegistrarDevolucao,
  idLocacaoParaVerDetalheDevolucao,
  rotuloCodigoDoItem,
  rotuloStatusPainel,
  tomSituacaoPainel,
} from './regrasPainelReservas';

export interface ColunaDevolucoesHojeProps {
  /** Devoluções do dia já filtradas para as de locação (devolucoesDeLocacao). */
  devolucoes: readonly ItemPainelOperacional[];
  cargo: CargoFuncionario | null;
  /** Resumo abaixo do título ("4 previstas, 1 com atraso. 2 concluídas hoje."). Nulo na lista cortada, sem resumo. */
  subtitulo?: string | null;
  /**
   * Visão da equipe da plataforma (só consulta). "Registrar devolução" dá lugar a "Ver detalhe" (leitura), e cada item mostra
   * a linha "Locadora". Padrão falso: as locadoras veem a coluna de sempre.
   */
  somenteConsulta?: boolean;
  /** Opções carregadas do filtro (nome e cidade da locadora na linha). Só usado na visão da equipe. */
  opcoesLocadora?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Coluna "Devoluções previstas" (protótipo BoReservas): título com linha preta embaixo, o resumo e a lista de locações de
 * hoje. Cada item mostra cliente, código, selo de situação, veículo com a placa e o botão "Registrar devolução", que aparece só
 * para quem pode encerrar locação. Na visão da equipe, o botão vira "Ver detalhe" (aria-describedby aponta para a identificação).
 */
export function ColunaDevolucoesHoje({ devolucoes, cargo, subtitulo = null, somenteConsulta = false, opcoesLocadora }: ColunaDevolucoesHojeProps) {
  const idBase = useId();
  return (
    <section aria-labelledby={`${idBase}-titulo`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-1 border-b border-preto pb-3">
        <h2 id={`${idBase}-titulo`} className="text-titulo-secao text-preto">{MENSAGEM_RESERVAS_PAINEL_DEVOLUCOES_TITULO}</h2>
        {subtitulo !== null && <p className="text-corpo-denso text-texto-secundario">{subtitulo}</p>}
      </div>

      {devolucoes.length === 0 ? (
        <EstadoVazio titulo={MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES} icone="assignment_return" />
      ) : (
        <ul className="flex flex-col">
          {devolucoes.map((item) => {
            const codigo = rotuloCodigoDoItem(item);
            const nomeDaAcao = codigo !== '' ? codigo : item.nomeCliente;
            const idLocacao = idLocacaoParaRegistrarDevolucao(item, cargo);
            const idLocacaoDetalhe = somenteConsulta ? idLocacaoParaVerDetalheDevolucao(item) : null;
            const idIdentificacao = `${idBase}-${chaveDoItem(item)}`;
            return (
              <li key={chaveDoItem(item)} className="flex flex-col gap-3 border-t border-linha py-4 first:border-t-0 first:pt-0">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div id={somenteConsulta ? idIdentificacao : undefined} className="flex min-w-0 flex-col">
                    <span className="break-words text-destaque-linha text-preto">{item.nomeCliente}</span>
                    {codigo !== '' && <span className="text-corpo-denso tabular-nums text-texto-secundario">{codigo}</span>}
                  </div>
                  <div className="shrink-0">
                    <Etiqueta rotulo={rotuloStatusPainel(item.status)} tom={tomSituacaoPainel(item.status)} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <div className="flex min-w-0 flex-col">
                    <span className="break-words font-semibold text-preto">{item.marca}</span>
                    <span className="break-words text-corpo-denso text-texto-secundario">{item.modelo}</span>
                  </div>
                  <div className="flex shrink-0">
                    <Placa placa={formatarPlaca(item.placa)} />
                  </div>
                </div>
                {somenteConsulta && <LinhaLocadoraConsulta crua={item} opcoes={opcoesLocadora} />}
                {somenteConsulta
                  ? idLocacaoDetalhe !== null && (
                      <div className="flex flex-wrap items-center gap-2">
                        <BotaoLink
                          to={generatePath(CAMINHOS.devolucaoLocacao, { locacaoId: String(idLocacaoDetalhe) })}
                          variante="secundario"
                          tamanho="medio"
                          aria-describedby={idIdentificacao}
                        >
                          {SINISTROS_VER_DETALHE}
                        </BotaoLink>
                      </div>
                    )
                  : idLocacao !== null && (
                      <div className="flex flex-wrap items-center gap-2">
                        <BotaoLink
                          to={generatePath(CAMINHOS.devolucaoLocacao, { locacaoId: String(idLocacao) })}
                          variante="secundario"
                          tamanho="medio"
                          aria-label={mensagemReservasPainelAcao(MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO, nomeDaAcao)}
                        >
                          {MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO}
                        </BotaoLink>
                      </div>
                    )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
