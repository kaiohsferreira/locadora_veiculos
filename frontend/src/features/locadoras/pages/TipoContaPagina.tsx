import type { ReactNode } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { BotaoLink, Icone } from '@/components/ui';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import {
  MENSAGEM_CADASTRO_LINK_LOGIN,
  MENSAGEM_LOCADORA_ETIQUETA_PESSOA_FISICA,
  MENSAGEM_LOCADORA_ETIQUETA_PESSOA_JURIDICA,
  MENSAGEM_LOCADORA_JA_POSSUI_CADASTRO_TIPO,
  MENSAGEM_LOCADORA_PF_BOTAO,
  MENSAGEM_LOCADORA_PF_TEXTO,
  MENSAGEM_LOCADORA_PF_TITULO,
  MENSAGEM_LOCADORA_PF_VANTAGEM_1,
  MENSAGEM_LOCADORA_PF_VANTAGEM_2,
  MENSAGEM_LOCADORA_PF_VANTAGEM_3,
  MENSAGEM_LOCADORA_PJ_BOTAO,
  MENSAGEM_LOCADORA_PJ_TEXTO,
  MENSAGEM_LOCADORA_PJ_TITULO,
  MENSAGEM_LOCADORA_PJ_VANTAGEM_1,
  MENSAGEM_LOCADORA_PJ_VANTAGEM_2,
  MENSAGEM_LOCADORA_PJ_VANTAGEM_3,
  MENSAGEM_LOCADORA_SUBTITULO_TIPO_CONTA,
  MENSAGEM_LOCADORA_TITULO_TIPO_CONTA,
  MENSAGEM_LOCADORA_TITULO_TIPO_CONTA_PAGINA,
} from '@/lib/mensagens';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { CAMINHOS } from '@/routes/caminhos';

/** Classes do botão de ação dos dois cartões: o tamanho `garagem` do Botao já dá 52 px de altura e 17 px de texto. */
const CLASSES_BOTAO_ACAO = 'self-start';

/** Título de cada metade: token `titulo-metade` (24 a 32 px) com a largura 125 do desenho. */
const CLASSES_TITULO_METADE = 'largura-125 text-titulo-metade';

interface MetadeTipoContaProps {
  /** Id fixo do título da metade (para `aria-labelledby`). Ex.: "tipo-conta-pf". */
  id: string;
  /** Rótulo do tipo de pessoa, acima do título (ex.: "Pessoa física"). */
  etiqueta: string;
  titulo: string;
  texto: string;
  vantagens: readonly string[];
  /** Metade escura (locadora): fundo preto e texto claro. Padrão: metade branca. */
  escura?: boolean;
  /** Ação do fim da metade (botão ou link), já montada pela página. */
  acao: ReactNode;
}

/**
 * Metade de um tipo de conta (`.half` do protótipo): rótulo, título, texto, vantagens e a ação. A metade escura é a
 * da locadora. Em tela estreita, as duas metades empilham (a quebra de linha vem do pai).
 */
function MetadeTipoConta({ id, etiqueta, titulo, texto, vantagens, escura = false, acao }: MetadeTipoContaProps) {
  const classeEtiqueta = escura ? 'text-sobre-preto-secundario' : 'text-texto-secundario';
  const classeTexto = escura ? 'text-sobre-preto-secundario' : 'text-texto-apoio-escuro';
  const classeIcone = escura ? 'text-branco' : 'text-preto';
  return (
    <section
      aria-labelledby={id}
      className={`flex min-w-0 flex-[1_1_460px] flex-col gap-[22px] px-[clamp(20px,5vw,72px)] pb-[clamp(28px,4vw,56px)] pt-[clamp(28px,4vw,56px)] ${escura ? 'bg-preto text-branco' : 'bg-branco text-preto'}`}
    >
      <div className="flex flex-col gap-1">
        <p className={`font-semibold ${classeEtiqueta}`}>{etiqueta}</p>
        <h2 id={id} className={`${CLASSES_TITULO_METADE} ${escura ? 'text-branco' : 'text-preto'}`}>
          {titulo}
        </h2>
      </div>
      <p className={`max-w-[46ch] text-corpo ${classeTexto}`}>{texto}</p>
      <ul className="flex flex-col gap-2.5">
        {vantagens.map((vantagem) => (
          <li key={vantagem} className="flex items-start gap-2.5 text-corpo">
            <Icone nome="check" tamanho={20} preenchido={false} className={`mt-0.5 ${classeIcone}`} />
            <span>{vantagem}</span>
          </li>
        ))}
      </ul>
      {acao}
    </section>
  );
}

/**
 * P10-FE-01 · Tipo de conta (tela 35, rota /cadastro). Duas escolhas, cada uma numa metade da página: conta de cliente
 * (cadastro do cliente) ou locadora (etapa 1 da locadora). Sem trilha de navegação e sem selo. Sem as imagens do
 * protótipo: o pé de cada metade tem uma foto, e essa imagem não foi aprovada para o repositório, então fica de fora.
 * Os textos seguem o protótipo; os que prometiam o que o sistema não faz foram ajustados antes (ver relatório).
 */
export default function TipoContaPagina() {
  useTituloDocumento(MENSAGEM_LOCADORA_TITULO_TIPO_CONTA);
  const { autenticado } = useAutenticacao();

  // Quem já tem sessão não precisa escolher tipo de conta.
  if (autenticado) {
    return <Navigate to={CAMINHOS.inicio} replace />;
  }

  // Altura mínima: a tela inteira menos o cabeçalho público (72 px, medido a 1440 x 900) e a menor altura do rodapé
  // (105 px, medida no mesmo teste). Assim as metades vão até o rodapé. Se o rodapé quebrar linha em tela estreita,
  // a página só rola um pouco mais, sem faixa branca.
  return (
    <div className="flex min-h-[calc(100dvh-177px)] w-full flex-col">
      <div className="mx-auto w-full max-w-[1440px] px-[clamp(20px,5vw,72px)] pb-7 pt-9">
        <h1 className="largura-125 text-titulo-pagina text-preto">{MENSAGEM_LOCADORA_TITULO_TIPO_CONTA_PAGINA}</h1>
        <p className="mt-2 text-corpo text-texto-secundario">{MENSAGEM_LOCADORA_SUBTITULO_TIPO_CONTA}</p>
      </div>

      <div className="flex flex-1 flex-wrap border-t border-linha">
        <MetadeTipoConta
          id="tipo-conta-pf"
          etiqueta={MENSAGEM_LOCADORA_ETIQUETA_PESSOA_FISICA}
          titulo={MENSAGEM_LOCADORA_PF_TITULO}
          texto={MENSAGEM_LOCADORA_PF_TEXTO}
          vantagens={[MENSAGEM_LOCADORA_PF_VANTAGEM_1, MENSAGEM_LOCADORA_PF_VANTAGEM_2, MENSAGEM_LOCADORA_PF_VANTAGEM_3]}
          acao={
            <BotaoLink to={CAMINHOS.cadastroDadosPessoais} variante="primario" tamanho="garagem" className={CLASSES_BOTAO_ACAO}>
              {MENSAGEM_LOCADORA_PF_BOTAO}
            </BotaoLink>
          }
        />

        <MetadeTipoConta
          id="tipo-conta-pj"
          escura
          etiqueta={MENSAGEM_LOCADORA_ETIQUETA_PESSOA_JURIDICA}
          titulo={MENSAGEM_LOCADORA_PJ_TITULO}
          texto={MENSAGEM_LOCADORA_PJ_TEXTO}
          vantagens={[MENSAGEM_LOCADORA_PJ_VANTAGEM_1, MENSAGEM_LOCADORA_PJ_VANTAGEM_2, MENSAGEM_LOCADORA_PJ_VANTAGEM_3]}
          acao={
            <BotaoLink
              to={CAMINHOS.cadastroLocadoraEmpresa}
              variante="sobrePretoCheio"
              tamanho="garagem"
              className={CLASSES_BOTAO_ACAO}
            >
              {MENSAGEM_LOCADORA_PJ_BOTAO}
            </BotaoLink>
          }
        />
      </div>

      <p className="mx-auto w-full max-w-[1440px] px-[clamp(20px,5vw,72px)] py-[18px] text-corpo text-texto-secundario">
        {MENSAGEM_LOCADORA_JA_POSSUI_CADASTRO_TIPO}{' '}
        <Link
          to={CAMINHOS.entrar}
          className="inline-flex min-h-11 items-center rounded-miudo font-semibold text-preto underline underline-offset-[3px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-acento"
        >
          {MENSAGEM_CADASTRO_LINK_LOGIN}
        </Link>
      </p>
    </div>
  );
}
