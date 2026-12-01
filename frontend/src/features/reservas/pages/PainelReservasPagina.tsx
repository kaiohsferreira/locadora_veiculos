import { Botao, Cartao, Esqueleto, EstadoErro, Icone } from '@/components/ui';
import { useRetiradasDeHoje } from '@/features/locacoes/hooks/useRetiradasDeHoje';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_PAINEL_RESERVAS as texto } from '@/lib/mensagensPainelReservas';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { ColunaPainelOperacional } from '../painel/ColunaPainelOperacional';

function PainelCarregando() {
  return (
    <div className="space-y-6">
      <output className="sr-only">{texto.carregando}</output>
      <Esqueleto className="h-16 w-full" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Esqueleto className="h-56 w-full" />
        <Esqueleto className="h-56 w-full" />
      </div>
    </div>
  );
}

function DadosPainel() {
  const consulta = useRetiradasDeHoje();

  function atualizar() {
    void consulta.refetch();
  }

  if (consulta.isError) {
    return (
      <Cartao semEspacamento>
        <EstadoErro
          titulo={texto.erro}
          mensagem={obterMensagemErro(consulta.error)}
          aoTentarNovamente={atualizar}
          tentando={consulta.isFetching}
        />
      </Cartao>
    );
  }

  if (!consulta.isFetchedAfterMount || !consulta.data) return <PainelCarregando />;
  const { data, dataStr, retiradas, devolucoes } = consulta.data;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-cartao bg-steel-suave px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 text-navy">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-navy text-branco">
            <Icone nome="event" tamanho={22} />
          </span>
          <div className="min-w-0 break-words">
            <p className="text-corpo font-semibold">{texto.periodo}</p>
            <time className="text-corpo-denso tabular-nums text-texto-apoio" dateTime={data}>{dataStr}</time>
          </div>
        </div>
        <Botao variante="contorno" icone="refresh" carregando={consulta.isFetching} onClick={atualizar}>
          {texto.atualizar}
        </Botao>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2" aria-busy={consulta.isFetching}>
        <ColunaPainelOperacional tipo="retiradas" itens={retiradas} />
        <ColunaPainelOperacional tipo="devolucoes" itens={devolucoes} />
      </div>
    </>
  );
}

export default function PainelReservasPagina() {
  useTituloDocumento(texto.titulo);
  const { usuario } = useAutenticacao();

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <h1 className="break-words text-titulo text-navy">{texto.titulo}</h1>
      {usuario?.perfil === 'funcionario'
        ? <DadosPainel />
        : <Cartao semEspacamento><EstadoErro titulo={texto.acesso} /></Cartao>}
    </div>
  );
}
