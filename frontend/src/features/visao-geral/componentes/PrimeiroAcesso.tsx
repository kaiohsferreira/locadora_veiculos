import { BotaoLink, Icone } from '@/components/ui';
import {
  MENSAGEM_PAINEL_BOTAO_CADASTRAR_PASSO,
  MENSAGEM_PAINEL_CONFIGURACAO_INICIAL,
  MENSAGEM_PAINEL_PASSO_CONCLUIDO,
  MENSAGEM_PAINEL_PASSO_PROXIMO,
  MENSAGEM_PAINEL_PRIMEIROS_PASSOS,
  MENSAGEM_PAINEL_PRIMEIROS_PASSOS_DESCRICAO,
  MENSAGEM_PAINEL_PROGRESSO_ATIVACAO,
  mensagemPainelBoasVindas,
  mensagemPainelEtapaEmAndamento,
  mensagemPainelFaltamPassos,
  mensagemPainelProgresso,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { podeCadastrarEditarVeiculo } from '@/features/frota/permissoes';
import { etapaEmAndamento, type PassoAtivacao, type ProgressoAtivacao } from '@/features/visao-geral/primeirosPassos';

export interface FaixaBoasVindasProps {
  nomeLocadora: string | undefined;
  progresso: ProgressoAtivacao;
}

/** Faixa preta de boas-vindas com o nome da locadora e o progresso da ativação (desenho da tela 40). */
export function FaixaBoasVindas({ nomeLocadora, progresso }: FaixaBoasVindasProps) {
  return (
    <section
      aria-labelledby="titulo-boas-vindas"
      className="flex flex-col gap-6 rounded-painel bg-preto p-6 text-sobre-preto md:flex-row md:items-center md:justify-between"
    >
      <div className="flex min-w-0 max-w-2xl flex-col gap-2">
        <span className="inline-flex w-fit items-center gap-2 rounded-pilula bg-preto-superficie px-3 py-1 text-corpo-denso font-semibold text-sobre-preto-rotulo">
          <span className="h-1.5 w-1.5 rounded-pilula bg-acento" aria-hidden="true" />
          {MENSAGEM_PAINEL_CONFIGURACAO_INICIAL}
        </span>
        <h1 id="titulo-boas-vindas" className="text-titulo-pagina largura-125 text-sobre-preto">
          {mensagemPainelBoasVindas(nomeLocadora)}
        </h1>
        <p className="text-apoio-faixa text-sobre-preto-secundario">{mensagemPainelFaltamPassos(progresso.restantes)}</p>
      </div>

      <div className="flex w-full min-w-0 flex-col gap-2 rounded-controle bg-preto-superficie p-4 md:w-auto md:min-w-[240px]">
        <div className="flex items-center justify-between gap-2 text-corpo-denso font-semibold">
          <span className="text-sobre-preto-apagado">{MENSAGEM_PAINEL_PROGRESSO_ATIVACAO}</span>
          <span className="text-sobre-preto">{mensagemPainelProgresso(progresso.concluidos, progresso.total)}</span>
        </div>
        <progress
          aria-label={MENSAGEM_PAINEL_PROGRESSO_ATIVACAO}
          max={progresso.total}
          value={progresso.concluidos}
          className="h-2.5 w-full appearance-none overflow-hidden rounded-pilula border-0 bg-preto-borda [&::-moz-progress-bar]:bg-acento [&::-webkit-progress-bar]:rounded-pilula [&::-webkit-progress-bar]:bg-preto-borda [&::-webkit-progress-value]:rounded-pilula [&::-webkit-progress-value]:bg-acento"
        />
      </div>
    </section>
  );
}

export interface PrimeirosPassosProps {
  passos: readonly PassoAtivacao[];
}

/**
 * Bloco "Primeiros passos" com os dois passos e o botão do próximo (cadastro do veículo). O botão só aparece para quem
 * pode cadastrar veículo (Z8); para os outros cargos o passo continua na tela, marcado como próximo, sem botão.
 */
export function PrimeirosPassos({ passos }: PrimeirosPassosProps) {
  const { cargo, somenteConsulta } = usePermissoes();
  const podeCadastrar = podeCadastrarEditarVeiculo(cargo, somenteConsulta);
  const etapa = etapaEmAndamento(passos);
  return (
    <section aria-labelledby="titulo-primeiros-passos" className="flex flex-col gap-4 border-t border-linha pt-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h2 id="titulo-primeiros-passos" className="text-titulo-secao text-preto">
            {MENSAGEM_PAINEL_PRIMEIROS_PASSOS}
          </h2>
          <p className="mt-1 text-corpo-denso text-texto-secundario">{MENSAGEM_PAINEL_PRIMEIROS_PASSOS_DESCRICAO}</p>
        </div>
        <span className="rounded-pilula bg-cinza-medio px-2.5 py-0.5 text-corpo-denso font-semibold text-texto-secundario">
          {mensagemPainelEtapaEmAndamento(etapa)}
        </span>
      </div>

      <ol className="grid gap-4 md:grid-cols-2">
        {passos.map((passo) => (
          <PassoItem key={passo.id} passo={passo} podeCadastrar={podeCadastrar} />
        ))}
      </ol>
    </section>
  );
}

interface PassoItemProps {
  passo: PassoAtivacao;
  /** Mostra o botão de ação do próximo passo (cadastro do veículo). Só com permissão (Z8). */
  podeCadastrar: boolean;
}

/** Um passo: número, situação, título, descrição e, no próximo passo, o botão de ação (quando pode cadastrar). */
function PassoItem({ passo, podeCadastrar }: PassoItemProps) {
  const concluido = passo.situacao === 'concluido';
  return (
    <li
      className={`flex flex-col justify-between gap-4 rounded-painel p-5 ${
        concluido ? 'bg-cinza-claro' : 'border-2 border-preto bg-branco'
      }`}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-pilula text-corpo-denso font-semibold ${
              concluido ? 'border border-linha bg-branco text-preto' : 'bg-preto text-branco'
            }`}
          >
            {passo.numero}
          </span>
          {concluido ? (
            <span className="inline-flex items-center gap-1 text-corpo-denso font-semibold text-situacao-disponivel-texto">
              <Icone nome="check_circle" tamanho={16} preenchido />
              {MENSAGEM_PAINEL_PASSO_CONCLUIDO}
            </span>
          ) : (
            <span className="rounded-pilula bg-situacao-pendente-fundo px-2.5 py-0.5 text-corpo-denso font-semibold text-situacao-pendente-texto">
              {MENSAGEM_PAINEL_PASSO_PROXIMO}
            </span>
          )}
        </div>
        <h3 className="text-subtitulo text-preto">{passo.titulo}</h3>
        <p className="text-corpo-denso text-texto-secundario">{passo.descricao}</p>
      </div>
      {!concluido && podeCadastrar && (
        <BotaoLink to={CAMINHOS.frotaNovoVeiculo} larguraTotal icone="add">
          {MENSAGEM_PAINEL_BOTAO_CADASTRAR_PASSO}
        </BotaoLink>
      )}
    </li>
  );
}
