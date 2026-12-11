import { Botao, BarraAcoesFixa } from '@/components/ui';
import {
  MENSAGEM_VEICULO_ACOES_ARIA,
  MENSAGEM_VEICULO_BOTAO_ATIVADO,
  MENSAGEM_VEICULO_BOTAO_CANCELAR,
  MENSAGEM_VEICULO_BOTAO_GRAVANDO,
  MENSAGEM_VEICULO_BOTAO_RASCUNHO,
  MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR,
  MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO,
  MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA,
} from '@/lib/mensagensVeiculos';
import type { ModoFormularioVeiculo } from './tiposBlocosVeiculo';

export interface BarraAcoesVeiculoProps {
  modo: ModoFormularioVeiculo;
  /** Id do formulário que o botão principal envia (o botão fica fora do <form>, na barra). */
  formId: string;
  /** Envio em andamento: o principal mostra "Gravando..." e fica bloqueado. */
  enviando: boolean;
  /** Veículo gravado com as fotos (estado "Veículo ativado!" do protótipo): o principal fica bloqueado. */
  concluido?: boolean;
  aoCancelar: () => void;
  /** Só no cadastro: não existe rascunho no servidor; o rascunho fica neste navegador (quem chama decide). */
  aoSalvarRascunho?: () => void;
  /** Modo leitura (lote 4): sem Salvar, sem rascunho; fica só o botão de voltar. */
  somenteLeitura?: boolean;
}

/**
 * Barra fixa de ações da tela 05 (`.ab` do protótipo), sobre `BarraAcoesFixa`: "Cancelar / voltar" à esquerda e, à direita,
 * "Salvar como rascunho" (só no cadastro) e o principal. Na edição o principal vira "Salvar alterações". No modo leitura fica
 * só "Voltar". A barra ocupa a largura toda da página, sem margem negativa.
 */
export function BarraAcoesVeiculo({
  modo,
  formId,
  enviando,
  concluido = false,
  aoCancelar,
  aoSalvarRascunho,
  somenteLeitura = false,
}: BarraAcoesVeiculoProps) {
  const cadastro = modo === 'cadastro';
  let rotuloPrincipal = MENSAGEM_VEICULO_BOTAO_SALVAR_EDICAO;
  if (cadastro) rotuloPrincipal = MENSAGEM_VEICULO_BOTAO_SALVAR_ATIVAR;
  if (concluido) rotuloPrincipal = MENSAGEM_VEICULO_BOTAO_ATIVADO;
  if (enviando) rotuloPrincipal = MENSAGEM_VEICULO_BOTAO_GRAVANDO;

  if (somenteLeitura) {
    return (
      <BarraAcoesFixa rotulo={MENSAGEM_VEICULO_ACOES_ARIA}>
        <Botao variante="secundario" icone="chevron_left" onClick={aoCancelar}>
          {MENSAGEM_VEICULO_BOTAO_VOLTAR_LEITURA}
        </Botao>
      </BarraAcoesFixa>
    );
  }

  return (
    <BarraAcoesFixa
      rotulo={MENSAGEM_VEICULO_ACOES_ARIA}
      esquerda={
        <Botao variante="secundario" icone="chevron_left" onClick={aoCancelar} disabled={enviando}>
          {MENSAGEM_VEICULO_BOTAO_CANCELAR}
        </Botao>
      }
    >
      {cadastro && (
        <Botao variante="secundario" onClick={aoSalvarRascunho} disabled={enviando}>
          {MENSAGEM_VEICULO_BOTAO_RASCUNHO}
        </Botao>
      )}
      <Botao
        type="submit"
        form={formId}
        variante="primario"
        icone={concluido ? 'done_all' : 'check'}
        carregando={enviando}
        disabled={concluido}
      >
        {rotuloPrincipal}
      </Botao>
    </BarraAcoesFixa>
  );
}
