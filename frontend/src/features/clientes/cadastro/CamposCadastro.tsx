/**
 * Campos do cadastro, por tela. Cada grupo recebe o `register` e os `erros` do React Hook Form.
 * As máscaras vêm de `@/lib/formatters`; os textos, de `@/lib/mensagens`.
 *
 * - Etapa 1 (dados pessoais): `CamposDadosPessoais`, campos em linhas (`LinhaCampos`), com a dica embaixo de cada campo.
 * - Etapa 2 (documentos e senha): `BlocoHabilitacao`, `BlocoEndereco` e `BlocoSenha`, cada um dentro de um
 *   `BlocoFormulario` (ou, no caso da CNH, direto na moldura do formulário).
 */
import { useWatch, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { Campo, CampoSenha, Select } from '@/components/ui';
import { formatarCep, formatarCpf, formatarTelefone, limitarDigitos } from '@/lib/formatters';
import {
  MENSAGEM_CADASTRO_APOIO_NASCIMENTO,
  MENSAGEM_CADASTRO_APOIO_NOME,
  MENSAGEM_CADASTRO_BLOCO_ENDERECO_TEXTO,
  MENSAGEM_CADASTRO_BLOCO_ENDERECO_TITULO,
  MENSAGEM_CADASTRO_BLOCO_SENHA_TITULO,
  MENSAGEM_CADASTRO_DICA_EMAIL,
  MENSAGEM_CADASTRO_DICA_SENHA,
  MENSAGEM_CADASTRO_DICA_TELEFONE,
  MENSAGEM_CADASTRO_PLACEHOLDER_CEP,
  MENSAGEM_CADASTRO_PLACEHOLDER_CNH_NUMERO,
  MENSAGEM_CADASTRO_PLACEHOLDER_CPF,
  MENSAGEM_CADASTRO_PLACEHOLDER_NOME,
  MENSAGEM_CADASTRO_PLACEHOLDER_TELEFONE,
  MENSAGEM_CADASTRO_ROTULO_BAIRRO,
  MENSAGEM_CADASTRO_ROTULO_CEP,
  MENSAGEM_CADASTRO_ROTULO_CIDADE,
  MENSAGEM_CADASTRO_ROTULO_CNH_CATEGORIA,
  MENSAGEM_CADASTRO_ROTULO_CNH_NUMERO,
  MENSAGEM_CADASTRO_ROTULO_CNH_VALIDADE,
  MENSAGEM_CADASTRO_ROTULO_COMPLEMENTO,
  MENSAGEM_CADASTRO_ROTULO_CONFIRMAR_SENHA,
  MENSAGEM_CADASTRO_ROTULO_CPF,
  MENSAGEM_CADASTRO_ROTULO_EMAIL,
  MENSAGEM_CADASTRO_ROTULO_LOGRADOURO,
  MENSAGEM_CADASTRO_ROTULO_NASCIMENTO,
  MENSAGEM_CADASTRO_ROTULO_NOME,
  MENSAGEM_CADASTRO_ROTULO_NUMERO,
  MENSAGEM_CADASTRO_ROTULO_SENHA,
  MENSAGEM_CADASTRO_ROTULO_TELEFONE,
  MENSAGEM_CADASTRO_ROTULO_UF,
  MENSAGEM_CADASTRO_SELO_VALIDADE_INFORMADA,
} from '@/lib/mensagens';
import { CATEGORIA_CNH, criarOpcoes, ROTULO_CATEGORIA_CNH } from '@/types/enums';
import { BlocoFormulario } from './estrutura/BlocoFormulario';
import { ItemLinha, LinhaCampos } from './estrutura/LinhaCampos';
import {
  LIMITES_CADASTRO,
  type DadosPessoaisCadastro,
  type FormularioDocumentos,
} from './esquemaCadastro';
import type { CamposValidosDadosPessoais } from './etapasCadastro';
import { faixaValidadeCnh, linhaValidadeCnh } from './regrasValidadeCnh';
import { OPCOES_UF } from './ufs';

/** Pílula do selo da validade informada: verde com o token de situação, ícone à esquerda do texto. */
const CLASSES_SELO_CNH =
  'inline-flex items-center gap-1 rounded-pilula bg-situacao-disponivel-fundo px-2.5 py-0.5 text-corpo-denso font-semibold text-situacao-disponivel-texto';

const OPCOES_CATEGORIA = criarOpcoes(CATEGORIA_CNH, ROTULO_CATEGORIA_CNH);

/** Número da CNH: só dígitos, no máximo 11. */
function mascaraCnh(valor: string): string {
  return limitarDigitos(valor, LIMITES_CADASTRO.cnhNumero);
}

export interface CamposDadosPessoaisProps {
  registrar: UseFormRegister<DadosPessoaisCadastro>;
  erros: FieldErrors<DadosPessoaisCadastro>;
  validos: CamposValidosDadosPessoais;
  /** Chamado ao sair do campo CPF (verificação de cadastro). Opcional. */
  aoSairCpf?: () => void;
  /** Chamado ao sair do campo e-mail (verificação de cadastro). Opcional. */
  aoSairEmail?: () => void;
}

/** Opções do `register` com o gancho de saída do campo, quando a tela passou um. */
function opcoesAoSair(aoSair: (() => void) | undefined): { onBlur: () => void } | undefined {
  return aoSair === undefined ? undefined : { onBlur: () => aoSair() };
}

/**
 * Etapa 1: nome (linha inteira), CPF e nascimento, e-mail e telefone, em linhas de campos.
 * Devolve os campos sem contêiner: a moldura do formulário (`MoldituraFormulario`) é quem os espaça.
 */
export function CamposDadosPessoais({ registrar, erros, validos, aoSairCpf, aoSairEmail }: CamposDadosPessoaisProps) {
  return (
    <>
      <Campo
        rotulo={MENSAGEM_CADASTRO_ROTULO_NOME}
        dica={MENSAGEM_CADASTRO_APOIO_NOME}
        placeholder={MENSAGEM_CADASTRO_PLACEHOLDER_NOME}
        obrigatorio
        autoComplete="name"
        valido={validos.nome}
        erro={erros.nome?.message}
        {...registrar('nome')}
      />
      <LinhaCampos>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_CPF}
            placeholder={MENSAGEM_CADASTRO_PLACEHOLDER_CPF}
            obrigatorio
            inputMode="numeric"
            autoComplete="off"
            mascara={formatarCpf}
            valido={validos.cpf}
            erro={erros.cpf?.message}
            {...registrar('cpf', opcoesAoSair(aoSairCpf))}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_NASCIMENTO}
            dica={MENSAGEM_CADASTRO_APOIO_NASCIMENTO}
            obrigatorio
            type="date"
            autoComplete="bday"
            valido={validos.dataNascimento}
            erro={erros.dataNascimento?.message}
            {...registrar('dataNascimento')}
          />
        </ItemLinha>
      </LinhaCampos>
      <LinhaCampos>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_EMAIL}
            dica={MENSAGEM_CADASTRO_DICA_EMAIL}
            obrigatorio
            type="email"
            autoComplete="email"
            valido={validos.email}
            erro={erros.email?.message}
            {...registrar('email', opcoesAoSair(aoSairEmail))}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_TELEFONE}
            dica={MENSAGEM_CADASTRO_DICA_TELEFONE}
            placeholder={MENSAGEM_CADASTRO_PLACEHOLDER_TELEFONE}
            obrigatorio
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            mascara={formatarTelefone}
            valido={validos.telefone}
            erro={erros.telefone?.message}
            {...registrar('telefone')}
          />
        </ItemLinha>
      </LinhaCampos>
    </>
  );
}

export interface BlocoDocumentosProps {
  registrar: UseFormRegister<FormularioDocumentos>;
  erros: FieldErrors<FormularioDocumentos>;
}

export interface BlocoHabilitacaoProps extends BlocoDocumentosProps {
  /** Controle do formulário: o bloco lê a validade para mostrar o selo e a linha. */
  controle: Control<FormularioDocumentos>;
  /** A validade veio da leitura automática e a pessoa ainda não a alterou: sem selo nem linha. Opcional (padrão: falso). */
  validadeSugerida?: boolean;
  /** Chamado a cada alteração feita pela pessoa no campo da validade (também quando volta ao mesmo valor). Opcional. */
  aoAlterarValidade?: () => void;
  /** Chamado ao sair do campo número da CNH (verificação de cadastro). Opcional. */
  aoSairCnh?: () => void;
}

/**
 * Etapa 2, dados da CNH: número do registro, categoria e validade, em uma linha de campos.
 * Não tem título próprio: a página põe o título "Dados da CNH" na moldura do formulário.
 */
export function BlocoHabilitacao({
  registrar,
  erros,
  controle,
  validadeSugerida = false,
  aoAlterarValidade,
  aoSairCnh,
}: BlocoHabilitacaoProps) {
  // A faixa muda a cada mudança do valor do campo de validade (sem esperar a saída do campo).
  const validade = useWatch({ control: controle, name: 'cnhValidade' });
  // Sem selo nem linha com erro no campo (por exemplo, recusa do servidor) e enquanto a validade for a sugerida pela leitura.
  const faixa = erros.cnhValidade === undefined && !validadeSugerida ? faixaValidadeCnh(validade) : null;
  // O campo da validade avisa a página a cada alteração (aoAlterarValidade) antes de entregar o valor ao formulário.
  const campoValidade = registrar('cnhValidade');
  return (
    <LinhaCampos>
      <ItemLinha>
        <Campo
          rotulo={MENSAGEM_CADASTRO_ROTULO_CNH_NUMERO}
          placeholder={MENSAGEM_CADASTRO_PLACEHOLDER_CNH_NUMERO}
          obrigatorio
          inputMode="numeric"
          autoComplete="off"
          mascara={mascaraCnh}
          erro={erros.cnhNumero?.message}
          {...registrar('cnhNumero', opcoesAoSair(aoSairCnh))}
        />
      </ItemLinha>
      <ItemLinha>
        <Select
          rotulo={MENSAGEM_CADASTRO_ROTULO_CNH_CATEGORIA}
          obrigatorio
          opcoes={OPCOES_CATEGORIA}
          erro={erros.cnhCategoria?.message}
          {...registrar('cnhCategoria')}
        />
      </ItemLinha>
      <ItemLinha>
        <Campo
          rotulo={MENSAGEM_CADASTRO_ROTULO_CNH_VALIDADE}
          obrigatorio
          type="date"
          apoioRotulo={faixa === null ? undefined : MENSAGEM_CADASTRO_SELO_VALIDADE_INFORMADA}
          apoioRotuloIcone="event_available"
          apoioRotuloClasse={CLASSES_SELO_CNH}
          apoioRotuloDesce
          dica={faixa === null ? undefined : linhaValidadeCnh(faixa)}
          erro={erros.cnhValidade?.message}
          {...campoValidade}
          onChange={(evento) => {
            aoAlterarValidade?.();
            void campoValidade.onChange(evento);
          }}
        />
      </ItemLinha>
    </LinhaCampos>
  );
}

/** Etapa 2, bloco "Endereço (opcional)": os mesmos campos de sempre, todos opcionais. */
export function BlocoEndereco({ registrar, erros }: BlocoDocumentosProps) {
  return (
    <BlocoFormulario
      id="endereco"
      titulo={MENSAGEM_CADASTRO_BLOCO_ENDERECO_TITULO}
      descricao={MENSAGEM_CADASTRO_BLOCO_ENDERECO_TEXTO}
    >
      <LinhaCampos>
        <ItemLinha tamanho="medio">
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_CEP}
            placeholder={MENSAGEM_CADASTRO_PLACEHOLDER_CEP}
            inputMode="numeric"
            autoComplete="postal-code"
            mascara={formatarCep}
            erro={erros.cep?.message}
            {...registrar('cep')}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_LOGRADOURO}
            autoComplete="address-line1"
            erro={erros.logradouro?.message}
            {...registrar('logradouro')}
          />
        </ItemLinha>
        <ItemLinha tamanho="estreito">
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_NUMERO}
            autoComplete="off"
            erro={erros.numero?.message}
            {...registrar('numero')}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_COMPLEMENTO}
            autoComplete="address-line2"
            erro={erros.complemento?.message}
            {...registrar('complemento')}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo rotulo={MENSAGEM_CADASTRO_ROTULO_BAIRRO} erro={erros.bairro?.message} {...registrar('bairro')} />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_CADASTRO_ROTULO_CIDADE}
            autoComplete="address-level2"
            erro={erros.cidade?.message}
            {...registrar('cidade')}
          />
        </ItemLinha>
        <ItemLinha tamanho="estreito">
          <Select
            rotulo={MENSAGEM_CADASTRO_ROTULO_UF}
            opcoes={OPCOES_UF}
            autoComplete="address-level1"
            erro={erros.uf?.message}
            {...registrar('uf')}
          />
        </ItemLinha>
      </LinhaCampos>
    </BlocoFormulario>
  );
}

/** Etapa 2, bloco "Senha de acesso": senha e confirmação (a confirmação só existe no front). A regra da senha fica embaixo do campo. */
export function BlocoSenha({ registrar, erros }: BlocoDocumentosProps) {
  return (
    <BlocoFormulario id="senha" titulo={MENSAGEM_CADASTRO_BLOCO_SENHA_TITULO}>
      <LinhaCampos>
        <ItemLinha>
          <CampoSenha
            rotulo={MENSAGEM_CADASTRO_ROTULO_SENHA}
            dica={MENSAGEM_CADASTRO_DICA_SENHA}
            obrigatorio
            autoComplete="new-password"
            erro={erros.senha?.message}
            {...registrar('senha', { deps: ['confirmarSenha'] })}
          />
        </ItemLinha>
        <ItemLinha>
          <CampoSenha
            rotulo={MENSAGEM_CADASTRO_ROTULO_CONFIRMAR_SENHA}
            obrigatorio
            autoComplete="new-password"
            erro={erros.confirmarSenha?.message}
            {...registrar('confirmarSenha')}
          />
        </ItemLinha>
      </LinhaCampos>
    </BlocoFormulario>
  );
}
