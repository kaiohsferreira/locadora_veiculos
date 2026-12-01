import { generatePath } from 'react-router-dom';
import { BotaoLink, EstadoVazio, Etiqueta } from '@/components/ui';
import { PlacaMercosul } from '@/features/frota/componentes/PlacaEChassiFrota';
import { ehStatusConhecido } from '@/features/locacoes/retirada/regrasEntradaRetirada';
import {
  MENSAGEM_RESERVAS_PAINEL_BOTAO_REGISTRAR_DEVOLUCAO,
  MENSAGEM_RESERVAS_PAINEL_DEVOLUCOES_TITULO,
  MENSAGEM_RESERVAS_PAINEL_VAZIO_DEVOLUCOES,
  mensagemReservasPainelAcao,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';
import type { ItemPainelOperacional } from '@/types/painelOperacional';
import { chaveDoItem, idLocacaoParaRegistrarDevolucao, rotuloCodigoDoItem } from './regrasPainelReservas';

export interface ColunaDevolucoesHojeProps {
  /** Devoluções do dia já filtradas para as de locação (devolucoesDeLocacao). */
  devolucoes: readonly ItemPainelOperacional[];
  cargo: CargoFuncionario | null;
}

/**
 * Lista das devoluções previstas para hoje, no lugar do checklist do desenho (desvio aprovado pelo Kaio). O título fica
 * fora do cartão branco, como no desenho. O botão "Registrar devolução" aparece só para quem pode encerrar locação.
 */
export function ColunaDevolucoesHoje({ devolucoes, cargo }: ColunaDevolucoesHojeProps) {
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
              return (
                <li key={chaveDoItem(item)} className="flex flex-col gap-2 rounded-lg bg-steel-fundo p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-corpo-denso font-semibold text-texto-desenho">{item.nomeCliente}</span>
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
                    <PlacaMercosul placa={item.placa} />
                  </div>
                  {idLocacao !== null && (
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
