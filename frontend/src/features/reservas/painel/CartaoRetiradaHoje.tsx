import { useId } from 'react';
import { generatePath } from 'react-router-dom';
import { BotaoLink, Etiqueta, Icone, Placa } from '@/components/ui';
import { LinhaLocadoraConsulta } from '@/features/consulta-plataforma/componentes/LinhaLocadoraConsulta';
import { acaoDaLinha } from '@/features/locacoes/retirada/regrasEntradaRetirada';
import { formatarHora, formatarPlaca, interpretarDataHoraServidor } from '@/lib/formatters';
import {
  MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR,
  MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA,
  MENSAGEM_RESERVAS_PAINEL_ENTREGUE_HOJE,
  MENSAGEM_RESERVAS_PAINEL_SEPARADOR_CODIGO_CPF,
  mensagemReservasPainelAcao,
  mensagemReservasPainelCpf,
  mensagemReservasPainelEntregueAs,
} from '@/lib/mensagensPainelReservas';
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
  rotuloReservaNaFila,
  tomSituacaoPainel,
  type AcaoRetirada,
} from './regrasPainelReservas';

/** Caminho da tela que cada botão abre, com o id certo (reserva para a retirada; locação para a vistoria e o contrato). */
function caminhoDaAcao(acao: AcaoRetirada): string {
  if (acao.tipo === 'entregar') return generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(acao.id) });
  if (acao.tipo === 'vistoria') return generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(acao.id) });
  return generatePath(CAMINHOS.contratoLocacao, { locacaoId: String(acao.id) });
}

/**
 * Destino do "Ver detalhe" da equipe: a reserva vai para a retirada e a locação já aberta vai para a vistoria, a mesma regra
 * de `acaoDaLinha`. Sem id da própria origem, não há link.
 */
function caminhoVerDetalhe(item: ItemPainelOperacional): string | null {
  const acao = acaoDaLinha(item);
  if (acao === null) return null;
  if (acao.tipo === 'retirada') return generatePath(CAMINHOS.retiradaVeiculo, { reservaId: String(acao.id) });
  return generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(acao.id) });
}

/** Rótulo e variante de cada botão: "Entregar veículo" é o principal; os outros, contornados. */
function visualDaAcao(acao: AcaoRetirada): { rotulo: string; variante: 'primario' | 'secundario' } {
  if (acao.tipo === 'entregar') return { rotulo: MENSAGEM_RESERVAS_PAINEL_BOTAO_ENTREGAR, variante: 'primario' };
  if (acao.tipo === 'vistoria') return { rotulo: MENSAGEM_RESERVAS_PAINEL_BOTAO_VISTORIA, variante: 'secundario' };
  return { rotulo: MENSAGEM_RESERVAS_PAINEL_BOTAO_CONTRATO, variante: 'secundario' };
}

/** Selo da linha: o aviso da vistoria para locação de hoje; a situação da reserva para a que ainda não virou locação. */
function seloDaLinha(item: ItemPainelOperacional) {
  if (!ehEntregue(item)) return <Etiqueta rotulo={rotuloReservaNaFila(item.status)} tom={tomSituacaoPainel(item.status)} />;
  const aviso = avisoDaVistoria(item);
  if (aviso === null) return <Etiqueta rotulo={MENSAGEM_RESERVAS_PAINEL_ENTREGUE_HOJE} tom="sucesso" />;
  // Aviso da vistoria de entrada: alerta quando pendente, confirmação quando registrada (ícone e cor juntos).
  return (
    <span className={`inline-flex items-center gap-1.5 text-corpo-denso font-semibold ${aviso.alerta ? 'text-situacao-pendente-texto' : 'text-situacao-disponivel-texto'}`}>
      <Icone nome={aviso.alerta ? 'warning' : 'verified'} tamanho={16} />
      <span>{aviso.texto}</span>
    </span>
  );
}

export interface CartaoRetiradaHojeProps {
  item: ItemPainelOperacional;
  cargo: CargoFuncionario | null;
  /**
   * Visão da equipe da plataforma (só consulta). Os botões de ação somem e dão lugar ao "Ver detalhe", e a linha
   * "Locadora" aparece. Padrão falso: as locadoras veem a linha de sempre.
   */
  somenteConsulta?: boolean;
  /** Opções carregadas do filtro (para o nome e a cidade da locadora na linha). Só usado na visão da equipe. */
  opcoesLocadora?: readonly OpcaoLocadoraConsulta[];
}

/**
 * Uma linha da fila de retiradas (protótipo BoReservas, bloco `.q`): cliente, código e CPF, o selo, o veículo com a placa e
 * os botões. A hora só aparece em locação (a reserva guarda só a data). Os botões seguem a origem e o cargo
 * (regrasPainelReservas.acoesDaRetirada). Sem código, o nome acessível dos botões usa o nome do cliente. Na visão da equipe,
 * o único botão é "Ver detalhe", e o link aponta para o bloco que identifica a linha.
 */
export function CartaoRetiradaHoje({ item, cargo, somenteConsulta = false, opcoesLocadora }: CartaoRetiradaHojeProps) {
  const idIdentificacao = useId();
  const linha = dadosLinhaDoCartao(item);
  const codigo = linha.codigo;
  const nomeDaAcao = codigo !== '' ? codigo : item.nomeCliente;
  const hora = ehEntregue(item) ? formatarHora(interpretarDataHoraServidor(item.dataHora)) : null;
  const acoes = acoesDaRetirada(item, cargo);
  const caminhoDetalhe = somenteConsulta ? caminhoVerDetalhe(item) : null;
  return (
    <li className="flex flex-col gap-3 border-t border-linha py-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div id={somenteConsulta ? idIdentificacao : undefined} className="flex min-w-0 flex-col">
          <span className="break-words text-destaque-linha text-preto">{item.nomeCliente}</span>
          {(codigo !== '' || linha.cpf !== null) && (
            // Abaixo de sm, código e CPF em linhas separadas, sem a vírgula. A partir de sm, na mesma linha, com a vírgula.
            <span className="flex flex-col gap-x-1 text-corpo-denso text-texto-secundario sm:flex-row sm:flex-wrap sm:items-center">
              {codigo !== '' && <span className="tabular-nums">{codigo}</span>}
              {linha.separador && (
                <span aria-hidden="true" className="hidden sm:inline">
                  {MENSAGEM_RESERVAS_PAINEL_SEPARADOR_CODIGO_CPF}
                </span>
              )}
              {linha.cpf !== null && <span className="whitespace-nowrap tabular-nums">{mensagemReservasPainelCpf(linha.cpf)}</span>}
            </span>
          )}
          {hora !== null && <span className="text-corpo-denso text-texto-secundario">{mensagemReservasPainelEntregueAs(hora)}</span>}
        </div>
        <div className="shrink-0">{seloDaLinha(item)}</div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col">
          <span className="break-words font-semibold text-preto">{item.marca}</span>
          <span className="break-words text-corpo-denso text-texto-secundario">{item.modelo}</span>
          {item.categoriaVeiculo !== '' && <span className="break-words text-corpo-denso text-texto-secundario">{item.categoriaVeiculo}</span>}
        </div>
        <div className="flex shrink-0">
          <Placa placa={formatarPlaca(item.placa)} />
        </div>
      </div>

      {somenteConsulta && <LinhaLocadoraConsulta crua={item} opcoes={opcoesLocadora} />}

      {somenteConsulta
        ? caminhoDetalhe !== null && (
            <div className="flex flex-wrap items-center gap-2">
              <BotaoLink to={caminhoDetalhe} variante="secundario" tamanho="medio" aria-describedby={idIdentificacao}>
                {SINISTROS_VER_DETALHE}
              </BotaoLink>
            </div>
          )
        : acoes.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {acoes.map((acao) => (
                <BotaoLink
                  key={`${acao.tipo}-${acao.id}`}
                  to={caminhoDaAcao(acao)}
                  variante={visualDaAcao(acao).variante}
                  tamanho="medio"
                  aria-label={mensagemReservasPainelAcao(visualDaAcao(acao).rotulo, nomeDaAcao)}
                >
                  {visualDaAcao(acao).rotulo}
                </BotaoLink>
              ))}
            </div>
          )}
    </li>
  );
}
