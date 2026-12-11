import { Botao, BotaoLink, Icone } from '@/components/ui';
import { BarraAcoesFixa } from '@/components/ui/BarraAcoesFixa';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import { CAMINHOS } from '@/routes/caminhos';
import { ID_FORMULARIO_RETIRADA } from './ConferenciaRetirada';

export interface BarraAcaoRetiradaProps {
  /** Mostra o texto de checklist completo (só com os itens todos marcados e a retirada disponível). */
  pronto: boolean;
  /** Liga o botão principal. */
  ligado: boolean;
  carregando: boolean;
  /** Itens do checklist ainda sem marcar; com mais de zero, a barra diz quantos faltam (protótipo BoRetirada). */
  faltam?: number;
}

/**
 * Barra fixa do rodapé da retirada (protótipo BoRetirada, `.ab`): à esquerda, o que falta para liberar a retirada (ou que ela
 * está completa) e o "Voltar às retiradas"; à direita, o botão principal, que envia pelo atributo form e grava a locação (POST),
 * seguindo para a vistoria. O botão de "Salvar rascunho" do desenho foi cortado: a conferência não é gravada.
 */
export function BarraAcaoRetirada({ pronto, ligado, carregando, faltam = 0 }: BarraAcaoRetiradaProps) {
  const texto = pronto ? M.prontoParaDespacho : faltam > 0 ? M.faltamItens(faltam) : null;
  // Faltam itens: aviso com ícone e a cor de pendente (protótipo BoRetirada, `.ab`). Checklist completo: texto neutro.
  const faltando = !pronto && faltam > 0;
  return (
    <BarraAcoesFixa
      esquerda={(
        <>
          {texto !== null && (faltando
            ? (
              <span className="flex items-center gap-2 text-corpo-denso font-semibold text-situacao-pendente-texto">
                <Icone nome="warning" tamanho={18} />
                {texto}
              </span>
            )
            : <span className="text-corpo-denso text-texto-secundario">{texto}</span>)}
          <BotaoLink to={CAMINHOS.retiradas} variante="secundario">
            {M.voltarRetiradas}
          </BotaoLink>
        </>
      )}
    >
      <Botao
        variante="primario"
        type="submit"
        form={ID_FORMULARIO_RETIRADA}
        disabled={!ligado}
        carregando={carregando}
      >
        {M.botaoPrincipal}
      </Botao>
    </BarraAcoesFixa>
  );
}
