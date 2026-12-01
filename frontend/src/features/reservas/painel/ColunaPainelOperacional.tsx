import { EstadoVazio, Etiqueta, Icone } from '@/components/ui';
import { horaDaDataHora } from '@/features/locacoes/contrato/regrasContrato';
import { ehStatusConhecido, textoColunaReserva } from '@/features/locacoes/retirada/regrasEntradaRetirada';
import { formatarPlaca } from '@/lib/formatters';
import { MENSAGENS_PAINEL_RESERVAS as texto } from '@/lib/mensagensPainelReservas';
import type { ItemPainelOperacional } from '@/types/painelOperacional';

interface ColunaPainelOperacionalProps {
  tipo: 'retiradas' | 'devolucoes';
  itens: readonly ItemPainelOperacional[];
}

interface MovimentoPainelProps {
  item: ItemPainelOperacional;
}

const COLUNAS = {
  retiradas: { titulo: texto.retiradas, total: texto.totalRetiradas, vazio: texto.semRetiradas, icone: 'key' },
  devolucoes: { titulo: texto.devolucoes, total: texto.totalDevolucoes, vazio: texto.semDevolucoes, icone: 'assignment_return' },
} as const;

function MovimentoPainel({ item }: MovimentoPainelProps) {
  const referencia = textoColunaReserva(item);
  const hora = horaDaDataHora(item.dataHora);
  const origem = item.origem === 'RESERVA' ? texto.reserva : texto.locacao;

  return (
    <li className="min-w-0 rounded-cartao border border-borda bg-branco p-4 shadow-cartao">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 break-words">
          <p className="text-legenda font-semibold text-texto-apoio">{origem}</p>
          {referencia && <p className="text-corpo font-bold text-navy">{referencia}</p>}
        </div>
        {hora && (
          <time dateTime={hora} className="inline-flex items-center gap-1 rounded-full bg-steel-fundo px-2 py-1 text-corpo-denso font-semibold tabular-nums text-navy">
            <Icone nome="schedule" tamanho={16} />
            {hora}
          </time>
        )}
      </div>
      <dl className="mt-4 grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 rounded-md bg-steel-fundo p-3 text-corpo-denso">
        <div className="col-span-2 min-w-0 break-words">
          <dt className="text-legenda text-texto-apoio">{texto.cliente}</dt>
          <dd className="font-semibold text-navy">{item.nomeCliente}</dd>
        </div>
        <div className="min-w-0 break-words">
          <dt className="text-legenda text-texto-apoio">{texto.veiculo}</dt>
          <dd className="font-semibold text-navy">{item.marca} {item.modelo}</dd>
        </div>
        <div className="min-w-0 break-words">
          <dt className="text-legenda text-texto-apoio">{texto.placa}</dt>
          <dd className="font-semibold text-navy">{formatarPlaca(item.placa)}</dd>
        </div>
      </dl>
      <div className="mt-3 break-words">
        {ehStatusConhecido(item.status)
          ? <Etiqueta status={item.status} className="max-w-full !whitespace-normal" />
          : <Etiqueta rotulo={item.status} tom="neutro" className="max-w-full !whitespace-normal" />}
      </div>
    </li>
  );
}

export function ColunaPainelOperacional({ tipo, itens }: ColunaPainelOperacionalProps) {
  const coluna = COLUNAS[tipo];
  const tituloId = `painel-operacional-${tipo}`;

  return (
    <section aria-labelledby={tituloId} className="min-w-0 space-y-4">
      <header className="flex flex-wrap items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-steel-suave text-navy">
          <Icone nome={coluna.icone} tamanho={20} />
        </span>
        <h2 id={tituloId} className="min-w-0 flex-1 break-words text-secao text-navy">{coluna.titulo}</h2>
        <p className="rounded-full bg-steel-suave px-3 py-1 text-corpo-denso font-semibold tabular-nums text-navy">
          <span className="sr-only">{coluna.total}: </span>{itens.length}
        </p>
      </header>
      {itens.length > 0 ? (
        <ul className="space-y-3">
          {itens.map((item) => (
            <MovimentoPainel key={`${item.origem}-${item.idReserva ?? item.idLocacao}`} item={item} />
          ))}
        </ul>
      ) : (
        <div className="rounded-cartao border border-borda bg-branco">
          <EstadoVazio titulo={coluna.vazio} icone={coluna.icone} />
        </div>
      )}
    </section>
  );
}
