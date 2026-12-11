import { Navigate } from 'react-router-dom';
import { BotaoLink, Etapas, Etiqueta, FaixaDestaque, Icone, ListaChaveValor, Nota, type EtapaFluxo, type SituacaoEtapa } from '@/components/ui';
import type { ItemChaveValor } from '@/components/ui/ListaChaveValor';
import { useTituloDocumento } from '@/hooks/useTituloDocumento';
import {
  MENSAGEM_CADASTRO_LINK_LOGIN,
  MENSAGEM_LOCADORA_AVISO_SEM_LOGIN,
  MENSAGEM_LOCADORA_BOTAO_PAINEL,
  MENSAGEM_LOCADORA_BOTAO_PRIMEIRO_VEICULO,
  MENSAGEM_LOCADORA_ETAPA_CONCLUIDA_CONFIRMACAO,
  MENSAGEM_LOCADORA_FAIXA_SEGURANCA_CONFIRMACAO,
  MENSAGEM_LOCADORA_PROXIMO_PASSO_1_TEXTO,
  MENSAGEM_LOCADORA_PROXIMO_PASSO_1_TITULO,
  MENSAGEM_LOCADORA_PROXIMO_PASSO_2_TEXTO,
  MENSAGEM_LOCADORA_PROXIMO_PASSO_2_TITULO,
  MENSAGEM_LOCADORA_PROXIMO_PASSO_3_TEXTO,
  MENSAGEM_LOCADORA_PROXIMO_PASSO_3_TITULO,
  MENSAGEM_LOCADORA_PROXIMOS_PASSOS_TITULO,
  MENSAGEM_LOCADORA_RESUMO_ACESSO,
  MENSAGEM_LOCADORA_RESUMO_ATIVO,
  MENSAGEM_LOCADORA_RESUMO_CIDADE_UF,
  MENSAGEM_LOCADORA_RESUMO_EMPRESA,
  MENSAGEM_LOCADORA_RESUMO_RESPONSAVEL,
  MENSAGEM_LOCADORA_RESUMO_TITULO,
  MENSAGEM_LOCADORA_ROTULO_CNPJ,
  MENSAGEM_LOCADORA_ROTULO_EMAIL_RESPONSAVEL,
  MENSAGEM_LOCADORA_ROTULO_NOME_FANTASIA,
  MENSAGEM_LOCADORA_ROTULO_RAZAO_SOCIAL,
  MENSAGEM_LOCADORA_TEXTO_CONFIRMACAO_COM_SESSAO,
  MENSAGEM_LOCADORA_TEXTO_CONFIRMACAO_INICIO,
  MENSAGEM_LOCADORA_TEXTO_CONFIRMACAO_SEM_SESSAO,
  MENSAGEM_LOCADORA_TITULO_CONFIRMACAO,
  MENSAGEM_LOCADORA_TITULO_PAGINA_CONFIRMACAO,
} from '@/lib/mensagens';
import { formatarCnpj } from '@/lib/formatters';
import { useAutenticacao } from '@/routes/autenticacao/useAutenticacao';
import { usePermissoes } from '@/routes/autenticacao/usePermissoes';
import { CAMINHOS } from '@/routes/caminhos';
import { podeCadastrarEditarVeiculo } from '@/features/frota/permissoes';
import { useCadastroLocadora } from '@/features/locadoras/cadastro/ContextoCadastroLocadora';
/**
 * Descrições de leitor de tela vazias: a lista de próximos passos não é de progresso de cadastro, então não anuncia
 * "etapa atual" nem "pendente" (o `Etapas` pula a descrição vazia).
 */
const DESCRICOES_SEM_PROGRESSO: Readonly<Record<SituacaoEtapa, string>> = { concluida: '', atual: '', pendente: '' };

/** Próximos passos do desenho LocadoraConfirmacao: textos fixos, sem dado da API. O primeiro é o passo em destaque. */
const ETAPAS_PROXIMOS_PASSOS: readonly EtapaFluxo[] = [
  { chave: 'veiculos', rotulo: MENSAGEM_LOCADORA_PROXIMO_PASSO_1_TITULO, apoio: MENSAGEM_LOCADORA_PROXIMO_PASSO_1_TEXTO },
  { chave: 'cobrancas', rotulo: MENSAGEM_LOCADORA_PROXIMO_PASSO_2_TITULO, apoio: MENSAGEM_LOCADORA_PROXIMO_PASSO_2_TEXTO },
  { chave: 'equipe', rotulo: MENSAGEM_LOCADORA_PROXIMO_PASSO_3_TITULO, apoio: MENSAGEM_LOCADORA_PROXIMO_PASSO_3_TEXTO },
];

/**
 * P10-FE-02 · Cadastro da locadora, confirmação: etapa 3 de 3 (RF-55, desenho LocadoraConfirmacao). Mostra só o que a conta
 * criada devolveu (o 201), inclusive o e-mail de acesso do responsável; o digitado é reserva. Nenhum dado é inventado.
 * A faixa preta abre a página com o título e as ações; o resumo (seção plana) e os próximos passos ficam abaixo, em duas
 * colunas em tela larga. Com sessão, leva ao painel; sem sessão (o login automático falhou), oferece "Fazer login". Recarregar
 * a página perde o resumo, como no cliente. O atalho para cadastrar o primeiro veículo some só para quem tem sessão e o cargo
 * não pode cadastrar veículo (Z8); sem sessão, fica.
 */
export default function CadastroLocadoraConfirmacaoPagina() {
  useTituloDocumento(MENSAGEM_LOCADORA_TITULO_PAGINA_CONFIRMACAO);
  const { autenticado } = useAutenticacao();
  const { cargo } = usePermissoes();
  const { resultado } = useCadastroLocadora();

  // Sem a conta criada em memória, a guarda da rota já manda para a etapa certa; esta checagem cobre o caso
  // de a tela ser montada fora dela.
  if (resultado === null) {
    return <Navigate to={CAMINHOS.cadastroLocadoraEmpresa} replace />;
  }

  const { empresa, emailAcesso, loginAutomatico } = resultado;
  const comSessao = autenticado;
  // Sem sessão, o atalho fica: quem chega aqui acabou de criar a locadora e será o administrador dela; o link leva ao login
  // e a rota protegida decide. Com sessão, o atalho some para cargo que não cadastra veículo (Z8).
  const mostrarAtalhoVeiculo = !comSessao || podeCadastrarEditarVeiculo(cargo);

  const itensEmpresa: readonly ItemChaveValor[] = [
    { chave: 'razao', rotulo: MENSAGEM_LOCADORA_ROTULO_RAZAO_SOCIAL, valor: empresa.razaoSocial },
    { chave: 'fantasia', rotulo: MENSAGEM_LOCADORA_ROTULO_NOME_FANTASIA, valor: empresa.nomeFantasia },
    { chave: 'cnpj', rotulo: MENSAGEM_LOCADORA_ROTULO_CNPJ, valor: formatarCnpj(empresa.cnpj) },
    { chave: 'cidade', rotulo: MENSAGEM_LOCADORA_RESUMO_CIDADE_UF, valor: `${empresa.cidade}, ${empresa.uf}` },
  ];
  const itensAcesso: readonly ItemChaveValor[] = [
    { chave: 'responsavel', rotulo: MENSAGEM_LOCADORA_RESUMO_RESPONSAVEL, valor: empresa.responsavelNome },
    { chave: 'email', rotulo: MENSAGEM_LOCADORA_ROTULO_EMAIL_RESPONSAVEL, valor: empresa.responsavelEmail ?? emailAcesso },
  ];

  return (
    <>
      <FaixaDestaque
        preenchimento="pagina-ampla"
        titulo={MENSAGEM_LOCADORA_TITULO_CONFIRMACAO}
        classeTitulo="text-titulo-garagem largura-125 text-branco"
        classeDescricao="max-w-[640px] text-apoio-hero text-sobre-preto-secundario"
        situacao={
          <span className="flex items-center gap-2 text-corpo-denso font-semibold text-sucesso-faixa">
            <Icone nome="check_circle" tamanho={20} preenchido />
            {MENSAGEM_LOCADORA_ETAPA_CONCLUIDA_CONFIRMACAO}
          </span>
        }
        descricao={
          <>
            {MENSAGEM_LOCADORA_TEXTO_CONFIRMACAO_INICIO}{' '}
            <strong className="font-semibold text-branco">{empresa.nomeFantasia}</strong>{' '}
            {comSessao ? MENSAGEM_LOCADORA_TEXTO_CONFIRMACAO_COM_SESSAO : MENSAGEM_LOCADORA_TEXTO_CONFIRMACAO_SEM_SESSAO}
          </>
        }
        acoes={
          <div className="flex flex-wrap gap-3">
            {comSessao ? (
              <>
                {mostrarAtalhoVeiculo && (
                  <BotaoLink to={CAMINHOS.frotaNovoVeiculo} variante="sobrePretoCheio" tamanho="garagem" className="w-full sm:w-auto">
                    {MENSAGEM_LOCADORA_BOTAO_PRIMEIRO_VEICULO}
                  </BotaoLink>
                )}
                <BotaoLink to={CAMINHOS.backOffice} variante="sobrePretoContornado" tamanho="garagem" className="w-full sm:w-auto">
                  {MENSAGEM_LOCADORA_BOTAO_PAINEL}
                </BotaoLink>
              </>
            ) : (
              <>
                <BotaoLink to={CAMINHOS.entrar} variante="sobrePretoCheio" tamanho="garagem" className="w-full sm:w-auto">
                  {MENSAGEM_CADASTRO_LINK_LOGIN}
                </BotaoLink>
                {mostrarAtalhoVeiculo && (
                  <BotaoLink to={CAMINHOS.frotaNovoVeiculo} variante="sobrePretoContornado" tamanho="garagem" className="w-full sm:w-auto">
                    {MENSAGEM_LOCADORA_BOTAO_PRIMEIRO_VEICULO}
                  </BotaoLink>
                )}
              </>
            )}
          </div>
        }
      />

      <div className="mx-auto w-full max-w-[1440px] px-[clamp(20px,5vw,72px)] pb-[88px] pt-10">
        <div className="flex flex-wrap items-start gap-x-14 gap-y-10">
          <section aria-labelledby="resumo-cadastro-titulo" className="flex min-w-0 max-w-[760px] flex-[999_1_480px] flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="resumo-cadastro-titulo" className="text-titulo-secao font-bold text-preto">
                {MENSAGEM_LOCADORA_RESUMO_TITULO}
              </h2>
              {empresa.ativo && <Etiqueta rotulo={MENSAGEM_LOCADORA_RESUMO_ATIVO} tom="sucesso" />}
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="text-subtitulo text-preto">{MENSAGEM_LOCADORA_RESUMO_EMPRESA}</h3>
              <ListaChaveValor itens={itensEmpresa} />
            </div>

            <div className="flex flex-col gap-3">
              <h3 className="text-subtitulo text-preto">{MENSAGEM_LOCADORA_RESUMO_ACESSO}</h3>
              <ListaChaveValor itens={itensAcesso} />
            </div>

            <Nota>{MENSAGEM_LOCADORA_FAIXA_SEGURANCA_CONFIRMACAO}</Nota>

            {!loginAutomatico && (
              <output className="flex items-start gap-2 rounded-zona bg-situacao-pendente-fundo p-3 text-corpo-denso font-medium text-situacao-pendente-texto">
                <Icone nome="info" tamanho={18} className="mt-0.5" />
                {MENSAGEM_LOCADORA_AVISO_SEM_LOGIN}
              </output>
            )}
          </section>

          <section aria-labelledby="proximos-passos-titulo" className="flex min-w-0 max-w-[440px] flex-[1_1_320px] flex-col gap-4">
            <h2 id="proximos-passos-titulo" className="text-titulo-secao font-bold text-preto">
              {MENSAGEM_LOCADORA_PROXIMOS_PASSOS_TITULO}
            </h2>
            <Etapas
              etapas={ETAPAS_PROXIMOS_PASSOS}
              atual={0}
              rotuloLista={MENSAGEM_LOCADORA_PROXIMOS_PASSOS_TITULO}
              orientacao="coluna"
              descricoes={DESCRICOES_SEM_PROGRESSO}
            />
          </section>
        </div>
      </div>
    </>
  );
}
