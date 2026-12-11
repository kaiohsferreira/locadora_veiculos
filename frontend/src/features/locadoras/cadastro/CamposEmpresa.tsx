import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Campo, Select } from '@/components/ui';
import { ItemLinha, LinhaCampos } from '@/features/clientes/cadastro/estrutura';
import { formatarCep, formatarCnpj, formatarTelefone } from '@/lib/formatters';
import {
  MENSAGEM_CADASTRO_PLACEHOLDER_CEP,
  MENSAGEM_LOCADORA_DICA_NOME_FANTASIA,
  MENSAGEM_LOCADORA_PLACEHOLDER_CNPJ,
  MENSAGEM_LOCADORA_PLACEHOLDER_TELEFONE_COMERCIAL,
  MENSAGEM_LOCADORA_ROTULO_BAIRRO,
  MENSAGEM_LOCADORA_ROTULO_CEP,
  MENSAGEM_LOCADORA_ROTULO_CIDADE,
  MENSAGEM_LOCADORA_ROTULO_CNPJ,
  MENSAGEM_LOCADORA_ROTULO_COMPLEMENTO,
  MENSAGEM_LOCADORA_ROTULO_EMAIL_COMERCIAL,
  MENSAGEM_LOCADORA_ROTULO_LOGRADOURO,
  MENSAGEM_LOCADORA_ROTULO_NOME_FANTASIA,
  MENSAGEM_LOCADORA_ROTULO_NUMERO,
  MENSAGEM_LOCADORA_ROTULO_RAZAO_SOCIAL,
  MENSAGEM_LOCADORA_ROTULO_TELEFONE_COMERCIAL,
  MENSAGEM_LOCADORA_ROTULO_UF,
} from '@/lib/mensagens';
import { OPCOES_UF } from '@/features/clientes/cadastro/ufs';
import type { FormularioEmpresa } from './esquemaLocadora';

export interface CamposEmpresaProps {
  registrar: UseFormRegister<FormularioEmpresa>;
  erros: FieldErrors<FormularioEmpresa>;
  /** O CNPJ tem formato e dígitos certos e a verificação não o achou em uso: mostra o indicador de conferido. */
  cnpjConferido: boolean;
  /** Chamado ao sair do campo CNPJ (verificação). */
  aoSairCnpj?: () => void;
  /** Chamado ao sair do campo e-mail comercial (verificação). */
  aoSairEmail?: () => void;
}

/** Opções do `register` com o gancho de saída do campo, quando a tela passou um. */
function opcoesAoSair(aoSair: (() => void) | undefined): { onBlur: () => void } | undefined {
  return aoSair === undefined ? undefined : { onBlur: () => aoSair() };
}

/**
 * Etapa 1: identificação da empresa. Razão social na linha inteira; nome fantasia e CNPJ divididos ao meio; telefone e
 * e-mail comercial divididos ao meio (a ordem é a do protótipo LocadoraEmpresa). Em tela estreita, cada linha quebra.
 */
export function CamposIdentificacaoEmpresa({
  registrar,
  erros,
  cnpjConferido,
  aoSairCnpj,
  aoSairEmail,
}: CamposEmpresaProps) {
  return (
    <div className="flex flex-col gap-5">
      <Campo
        rotulo={MENSAGEM_LOCADORA_ROTULO_RAZAO_SOCIAL}
        obrigatorio
        autoComplete="organization"
        erro={erros.razaoSocial?.message}
        {...registrar('razaoSocial')}
      />
      <LinhaCampos>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_NOME_FANTASIA}
            dica={MENSAGEM_LOCADORA_DICA_NOME_FANTASIA}
            obrigatorio
            erro={erros.nomeFantasia?.message}
            {...registrar('nomeFantasia')}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_CNPJ}
            placeholder={MENSAGEM_LOCADORA_PLACEHOLDER_CNPJ}
            obrigatorio
            inputMode="numeric"
            autoComplete="off"
            mascara={formatarCnpj}
            valido={cnpjConferido}
            erro={erros.cnpj?.message}
            {...registrar('cnpj', opcoesAoSair(aoSairCnpj))}
          />
        </ItemLinha>
      </LinhaCampos>
      <LinhaCampos>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_TELEFONE_COMERCIAL}
            placeholder={MENSAGEM_LOCADORA_PLACEHOLDER_TELEFONE_COMERCIAL}
            obrigatorio
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            mascara={formatarTelefone}
            erro={erros.telefone?.message}
            {...registrar('telefone')}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_EMAIL_COMERCIAL}
            obrigatorio
            type="email"
            autoComplete="email"
            erro={erros.email?.message}
            {...registrar('email', opcoesAoSair(aoSairEmail))}
          />
        </ItemLinha>
      </LinhaCampos>
    </div>
  );
}

/**
 * Etapa 1: endereço da sede operacional (o título do bloco fica com a página). Complemento é opcional; os demais campos
 * são obrigatórios. Ordem do protótipo: CEP, Endereço e Número; Complemento e Bairro; Cidade e UF.
 */
export function CamposEnderecoSede({ registrar, erros }: Pick<CamposEmpresaProps, 'registrar' | 'erros'>) {
  return (
    <div className="flex flex-col gap-5">
      <LinhaCampos>
        <ItemLinha tamanho="estreito">
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_CEP}
            placeholder={MENSAGEM_CADASTRO_PLACEHOLDER_CEP}
            obrigatorio
            inputMode="numeric"
            autoComplete="postal-code"
            mascara={formatarCep}
            erro={erros.cep?.message}
            {...registrar('cep')}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_LOGRADOURO}
            obrigatorio
            autoComplete="address-line1"
            erro={erros.logradouro?.message}
            {...registrar('logradouro')}
          />
        </ItemLinha>
        <ItemLinha tamanho="estreito">
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_NUMERO}
            obrigatorio
            autoComplete="off"
            erro={erros.numero?.message}
            {...registrar('numero')}
          />
        </ItemLinha>
      </LinhaCampos>
      <LinhaCampos>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_COMPLEMENTO}
            autoComplete="address-line2"
            erro={erros.complemento?.message}
            {...registrar('complemento')}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_BAIRRO}
            obrigatorio
            erro={erros.bairro?.message}
            {...registrar('bairro')}
          />
        </ItemLinha>
      </LinhaCampos>
      <LinhaCampos>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_CIDADE}
            obrigatorio
            autoComplete="address-level2"
            erro={erros.cidade?.message}
            {...registrar('cidade')}
          />
        </ItemLinha>
        <ItemLinha tamanho="estreito">
          <Select
            rotulo={MENSAGEM_LOCADORA_ROTULO_UF}
            opcoes={OPCOES_UF}
            obrigatorio
            autoComplete="address-level1"
            opcaoVazia="UF"
            erro={erros.uf?.message}
            {...registrar('uf')}
          />
        </ItemLinha>
      </LinhaCampos>
    </div>
  );
}
