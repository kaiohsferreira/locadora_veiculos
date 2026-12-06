import type { ReactNode } from 'react';
import { Campo, Icone, Select, type OpcaoSelect } from '@/components/ui';
import {
  MENSAGEM_FROTA_BUSCA_PLACEHOLDER,
  MENSAGEM_FROTA_BUSCA_ROTULO,
  MENSAGEM_FROTA_CATEGORIA_ROTULO,
  MENSAGEM_FROTA_CATEGORIA_TODAS,
} from '@/lib/mensagens';
import { TAMANHO_MAXIMO_BUSCA_FROTA } from '@/features/frota/listagem/parametrosListagemFrota';
import { AvisoCategoriasFrota } from '@/features/frota/componentes/AvisoCategoriasFrota';

export interface FiltrosListagemFrotaProps {
  /** Texto digitado na busca (o pai decide quando ele vai para a consulta). */
  busca: string;
  aoMudarBusca: (busca: string) => void;
  /** Categorias já montadas em opções (valor = id). Vazio enquanto carregam. */
  opcoesCategoria: readonly OpcaoSelect[];
  /** Id da categoria escolhida, ou vazio para todas. */
  idCategoria: number | '';
  aoMudarCategoria: (idCategoria: number | '') => void;
  /** As categorias falharam ao carregar: o aviso aparece ao lado do filtro de categoria. */
  erroCategorias: boolean;
  /** Tenta carregar as categorias de novo (botão do aviso). */
  aoTentarCategorias: () => void;
  /**
   * Filtro "Locadora" (só a equipe da plataforma). Sem ele, a linha fica com busca e categoria como antes; com ele, a
   * busca e a categoria dividem a linha com o filtro.
   */
  filtroLocadora?: ReactNode;
}

/**
 * Busca e categoria, em linha no desktop, com a folga de 8px acima do desenho (pt-2). As colunas de pátio e câmbio do
 * desenho não existem nesta tela: a busca ocupa 7 colunas e a categoria, 5. Com o filtro de locadora, a busca ocupa 5, a
 * categoria 4 e a locadora 3.
 */
export function FiltrosListagemFrota({
  busca,
  aoMudarBusca,
  opcoesCategoria,
  idCategoria,
  aoMudarCategoria,
  erroCategorias,
  aoTentarCategorias,
  filtroLocadora,
}: FiltrosListagemFrotaProps) {
  const comLocadora = filtroLocadora !== undefined && filtroLocadora !== null;
  return (
    <div className="grid grid-cols-1 items-center gap-2 pt-2 md:grid-cols-12">
      <div className={comLocadora ? 'md:col-span-5' : 'md:col-span-7'}>
        <Campo
          variante="frota"
          type="search"
          rotulo={MENSAGEM_FROTA_BUSCA_ROTULO}
          ocultarRotulo
          prefixo={<Icone nome="search" tamanho={18} className="text-contorno" />}
          placeholder={MENSAGEM_FROTA_BUSCA_PLACEHOLDER}
          maxLength={TAMANHO_MAXIMO_BUSCA_FROTA}
          autoComplete="off"
          value={busca}
          onChange={(evento) => aoMudarBusca(evento.target.value)}
        />
      </div>
      <div className={comLocadora ? 'md:col-span-4' : 'md:col-span-5'}>
        <Select
          variante="frota"
          rotulo={MENSAGEM_FROTA_CATEGORIA_ROTULO}
          ocultarRotulo
          opcaoVazia={MENSAGEM_FROTA_CATEGORIA_TODAS}
          opcoes={opcoesCategoria}
          value={idCategoria === '' ? '' : String(idCategoria)}
          onChange={(evento) => {
            const valor = evento.target.value;
            aoMudarCategoria(valor === '' ? '' : Number(valor));
          }}
        />
        {erroCategorias && <AvisoCategoriasFrota aoTentarNovamente={aoTentarCategorias} />}
      </div>
      {comLocadora && <div className="md:col-span-3">{filtroLocadora}</div>}
    </div>
  );
}
