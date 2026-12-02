import { Botao, Campo, Select } from '@/components/ui';
import { MENSAGENS_BUSCA as texto } from '@/lib/mensagensBusca';
import { useCidadesLocadoras } from '../hooks/useVeiculosDisponiveis';
import { avaliarPeriodo, lerLocal, valorLocal, type ErrosBusca, type RascunhoBusca } from './parametrosBusca';

export interface CamposPeriodoBuscaProps {
  rascunho: RascunhoBusca;
  hoje: string;
  erros: ErrosBusca;
  aoAlterar: (campo: keyof RascunhoBusca, valor: string) => void;
  textoBotao: string;
  buscando?: boolean;
}

/** Pílula "N diárias" no fim da linha do rótulo da devolução, como nos desenhos 03 e 04. */
const CLASSES_PILULA_DIARIAS = 'whitespace-nowrap rounded bg-steel-suave px-1.5 py-0.5 text-micro font-semibold text-navy';

// A largura mínima do input de data varia por navegador. No celular, basta o botão nativo de calendário.
const CLASSES_DATA = 'min-w-0 max-w-full max-sm:!h-11 max-sm:!px-2';

export function CamposPeriodoBusca({ rascunho, hoje, erros, aoAlterar, textoBotao, buscando }: CamposPeriodoBuscaProps) {
  const cidades = useCidadesLocadoras();
  const periodo = avaliarPeriodo(rascunho, hoje);
  const localAtual = lerLocal(rascunho.local);
  const opcoes = (cidades.data ?? []).map((local) => ({
    valor: valorLocal(local),
    rotulo: texto.cidadeUf(local.cidade, local.uf),
  }));
  // Mantém perceptível o local de um link compartilhado, inclusive enquanto a lista carrega.
  if (localAtual && !opcoes.some((opcao) => opcao.valor === rascunho.local)) {
    opcoes.unshift({ valor: rascunho.local, rotulo: texto.cidadeUf(localAtual.cidade, localAtual.uf) });
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 items-start gap-2 sm:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="min-w-0 max-md:col-span-2">
          <Select
            rotulo={texto.local}
            name="local"
            opcoes={opcoes}
            opcaoVazia={texto.qualquerCidade}
            erro={erros.local}
            value={rascunho.local}
            className="min-w-0 max-w-full truncate max-sm:!h-11"
            iconeInicial="location_on"
            onChange={(evento) => aoAlterar('local', evento.target.value)}
          />
        </div>
        <div className="min-w-0 max-sm:[&_.material-symbols-outlined]:hidden">
          <Campo
            rotulo={texto.retirada}
            name="dataRetirada"
            type="date"
            className={CLASSES_DATA}
            obrigatorio
            required
            min={hoje}
            max="9999-12-30"
            erro={erros.dataRetirada}
            value={rascunho.dataRetirada}
            iconeInicial="calendar_today"
            onChange={(evento) => aoAlterar('dataRetirada', evento.target.value)}
          />
        </div>
        <div className="min-w-0 max-sm:[&_.material-symbols-outlined]:hidden max-sm:[&>div>div:first-child]:flex-wrap">
          <Campo
            rotulo={texto.devolucao}
            name="dataDevolucao"
            type="date"
            className={CLASSES_DATA}
            obrigatorio
            required
            min={periodo.minimoDevolucao}
            max="9999-12-31"
            erro={erros.dataDevolucao}
            value={rascunho.dataDevolucao}
            iconeInicial="event_repeat"
            apoioRotulo={periodo.diarias > 0 ? texto.numeroDiarias(periodo.diarias) : undefined}
            apoioRotuloClasse={CLASSES_PILULA_DIARIAS}
            apoioRotuloEmLinha
            onChange={(evento) => aoAlterar('dataDevolucao', evento.target.value)}
          />
        </div>
        <Botao type="submit" larguraTotal icone="search" className="!text-navy max-md:col-span-2 max-sm:min-h-11 lg:mt-6" carregando={buscando}>
          {textoBotao}
        </Botao>
      </div>
      {cidades.isPending && <output className="block text-legenda text-texto-apoio">{texto.carregandoCidades}</output>}
      {cidades.isError && <p role="alert" className="text-legenda text-status-perigo">{texto.erroCidades}</p>}
      {cidades.data?.length === 0 && <p className="text-legenda text-texto-apoio">{texto.semCidades}</p>}
    </div>
  );
}
