import { useId } from 'react';
import { generatePath } from 'react-router-dom';
import { BotaoLink, EstadoVazio, Etiqueta } from '@/components/ui';
import { LinhaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/LinhaLocadoraConsulta';
import { PlacaMercosul } from '@/features/frota/componentes/PlacaEChassiFrota';
import { ehStatusConhecido } from '@/features/locacoes/retirada/regrasEntradaRetirada';
import {
  MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO,
  MENSAGEM_RESERVAS_PAINEL_DEVOLUCOES_TITULO,
  MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES,
  mensagemReservasPainelAcao,
} from '@/lib/mensagens';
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
} from './regrasPainelReservas';

export interface ColunaDevolucoesHojeProps {
  /** Devoluções do dia já filtradas para as de locação (devolucoesDeLocacao). */
  devolucoes: readonly ItemPainelOperacional[];
  cargo: CargoFuncionario | null;
  /**
   * Visão da equipe da plataforma (só consulta). "Registrar devolução" dá lugar a "Ver detalhe" (tela 06, em leitura), e
   * cada item mostra a linha "Locadora". Padrão falso: as locadoras veem a coluna de sempre.
   */
  somenteConsulta?: boolean;
  /** Opções carregadas do filtro (nome e cidade da locadora na linha). Só usado na visão da equipe. */
  opcoesLocadora?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Lista das devoluções previstas para hoje, no lugar do checklist do desenho (desvio aprovado pelo Kaio). O título fica
 * fora do cartão branco, como no desenho. O botão "Registrar devolução" aparece só para quem pode encerrar locação. Na
 * visão da equipe, o botão vira "Ver detalhe" (aria-describedby aponta para a identificação do item).
 */
export function ColunaDevolucoesHoje({ devolucoes, cargo, somenteConsulta = false, opcoesLocadora }: ColunaDevolucoesHojeProps) {
  const idBase = useId();
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 rounded-full bg-navy" aria-hidden="true" />
        <h2 className="text-nome-veiculo text-texto-desenho">{MENSAGEM_RESERVAS_PAINEL_DEVOLUCOES_TITULO}</h2>
      </div>

      <div className="flex flex-col rounded-xl bg-branco p-4 shadow-sm">
        {devolucoes.length === 0 ? (
          <EstadoVazio titulo={MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES} icone="assignment_return" />
        ) : (
          <ul className="flex flex-col gap-3">
            {devolucoes.map((item) => {
              const codigo = rotuloCodigoDoItem(item);
              const nomeDaAcao = codigo !== '' ? codigo : item.nomeCliente;
              const idLocacao = idLocacaoParaRegistrarDevolucao(item, cargo);
              const idLocacaoDetalhe = somenteConsulta ? idLocacaoParaVerDetalheDevolucao(item) : null;
              const idIdentificacao = `${idBase}-${chaveDoItem(item)}`;
              return (
                <li key={chaveDoItem(item)} className="flex flex-col gap-2 rounded-lg bg-steel-fundo p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div id={somenteConsulta ? idIdentificacao : undefined} className="flex min-w-0 flex-col">
                      <span className="break-words sm:truncate text-corpo-denso font-semibold text-texto-desenho">{item.nomeCliente}</span>
                      {codigo !== '' && <span className="text-legenda tabular-nums text-texto-apoio">{codigo}</span>}
                    </div>
                    {ehStatusConhecido(item.status) ? (
                      <Etiqueta status={item.status} />
                    ) : (
                      <Etiqueta rotulo={item.status} tom="neutro" />
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="break-words text-corpo-denso font-bold text-texto-desenho">{item.marca}</span>
                      <span className="break-words text-apoio text-texto-apoio">{item.modelo}</span>
                    </div>
                    {/* A placa não encolhe nesta linha: o overflow-hidden dela cortava o fim do texto quando a linha apertava. O envoltório é caixa flex para a placa (inline-flex) não cair numa linha de texto, o que deixava o cartão mais alto. */}
                    <div className="flex shrink-0">
                      <PlacaMercosul placa={item.placa} />
                    </div>
                  </div>
                  {somenteConsulta && <LinhaLocadoraConsulta crua={item} opcoes={opcoesLocadora} />}
                  {somenteConsulta
                    ? idLocacaoDetalhe !== null && (
                        <div className="flex justify-end">
                          <BotaoLink
                            to={generatePath(CAMINHOS.devolucaoLocacao, { locacaoId: String(idLocacaoDetalhe) })}
                            variante="contorno"
                            tamanho="pequeno"
                            icone="visibility"
                            aria-describedby={idIdentificacao}
                          >
                            {SINISTROS_VER_DETALHE}
                          </BotaoLink>
                        </div>
                      )
                    : idLocacao !== null && (
                        <div className="flex justify-end">
                          <BotaoLink
                            to={generatePath(CAMINHOS.devolucaoLocacao, { locacaoId: String(idLocacao) })}
                            variante="contorno"
                            tamanho="pequeno"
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
      </div>
    </section>
  );
}
