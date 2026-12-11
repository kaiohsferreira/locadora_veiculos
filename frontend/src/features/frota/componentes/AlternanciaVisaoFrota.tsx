import { NavLink } from 'react-router-dom';
import {
  MENSAGEM_FROTA_ALTERNANCIA_GRUPO,
  MENSAGEM_FROTA_ALTERNANCIA_LISTA,
  MENSAGEM_FROTA_ALTERNANCIA_PAINEL,
} from '@/lib/mensagens';
import { CAMINHOS } from '@/routes/caminhos';
import { PARAMETRO_LOCADORA_CONSULTA, useConsultaPlataforma } from '@/features/consulta-plataforma/hooks/useConsultaPlataforma';

/** Opção do controle segmentado (`.sgm` do protótipo): a marcada fica preta; `aria-current="page"` vem do NavLink. */
const CLASSES_OPCAO =
  'inline-flex min-h-11 items-center rounded-miudo px-4 text-corpo-denso transition-colors focus-visible:outline-acento';

function classesOpcao(ativa: boolean): string {
  return `${CLASSES_OPCAO} ${ativa ? 'bg-preto font-semibold text-branco' : 'font-medium text-preto hover:bg-cinza-medio'}`;
}

/**
 * Alternância "Painel | Lista" do cabeçalho das telas da frota, no estilo do controle segmentado do protótipo. Cada opção
 * é um link de rota; a troca mantém os filtros (ver ProvedorFiltrosFrota).
 */
export function AlternanciaVisaoFrota() {
  // Com a locadora escolhida pela equipe, Painel e Lista levam ?locadora=ID (a mesma escolha da tela). Fora da equipe, ou
  // em "Todas", os destinos são os de sempre.
  const consultaLocadora = useConsultaPlataforma();
  const sufixoLocadora =
    consultaLocadora.ativo && consultaLocadora.idLocadora !== null
      ? `?${PARAMETRO_LOCADORA_CONSULTA}=${consultaLocadora.idLocadora}`
      : '';
  return (
    <fieldset className="inline-flex items-center gap-1 rounded-bloco border-[1.5px] border-preto bg-branco p-1">
      <legend className="sr-only">{MENSAGEM_FROTA_ALTERNANCIA_GRUPO}</legend>
      <NavLink to={`${CAMINHOS.frota}${sufixoLocadora}`} end className={({ isActive }) => classesOpcao(isActive)}>
        {MENSAGEM_FROTA_ALTERNANCIA_PAINEL}
      </NavLink>
      <NavLink to={`${CAMINHOS.frotaVeiculos}${sufixoLocadora}`} end className={({ isActive }) => classesOpcao(isActive)}>
        {MENSAGEM_FROTA_ALTERNANCIA_LISTA}
      </NavLink>
    </fieldset>
  );
}
