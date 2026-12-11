import { Esqueleto } from '@/components/ui';

/** Cartão-esqueleto no formato do cartão da reserva (foto, roteiro e resumo), enquanto a primeira resposta não chega. */
export function EsqueletoReservaAtiva() {
  return (
    <div aria-hidden="true" className="flex flex-wrap overflow-hidden rounded-painel border border-linha bg-branco">
      <div className="min-h-60 min-w-0 max-w-[420px] flex-[1_1_300px] bg-cinza-medio">
        <Esqueleto className="h-full w-full rounded-none" />
      </div>
      <div className="flex min-w-0 flex-[999_1_380px] flex-col gap-5 p-6 lg:p-7">
        <Esqueleto className="h-6 w-56" />
        <Esqueleto className="h-12 w-full" />
        <Esqueleto className="h-4 w-40" />
        <Esqueleto className="h-24 w-full" />
      </div>
      <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4 border-t border-linha p-6 sm:border-l sm:border-t-0 lg:p-7">
        <Esqueleto className="h-5 w-full" />
        <Esqueleto className="h-5 w-3/4" />
        <Esqueleto className="h-12 w-full" />
      </div>
    </div>
  );
}
