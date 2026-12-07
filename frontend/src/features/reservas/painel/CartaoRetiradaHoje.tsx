import { useId } from 'react';
import { generatePath } from 'react-router-dom';
import { BotaoLink, Etiqueta, Icone } from '@/components/ui';
import { LinhaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/LinhaLocadoraConsulta';
import { PlacaMercosul } from '@/features/frota/componentes/PlacaEChassiFrota';
import { acaoDaLinha, ehStatusConhecido } from '@/features/locacoes/retirada/regrasEntradaRetirada';
import { formatarHora, interpretarDataHoraServidor } from '@/lib/formatters';
import {
  MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_IDENTIFICACAO,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_SITUACAO,
  MENSAGEM_RESERVAS_PAINEL_CARTAO_VEICULO,
  MENSAGEM_RESERVAS_PAINEL_SEPARADOR_CODIGO_CPF,
  mensagemReservasPainelAcao,
  mensagemReservasPainelCpf,
} from '@/lib/mensagens';
import { SINISTROS_VER_DETALHE } from '@/lib/mensagensSinistro';
import { CAMINHOS } from '@/routes/caminhos';
import type { CargoFuncionario } from '@/types/enums';
import type { OpcaoLocadoraConsulta } from '@/types/consultaPlataforma';
import type { ItemPainelOperacional } from '@/types/painelOperacional';
import {
  acoesDaRetirada,
  avisoDaVistoria,
  dadosLinhaDoCartao,
  ehEntregue,
  type AcaoRetirada,
} from './regrasPainelReservas';

/** Caminho da tela que cada botão abre, com o id certo (reserva para a retirada; locação para a vistoria e o contrato). */
function caminhoDaAcao(acao: AcaoRetirada): string {
  if (acao.tipo === 'entregar') return generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(acao.id) });
  if (acao.tipo === 'vistoria') return generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(acao.id) });
  return generatePath(CAMINHOS.contratoLocacao, { locacaoId: String(acao.id) });
}

/**
 * Destino do "Ver detalhe" da equipe: a reserva vai para a retirada (tela 16) e a locação já aberta vai para a vistoria
 * (tela 19), a mesma regra de `acaoDaLinha`. Sem id da própria origem, não há link.
 */
function caminhoVerDetalhe(item: ItemPainelOperacional): string | null {
  const acao = acaoDaLinha(item);
  if (acao === null) return null;
  if (acao.tipo === 'retirada') return generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(acao.id) });
  return generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(acao.id) });
}

/** Rótulo, ícone e variante de cada botão (o desenho põe Entregar à direita, em laranja). */
function visualDaAcao(acao: AcaoRetirada): { rotulo: string; icone: string; variante: 'primario' | 'contorno' } {
  if (acao.tipo === 'entregar') return { rotulo: MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR, icone: 'key', variante: 'primario' };
  if (acao.tipo === 'vistoria') return { rotulo: MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA, icone: 'visibility', variante: 'contorno' };
  return { rotulo: MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO, icone: 'print', variante: 'contorno' };
}

export interface CartaoRetiradaHojeProps {
  item: ItemPainelOperacional;
  cargo: CargoFuncionario | null;
  /**
   * Visão da equipe da plataforma (só consulta). Os botões de ação somem e dão lugar ao "Ver detalhe", e a linha
   * "Locadora" aparece. Padrão falso: as locadoras veem o cartão de sempre.
   */
  somenteConsulta?: boolean;
  /** Opções carregadas do filtro (para o nome e a cidade da locadora na linha). Só usado na visão da equipe. */
  opcoesLocadora?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Um item da fila de retiradas: cliente, código da reserva, veículo, placa e situação. A hora só aparece em locação (a
 * reserva guarda só a data). Os botões seguem a origem e o cargo (regrasPainelReservas.acoesDaRetirada). Sem código, o
 * nome acessível dos botões usa o nome do cliente, para não repetir o mesmo nome em linhas diferentes. Na visão da
 * equipe, o único botão é "Ver detalhe", e o link aponta para a célula que identifica a linha.
 */
export function CartaoRetiradaHoje({ item, cargo, somenteConsulta = false, opcoesLocadora }: CartaoRetiradaHojeProps) {
  const idIdentificacao = useId();
  const linha = dadosLinhaDoCartao(item);
  const codigo = linha.codigo;
  const nomeDaAcao = codigo !== '' ? codigo : item.nomeCliente;
  const hora = ehEntregue(item) ? formatarHora(interpretarDataHoraServidor(item.dataHora)) : null;
  const aviso = avisoDaVistoria(item);
  const acoes = acoesDaRetirada(item, cargo);
  const acoesEsquerda = acoes.filter((acao) => acao.tipo !== 'entregar');
  const acoesDireita = acoes.filter((acao) => acao.tipo === 'entregar');
  const caminhoDetalhe = somenteConsulta ? caminhoVerDetalhe(item) : null;
  return (
    <li className="flex flex-col gap-3 rounded-xl bg-branco p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-steel-fundo text-navy">
            <Icone nome="directions_car" tamanho={24} />
          </span>
          <div id={somenteConsulta ? idIdentificacao : undefined} className="flex min-w-0 flex-col">
            <span className="break-words sm:truncate text-titulo-md font-bold text-texto-desenho">{item.nomeCliente}</span>
            {(codigo !== '' || linha.cpf !== null) && (
              // Abaixo de sm, código e CPF em linhas separadas, sem o ponto. A partir de sm, na mesma linha, com o ponto.
              <span className="flex flex-col gap-x-2 text-apoio text-texto-apoio sm:flex-row sm:flex-wrap sm:items-center">
                {codigo !== '' && <span className="text-dado-tabular font-semibold tabular-nums text-navy">{codigo}</span>}
                {linha.separador && (
                  <span aria-hidden="true" className="hidden sm:inline">
                    {MENSAGEM_RESERVAS_PAINEL_SEPARADOR_CODIGO_CPF}
                  </span>
                )}
                {linha.cpf !== null && <span className="whitespace-nowrap tabular-nums">{mensagemReservasPainelCpf(linha.cpf)}</span>}
              </span>
            )}
          </div>
        </div>
        {hora !== null && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-steel-suave px-2.5 py-1 text-corpo-denso font-bold text-texto-desenho">
            <Icone nome="schedule" tamanho={16} />
            {hora}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-lg bg-steel-fundo p-3 sm:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-1 sm:col-span-4">
          <span className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">{MENSAGEM_RESERVAS_PAINEL_CARTAO_VEICULO}</span>
          <span className="break-words text-corpo-denso font-bold text-texto-desenho">{item.marca}</span>
          <span className="break-words text-apoio text-texto-apoio">{item.modelo}</span>
          {item.categoriaVeiculo !== '' && <span className="break-words text-apoio text-texto-apoio">{item.categoriaVeiculo}</span>}
        </div>
        <div className="flex min-w-0 flex-col gap-1 sm:col-span-3">
          <span className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">{MENSAGEM_RESERVAS_PAINEL_CARTAO_IDENTIFICACAO}</span>
          <div>
            <PlacaMercosul placa={item.placa} />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1 sm:col-span-5">
          <span className="text-micro font-semibold uppercase tracking-wider text-texto-apoio">{MENSAGEM_RESERVAS_PAINEL_CARTAO_SITUACAO}</span>
          <span>
            {ehStatusConhecido(item.status) ? (
              <Etiqueta status={item.status} />
            ) : (
              <Etiqueta rotulo={item.status} tom="neutro" />
            )}
          </span>
        </div>
        {somenteConsulta && (
          <div className="sm:col-span-12">
            <LinhaLocadoraConsulta crua={item} opcoes={opcoesLocadora} />
          </div>
        )}
      </div>

      {aviso !== null && (
        <div className="flex items-center gap-2 rounded bg-steel-suave p-2.5 text-apoio text-texto-desenho">
          <Icone nome={aviso.icone} tamanho={18} className={aviso.alerta ? 'text-frota-oficina' : 'text-orange'} />
          <span>{aviso.texto}</span>
        </div>
      )}

      {somenteConsulta
        ? caminhoDetalhe !== null && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <BotaoLink to={caminhoDetalhe} variante="contorno" tamanho="pequeno" icone="visibility" aria-describedby={idIdentificacao}>
                {SINISTROS_VER_DETALHE}
              </BotaoLink>
            </div>
          )
        : acoes.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {acoesEsquerda.map((acao) => (
                  <BotaoLink
                    key={`${acao.tipo}-${acao.id}`}
                    to={caminhoDaAcao(acao)}
                    variante={visualDaAcao(acao).variante}
                    tamanho="pequeno"
                    icone={visualDaAcao(acao).icone}
                    aria-label={mensagemReservasPainelAcao(visualDaAcao(acao).rotulo, nomeDaAcao)}
                  >
                    {visualDaAcao(acao).rotulo}
                  </BotaoLink>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                {acoesDireita.map((acao) => (
                  <BotaoLink
                    key={`${acao.tipo}-${acao.id}`}
                    to={caminhoDaAcao(acao)}
                    variante={visualDaAcao(acao).variante}
                    tamanho="pequeno"
                    icone={visualDaAcao(acao).icone}
                    aria-label={mensagemReservasPainelAcao(visualDaAcao(acao).rotulo, nomeDaAcao)}
                  >
                    {visualDaAcao(acao).rotulo}
                  </BotaoLink>
                ))}
              </div>
            </div>
          )}
    </li>
  );
}
