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

// A largura mínima do input de data varia por navegador. No celular, o alvo de toque fica em 44 px.
const CLASSES_DATA = 'min-w-0 max-w-full max-sm:h-11 max-sm:px-2';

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
      <div className="grid grid-cols-2 items-end gap-x-4 gap-y-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="min-w-0 max-md:col-span-2">
          <Select
            rotulo={texto.local}
            name="local"
            opcoes={opcoes}
            opcaoVazia={texto.qualquerCidade}
            erro={erros.local}
            value={rascunho.local}
            className="min-w-0 max-w-full truncate max-sm:h-11"
            onChange={(evento) => aoAlterar('local', evento.target.value)}
          />
        </div>
        <div className="min-w-0">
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
            onChange={(evento) => aoAlterar('dataRetirada', evento.target.value)}
          />
        </div>
        <div className="min-w-0">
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
            onChange={(evento) => aoAlterar('dataDevolucao', evento.target.value)}
          />
        </div>
        <Botao type="submit" larguraTotal variante="primario" className="max-md:col-span-2 lg:mt-0" carregando={buscando}>
          {textoBotao}
        </Botao>
      </div>
      {cidades.isPending && <output className="block text-corpo-denso text-texto-secundario">{texto.carregandoCidades}</output>}
      {cidades.isError && <p role="alert" className="text-corpo-denso text-erro-texto">{texto.erroCidades}</p>}
      {cidades.data?.length === 0 && <p className="text-corpo-denso text-texto-secundario">{texto.semCidades}</p>}
    </div>
  );
}
