import { useParams } from 'react-router-dom';
import { BotaoLink, Esqueleto, EstadoErro } from '@/components/ui';
import { useAoFalharFotoCapa } from '@/features/area-cliente/hooks/useAoFalharFotoCapa';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { MENSAGENS_CONFIRMACAO_RESERVA as texto } from '@/lib/mensagensConfirmacaoReserva';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { CAMINHOS } from '@/routes/caminhos';
import { ErroApi } from '@/types/api';
import { VoucherReserva } from '../confirmacao/VoucherReserva';
import { useReserva } from '../hooks/useReserva';

const MAIOR_ID_RESERVA = 2_147_483_647;

export default function ConfirmacaoReservaPagina() {
  const { reservaId = '' } = useParams<'reservaId'>();
  const { autenticado } = useAutenticacao();
  const id = Number(reservaId);
  const idValido = /^\d+$/.test(reservaId) && id >= 1 && id <= MAIOR_ID_RESERVA;
  useTituloDocumento(texto.titulo);

  let conteudo;
  if (!idValido) conteudo = <FalhaConfirmacao tituloErro={texto.ausente} />;
  else if (!autenticado) conteudo = <FalhaConfirmacao tituloErro={texto.acessoIndisponivel} />;
  else conteudo = <ConsultaConfirmacao key={id} id={id} />;

  return (
    <div className="bg-offwhite">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {conteudo}
      </div>
    </div>
  );
}

function ConsultaConfirmacao({ id }: { id: number }) {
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
      />
    );
  }

  if (consulta.isSuccess && consulta.isFetchedAfterMount) {
    return <VoucherReserva reserva={consulta.data} aoFalharFoto={aoFalharFoto} />;
  }

  return (
    <div>
      <h1 className="text-titulo text-navy">{texto.titulo}</h1>
      <output className="mt-3 block text-corpo-denso text-texto-apoio">
        {consulta.fetchStatus === 'paused' ? texto.aguardandoConexao : texto.carregando}
      </output>
      <Esqueleto className="mt-4 h-56 w-full" />
    </div>
  );
}

interface FalhaConfirmacaoProps {
  tituloErro: string;
  aoTentarNovamente?: () => void;
  tentando?: boolean;
}

function FalhaConfirmacao({ tituloErro, aoTentarNovamente, tentando }: FalhaConfirmacaoProps) {
  return (
    <div>
      <h1 className="text-titulo text-navy">{texto.titulo}</h1>
      <EstadoErro titulo={tituloErro} aoTentarNovamente={aoTentarNovamente} tentando={tentando} />
      <BotaoLink to={CAMINHOS.minhasReservas} variante="fantasma" icone="arrow_back">
        {texto.minhasReservas}
      </BotaoLink>
    </div>
  );
}
