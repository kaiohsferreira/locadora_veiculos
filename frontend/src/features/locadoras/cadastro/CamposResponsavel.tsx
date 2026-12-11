/**
 * Campos da etapa 2 do cadastro da locadora (desenho LocadoraResponsavel): responsável, e-mail do responsável,
 * senha com medidor e requisitos, confirmação e aceite dos termos. As máscaras vêm de `@/lib/formatters`; os textos,
 * de `@/lib/mensagens`.
 *
 * Adaptações ao desenho (decisões na entrega): sem "Cargo na empresa" e sem "Celular" (não existem no contrato);
 * a ajuda do e-mail diz que o acesso é por CPF (o desenho não tem essa ajuda; decisão do dono do produto, a confirmar);
 * os campos usam a variante padrão, sem ícones dentro do campo; o texto "As senhas coincidem." aparece abaixo da confirmação.
 */
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { Campo, CampoSenha, Icone } from '@/components/ui';
import { ItemLinha, LinhaCampos } from '@/features/clientes/cadastro/estrutura';
import { formatarCpf } from '@/lib/formatters';
import {
  MENSAGEM_CADASTRO_PLACEHOLDER_CPF,
  MENSAGEM_CADASTRO_ROTULO_CONFIRMAR_SENHA,
  MENSAGEM_CADASTRO_ROTULO_SENHA,
  MENSAGEM_LOCADORA_ACEITE_CONJUNCAO,
  MENSAGEM_LOCADORA_ACEITE_PREFIXO,
  MENSAGEM_LOCADORA_ACEITE_PRIVACIDADE,
  MENSAGEM_LOCADORA_ACEITE_SUFIXO,
  MENSAGEM_LOCADORA_ACEITE_TERMOS,
  MENSAGEM_LOCADORA_DICA_EMAIL_ACESSO,
  MENSAGEM_LOCADORA_PLACEHOLDER_EMAIL_RESPONSAVEL,
  MENSAGEM_LOCADORA_PLACEHOLDER_NOME_RESPONSAVEL,
  MENSAGEM_LOCADORA_REQUISITO_ATENDIDO,
  MENSAGEM_LOCADORA_REQUISITO_MAIUSCULA,
  MENSAGEM_LOCADORA_REQUISITO_NUMERO,
  MENSAGEM_LOCADORA_REQUISITO_PENDENTE,
  MENSAGEM_LOCADORA_REQUISITO_TAMANHO,
  MENSAGEM_LOCADORA_REQUISITOS_TITULO,
  MENSAGEM_LOCADORA_ROTULO_CPF_RESPONSAVEL,
  MENSAGEM_LOCADORA_ROTULO_EMAIL_RESPONSAVEL,
  MENSAGEM_LOCADORA_ROTULO_NOME_RESPONSAVEL,
  MENSAGEM_LOCADORA_SENHAS_COINCIDEM,
  mensagemLocadoraNivelSenha,
  mensagemLocadoraNumeroNivelSenha,
} from '@/lib/mensagens';
import type { FormularioResponsavel } from './esquemaResponsavel';
import { avaliarRequisitosSenha, nivelSenha, TOTAL_BARRAS_FORCA_SENHA } from './forcaSenhaLocadora';

export interface CamposResponsavelProps {
  registrar: UseFormRegister<FormularioResponsavel>;
  erros: FieldErrors<FormularioResponsavel>;
}

export interface CamposIdentidadeResponsavelProps extends CamposResponsavelProps {
  /** Chamado ao sair do campo de e-mail do responsável (verificação de e-mail já em uso). */
  aoSairEmail?: () => void;
}

/** Opções do `register` com o gancho de saída do campo, quando a tela passou um. */
function opcoesAoSair(aoSair: (() => void) | undefined): { onBlur: () => void } | undefined {
  return aoSair === undefined ? undefined : { onBlur: () => aoSair() };
}

/**
 * Etapa 2, identidade: o nome sozinho na linha; depois CPF e e-mail do responsável lado a lado (ordem do protótipo
 * LocadoraResponsavel). A ajuda do e-mail diz que o acesso é por CPF.
 */
export function CamposIdentidadeResponsavel({ registrar, erros, aoSairEmail }: CamposIdentidadeResponsavelProps) {
  return (
    <div className="flex flex-col gap-5">
      <LinhaCampos>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_NOME_RESPONSAVEL}
            placeholder={MENSAGEM_LOCADORA_PLACEHOLDER_NOME_RESPONSAVEL}
            obrigatorio
            autoComplete="name"
            erro={erros.nome?.message}
            {...registrar('nome')}
          />
        </ItemLinha>
      </LinhaCampos>
      <LinhaCampos>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_CPF_RESPONSAVEL}
            placeholder={MENSAGEM_CADASTRO_PLACEHOLDER_CPF}
            obrigatorio
            inputMode="numeric"
            autoComplete="off"
            mascara={formatarCpf}
            erro={erros.cpf?.message}
            {...registrar('cpf')}
          />
        </ItemLinha>
        <ItemLinha>
          <Campo
            rotulo={MENSAGEM_LOCADORA_ROTULO_EMAIL_RESPONSAVEL}
            placeholder={MENSAGEM_LOCADORA_PLACEHOLDER_EMAIL_RESPONSAVEL}
            dica={MENSAGEM_LOCADORA_DICA_EMAIL_ACESSO}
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

export interface BlocoSenhaResponsavelProps extends CamposResponsavelProps {
  /** Senha digitada agora (só para o medidor e os requisitos; nunca é guardada). */
  senha: string;
  /** Confirmação digitada agora (só para o texto "As senhas coincidem."). */
  confirmacao: string;
}

/** Senha e confirmação lado a lado, com o medidor, o texto de coincidência e a caixa de requisitos. */
export function BlocoSenhaResponsavel({ registrar, erros, senha, confirmacao }: BlocoSenhaResponsavelProps) {
  const confirmacaoIgual = confirmacao !== '' && confirmacao === senha;

  return (
    <div className="flex flex-col gap-5">
      <LinhaCampos>
        <ItemLinha>
          <div className="flex flex-col gap-2">
            <CampoSenha
              rotulo={MENSAGEM_CADASTRO_ROTULO_SENHA}
              obrigatorio
              autoComplete="new-password"
              erro={erros.senha?.message}
              {...registrar('senha', { deps: ['confirmarSenha'] })}
            />
            <MedidorSenha senha={senha} />
          </div>
        </ItemLinha>

        <ItemLinha>
          <div className="flex flex-col gap-2">
            <CampoSenha
              rotulo={MENSAGEM_CADASTRO_ROTULO_CONFIRMAR_SENHA}
              obrigatorio
              autoComplete="new-password"
              erro={erros.confirmarSenha?.message}
              {...registrar('confirmarSenha')}
            />
            {confirmacaoIgual && (
              <p className="flex items-center gap-1 text-corpo-denso font-medium text-situacao-disponivel-texto">
                <Icone nome="done_all" tamanho={14} />
                {MENSAGEM_LOCADORA_SENHAS_COINCIDEM}
              </p>
            )}
          </div>
        </ItemLinha>
      </LinhaCampos>

      <RequisitosSenha senha={senha} />
    </div>
  );
}

/**
 * Medidor de quatro barras, como o desenho: cada requisito atendido acende uma barra (ver `forcaSenhaLocadora`).
 * O nível e a barra são anunciados em texto, não só pela cor.
 */
function MedidorSenha({ senha }: { senha: string }) {
  const nivel = nivelSenha(avaliarRequisitosSenha(senha));
  const vazia = senha === '';
  const tom = tomDoNivel(nivel);

  return (
    <div className="space-y-1">
      <div aria-hidden="true" className="grid grid-cols-4 gap-1.5">
        {Array.from({ length: TOTAL_BARRAS_FORCA_SENHA }, (_, indice) => (
          <span key={indice} className={`h-1.5 rounded-full ${!vazia && indice < nivel ? tom.barra : 'bg-linha'}`} />
        ))}
      </div>
      {!vazia && (
        <div aria-live="polite" className="flex items-center justify-between text-corpo-denso">
          <span className={`flex items-center gap-1 font-semibold ${tom.texto}`}>
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${tom.barra}`} />
            {mensagemLocadoraNivelSenha(nivel)}
          </span>
          <span className="text-texto-secundario">{mensagemLocadoraNumeroNivelSenha(nivel, TOTAL_BARRAS_FORCA_SENHA)}</span>
        </div>
      )}
    </div>
  );
}

/** Cores do medidor por nível: verde na senha forte, pendente na média, perigo na fraca (sempre com texto). */
function tomDoNivel(nivel: number): { barra: string; texto: string } {
  if (nivel >= 3) return { barra: 'bg-situacao-disponivel-bolinha', texto: 'text-situacao-disponivel-texto' };
  if (nivel === 2) return { barra: 'bg-situacao-pendente-bolinha', texto: 'text-situacao-pendente-texto' };
  return { barra: 'bg-erro', texto: 'text-erro-texto' };
}

/** Caixa "Requisitos de segurança da credencial": cada requisito diz se está atendido, em texto e em ícone. */
function RequisitosSenha({ senha }: { senha: string }) {
  const requisitos = avaliarRequisitosSenha(senha);
  const itens = [
    { texto: MENSAGEM_LOCADORA_REQUISITO_TAMANHO, atendido: requisitos.tamanho },
    { texto: MENSAGEM_LOCADORA_REQUISITO_MAIUSCULA, atendido: requisitos.maiuscula },
    { texto: MENSAGEM_LOCADORA_REQUISITO_NUMERO, atendido: requisitos.numero },
  ];

  return (
    <div className="space-y-2 rounded-zona bg-cinza-claro p-4">
      <p className="text-corpo-denso font-semibold text-preto">{MENSAGEM_LOCADORA_REQUISITOS_TITULO}</p>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {itens.map((item) => (
          <li
            key={item.texto}
            className={`flex items-center gap-1.5 text-corpo-denso ${item.atendido ? 'text-situacao-disponivel-texto' : 'text-texto-secundario'}`}
          >
            <Icone nome={item.atendido ? 'check_circle' : 'radio_button_unchecked'} tamanho={18} preenchido={item.atendido} />
            <span>{item.texto}</span>
            <span className="sr-only">
              {item.atendido ? MENSAGEM_LOCADORA_REQUISITO_ATENDIDO : MENSAGEM_LOCADORA_REQUISITO_PENDENTE}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface AceiteTermosResponsavelProps {
  registrar: UseFormRegister<FormularioResponsavel>;
  erro?: string;
}

/**
 * Aceite obrigatório dos termos, em caixa com borda (`.note` do protótipo). Os nomes dos termos aparecem em negrito,
 * sem link: não há página de termos (o cadastro do cliente também não tem), então nenhum link é inventado.
 */
export function AceiteTermosResponsavel({ registrar, erro }: AceiteTermosResponsavelProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className="flex min-h-11 cursor-pointer select-none items-start gap-3 rounded-zona border border-linha p-4">
        <input
          type="checkbox"
          aria-invalid={erro ? true : undefined}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded-miudo accent-preto focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-acento"
          {...registrar('aceiteTermos')}
        />
        <span className="text-corpo text-preto">
          {MENSAGEM_LOCADORA_ACEITE_PREFIXO}{' '}
          <strong className="font-semibold">{MENSAGEM_LOCADORA_ACEITE_TERMOS}</strong>{' '}
          {MENSAGEM_LOCADORA_ACEITE_CONJUNCAO}{' '}
          <strong className="font-semibold">{MENSAGEM_LOCADORA_ACEITE_PRIVACIDADE}</strong>{' '}
          {MENSAGEM_LOCADORA_ACEITE_SUFIXO}
        </span>
      </label>
      {erro && (
        <p role="alert" className="flex items-center gap-1 text-corpo-denso font-medium text-erro-texto">
          <Icone nome="error" tamanho={14} />
          {erro}
        </p>
      )}
    </div>
  );
}
