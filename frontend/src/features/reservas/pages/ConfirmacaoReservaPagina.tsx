import { useLocation, useParams } from 'react-router-dom';
import { BotaoLink, Esqueleto, EstadoErro } from '@/components/ui';
import { useAoFalharFotoCapa } from '@/features/area-cliente/hooks/useAoFalharFotoCapa';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { MENSAGENS_CONFIRMACAO_RESERVA as texto } from '@/lib/mensagensConfirmacaoReserva';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import { VoucherReserva } from '../confirmacao/VoucherReserva';
import { lerCodigoDoEstado } from '../confirmacao/regrasConfirmacao';
import { useReserva } from '../hooks/useReserva';

const MAIOR_ID_RESERVA = 2_147_483_647;

export default function ConfirmacaoReservaPagina() {
  const { reservaId = '' } = useParams<'reservaId'>();
  const { autenticado, usuario } = useAutenticacao();
  const localizacao = useLocation();
  const id = Number(reservaId);
  const idValido = /^\d+$/.test(reservaId) && id >= 1 && id <= MAIOR_ID_RESERVA;
  // Código que o checkout recebeu no 201, levado pelo estado da navegação: aparece se a consulta falhar.
  const codigoRecebido = lerCodigoDoEstado(localizacao.state);
  const nomeCondutor = usuario?.nome.trim() || null;
  useTituloDocumento(texto.titulo);

  let conteudo;
  if (!idValido) conteudo = <FalhaConfirmacao tituloErro={texto.ausente} />;
  else if (!autenticado) conteudo = <FalhaConfirmacao tituloErro={texto.acessoIndisponivel} />;
  else conteudo = <ConsultaConfirmacao key={id} id={id} codigoRecebido={codigoRecebido} nomeCondutor={nomeCondutor} />;

  return (
    <div className="bg-branco">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-7 px-[clamp(20px,5vw,72px)] pb-[88px] pt-9">
        {conteudo}
      </div>
    </div>
  );
}

interface ConsultaConfirmacaoProps {
  id: number;
  codigoRecebido: string | null;
  nomeCondutor: string | null;
}

function ConsultaConfirmacao({ id, codigoRecebido, nomeCondutor }: ConsultaConfirmacaoProps) {
  const consulta = useReserva(id);
  const consultarNovamente = () => void consulta.refetch();
  const aoFalharFoto = useAoFalharFotoCapa(consultarNovamente);

  if (consulta.isError) {
    const status = consulta.error instanceof ErroApi ? consulta.error.status : 0;
    if (status === 404) return <FalhaConfirmacao tituloErro={texto.ausente} />;
    if (status === 401 || status === 403) return <FalhaConfirmacao tituloErro={texto.acessoIndisponivel} />;

    return (
      <FalhaConfirmacao
        tituloErro={texto.erro}
        aoTentarNovamente={consultarNovamente}
        tentando={consulta.fetchStatus !== 'idle'}
        codigo={codigoRecebido}
      />
    );
  }

  if (consulta.isSuccess && consulta.isFetchedAfterMount) {
    return <VoucherReserva reserva={consulta.data} nomeCondutor={nomeCondutor} aoFalharFoto={aoFalharFoto} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="largura-125 text-titulo-pagina text-preto">{texto.titulo}</h1>
      <output className="block text-corpo-denso text-texto-secundario">
        {consulta.fetchStatus === 'paused' ? texto.aguardandoConexao : texto.carregando}
      </output>
      <Esqueleto className="h-56 w-full" />
    </div>
  );
}

interface FalhaConfirmacaoProps {
  tituloErro: string;
  aoTentarNovamente?: () => void;
  tentando?: boolean;
  /** Código recebido do checkout (estado da navegação), ou nulo quando não veio. */
  codigo?: string | null;
}

function FalhaConfirmacao({ tituloErro, aoTentarNovamente, tentando, codigo }: FalhaConfirmacaoProps) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="largura-125 text-titulo-pagina text-preto">{texto.titulo}</h1>
      <EstadoErro titulo={tituloErro} aoTentarNovamente={aoTentarNovamente} tentando={tentando} />
      {codigo && (
        <p className="text-apoio-leitura text-preto">
          <span className="text-texto-secundario">{texto.codigo}: </span>
          <code className="break-all font-sans font-bold">{codigo}</code>
        </p>
      )}
      <BotaoLink to={CAMINHOS.minhasReservas} variante="fantasma" icone="arrow_back">
        {texto.minhasReservas}
      </BotaoLink>
    </div>
  );
}
