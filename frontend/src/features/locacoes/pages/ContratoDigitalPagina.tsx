import { Link, generatePath, useParams } from 'react-router-dom';
import { CabecalhoPaginaBackOffice, ConteudoBackOffice } from '@/components/backoffice';
import { BotaoLink, EstadoErro, Etiqueta } from '@/components/ui';
import { CarregandoPagina } from '@/components/CarregandoPagina';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGEM_AREA_NAO_PERMITIDA, MENSAGEM_REGISTRO_NAO_ENCONTRADO } from '@/lib/mensagens';
import { MENSAGENS_CONTRATO_LOCACAO as M } from '@/lib/mensagensContratoLocacao';
import { MENSAGENS_RETIRADA } from '@/lib/mensagensRetirada';
import { MENSAGENS_VISTORIA } from '@/lib/mensagensVistoria';
import { CAMINHOS } from '@/routes/caminhos';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { ErroApi } from '@/types/api';
import type { ContratoLocacao } from '@/types/contratoLocacao';
import { lerIdLocacao } from '../vistoria/validacaoVistoria';
import { AreaAssinatura } from '../contrato/AreaAssinatura';
import { PapelContrato, EstiloImpressaoContrato } from '../contrato/PapelContrato';
import { CartaoVeiculoContrato, CartoesResumo, TrilhaContrato } from '../contrato/ResumoContrato';
import { ehSemVistoriaEntrada } from '../contrato/regrasContrato';
import { useContratoLocacao } from '../contrato/useContratoLocacao';

/**
 * Emissão e assinatura do contrato digital (protótipo BoContrato.html, P4-FE-03). A página lê o documento do servidor
 * (montado na hora enquanto não há assinatura; a cópia guardada depois dela) e não calcula valor nem texto de cláusula.
 */
export default function ContratoDigitalPagina() {
  const { locacaoId } = useParams<'locacaoId'>();
  const id = lerIdLocacao(locacaoId);
  const consulta = useContratoLocacao(id);
  useTituloDocumento(M.titulo);

  if (id === null) {
    return (
      <ConteudoBackOffice>
        <EstadoErro titulo={M.erroCarregar} mensagem={MENSAGENS_VISTORIA.idInvalido} />
      </ConteudoBackOffice>
    );
  }
  if (consulta.isPending) return <CarregandoPagina />;
  if (consulta.isError) {
    return (
      <ErroContrato
        idLocacao={id}
        erro={consulta.error}
        tentando={consulta.isFetching}
        aoTentarNovamente={() => {
          void consulta.refetch();
        }}
      />
    );
  }
  return <ConteudoContrato key={id} contrato={consulta.data} idLocacao={id} />;
}

interface PropsErroContrato {
  idLocacao: number;
  erro: unknown;
  tentando: boolean;
  aoTentarNovamente: () => void;
}

/** Erros da leitura. 409 sem vistoria de entrada (RP-06) leva ao registro da vistoria; 403 e 404 seguem o protótipo. */
function ErroContrato({ idLocacao, erro, tentando, aoTentarNovamente }: PropsErroContrato) {
  const mensagem = obterMensagemErro(erro);
  const status = erro instanceof ErroApi ? erro.status : 0;

  if (status === 403) {
    return (
      <ConteudoBackOffice>
        <EstadoErro titulo={MENSAGEM_AREA_NAO_PERMITIDA} />
      </ConteudoBackOffice>
    );
  }
  if (status === 404) {
    return (
      <ConteudoBackOffice>
        <EstadoErro titulo={MENSAGEM_REGISTRO_NAO_ENCONTRADO} />
        <BotaoLink to={CAMINHOS.retiradas} variante="secundario" icone="chevron_left">
          {MENSAGENS_RETIRADA.voltarRetiradas}
        </BotaoLink>
      </ConteudoBackOffice>
    );
  }
  if (status === 409 && ehSemVistoriaEntrada(mensagem)) {
    return (
      <ConteudoBackOffice>
        <EstadoErro titulo={M.contratoIndisponivel} mensagem={mensagem} />
        <BotaoLink
          to={generatePath(CAMINHOS.vistoriaLocacao, { locacaoId: String(idLocacao) })}
          icone="fact_check"
        >
          {M.registrarVistoriaEntrada}
        </BotaoLink>
      </ConteudoBackOffice>
    );
  }
  return (
    <ConteudoBackOffice>
      <EstadoErro
        titulo={status === 409 ? undefined : M.erroCarregar}
        mensagem={mensagem}
        aoTentarNovamente={status === 409 ? undefined : aoTentarNovamente}
        rotuloTentarNovamente={M.tentarNovamente}
        tentando={tentando}
      />
    </ConteudoBackOffice>
  );
}

interface PropsConteudoContrato {
  contrato: ContratoLocacao;
  idLocacao: number;
}

function ConteudoContrato({ contrato, idLocacao }: PropsConteudoContrato) {
  const { documento } = contrato;
  const assinado = contrato.situacao === 'ASSINADO';
  // Equipe da plataforma (só consulta): a tela lê o contrato e não coleta a assinatura.
  const { somenteConsulta } = usePermissoes();

  return (
    <ConteudoBackOffice>
      <EstiloImpressaoContrato />

      <nav aria-label={MENSAGENS_RETIRADA.trilhaRotulo} className="flex flex-wrap items-center gap-2 text-corpo-denso text-texto-secundario">
        <Link to={CAMINHOS.locacoes} className="inline-flex min-h-11 items-center hover:text-preto">{MENSAGENS_RETIRADA.trilhaLocacoes}</Link>
        <span aria-hidden="true">/</span>
        <span>{MENSAGENS_RETIRADA.trilhaDespacho}</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page" className="font-semibold text-preto">{M.migalha}</span>
      </nav>

      <CabecalhoPaginaBackOffice
        titulo={M.titulo}
        descricao={M.subtituloComPartes(documento.locatario.nome, documento.locacao.numero)}
        selo={assinado ? <Etiqueta tom="sucesso" rotulo={M.seloAssinado} /> : undefined}
        acoes={<TrilhaContrato contrato={contrato} />}
      />

      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1fr)_theme(spacing.coluna-lateral-backoffice)] lg:gap-10">
        <div className="flex min-w-0 flex-col gap-7">
          <PapelContrato contrato={contrato} />
        </div>
        <div className="flex min-w-0 flex-col gap-7">
          <CartoesResumo documento={documento} />
          <AreaAssinatura contrato={contrato} idLocacao={idLocacao} somenteConsulta={somenteConsulta} />
          <CartaoVeiculoContrato documento={documento} />
        </div>
      </div>
    </ConteudoBackOffice>
  );
}
