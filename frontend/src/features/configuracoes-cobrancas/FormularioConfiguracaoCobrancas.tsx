import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Botao, Campo, Select, useAviso } from '@/components/ui';
import { useCategorias } from '@/features/frota/hooks/useCategorias';
import { obterMensagemErro } from '@/lib/erros';
import { MENSAGENS_COBRANCAS_EXTRAS as M } from '@/lib/mensagensCobrancasExtras';
import { ErroApi } from '@/types/api';
import type { ConfiguracaoCobrancasExtras } from '@/types/configuracoesCobrancasExtras';
import { camposConfiguracaoCobrancas, converterConfiguracaoCobrancas, esquemaConfiguracaoCobrancas, type CamposConfiguracaoCobrancas } from './validacaoConfiguracao';
import { useSalvarConfiguracaoCobrancas } from './useConfiguracoesCobrancas';

export interface FormularioConfiguracaoCobrancasProps {
  inicial?: ConfiguracaoCobrancasExtras;
  aoConcluir: () => void;
  aoCancelar: () => void;
  recarregar?: () => Promise<ConfiguracaoCobrancasExtras>;
  /** Chamado no clique em Salvar, antes do envio (a página leva o foco ao título do painel). */
  aoAcionarSalvar?: () => void;
}
export function FormularioConfiguracaoCobrancas({ inicial, aoConcluir, aoCancelar, recarregar, aoAcionarSalvar }: FormularioConfiguracaoCobrancasProps) {
  const categorias = useCategorias();
  const salvar = useSalvarConfiguracaoCobrancas();
  const aviso = useAviso();
  const [versao, setVersao] = useState(inicial?.versao);
  const [conflito, setConflito] = useState(false);
  const [recarregando, setRecarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const enviando = useRef(false);
  const { register, reset, handleSubmit, formState: { errors, isSubmitting } } = useForm<CamposConfiguracaoCobrancas>({ resolver: zodResolver(esquemaConfiguracaoCobrancas), defaultValues: camposConfiguracaoCobrancas(inicial) });
  const ocupado = salvar.isPending || isSubmitting || recarregando;
  async function enviar(campos: CamposConfiguracaoCobrancas) {
    if (enviando.current || ocupado || conflito) return;
    enviando.current = true; setErro(null);
    try {
      await salvar.mutateAsync({ id: inicial?.idConfiguracao ?? null, dados: converterConfiguracaoCobrancas(campos), versaoEsperada: versao });
      aviso.sucesso(M.salvo); aoConcluir();
    } catch (falha: unknown) {
      const mensagem = falha instanceof ErroApi && falha.status === 409 ? M.configConflito : obterMensagemErro(falha);
      setErro(mensagem); setConflito(Boolean(inicial && falha instanceof ErroApi && falha.status === 409)); aviso.erro(mensagem);
    } finally { enviando.current = false; }
  }
  async function recarregarDados() {
    if (!recarregar || ocupado) return;
    setRecarregando(true);
    try { const atual = await recarregar(); reset(camposConfiguracaoCobrancas(atual)); setVersao(atual.versao); setConflito(false); setErro(null); }
    catch (falha: unknown) { setErro(obterMensagemErro(falha)); }
    finally { setRecarregando(false); }
  }
  return <form className="min-w-0 w-full space-y-6" aria-label={M.formAriaLabel} aria-busy={ocupado} noValidate onSubmit={event => { void handleSubmit(enviar, () => aviso.erro(M.invalido))(event); }}>
    <p className="text-corpo-denso text-texto-secundario">{M.formIntro}</p>
    {categorias.isError && <div role="alert"><p>{M.formErroCategorias}</p><Botao variante="contorno" onClick={() => { void categorias.refetch(); }}>{M.formRecarregarCategorias}</Botao></div>}
    <fieldset disabled={ocupado} className="min-w-0 w-full space-y-6"><legend className="sr-only">{M.formLegenda}</legend>
      <div className="grid min-w-0 grid-cols-1 gap-6">
        <Select rotulo={M.formCategoria} obrigatorio required disabled={categorias.isPending || categorias.isError} opcoes={(categorias.data?.itens ?? []).map(c => ({ valor: String(c.idCategoria), rotulo: c.nome }))} {...register('idCategoria')} erro={errors.idCategoria?.message} />
        <Select rotulo={M.formBaseFranquia} obrigatorio required opcoes={[{ valor: 'TOTAL', rotulo: M.formBaseFranquiaTotal }, { valor: 'POR_DIARIA', rotulo: M.formBaseFranquiaDiaria }]} {...register('baseFranquia')} erro={errors.baseFranquia?.message} />
        <Campo rotulo={M.formFranquiaKm} obrigatorio required inputMode="numeric" {...register('franquiaKm')} erro={errors.franquiaKm?.message} />
        <Campo rotulo={M.formValorKm} obrigatorio required inputMode="decimal" {...register('valorKmExcedente')} erro={errors.valorKmExcedente?.message} />
        <Campo rotulo={M.formTanque} obrigatorio required inputMode="decimal" {...register('valorTanqueCompleto')} erro={errors.valorTanqueCompleto?.message} />
        <Campo rotulo={M.formTolerancia} obrigatorio required inputMode="numeric" {...register('toleranciaAtrasoMinutos')} erro={errors.toleranciaAtrasoMinutos?.message} />
        <Select rotulo={M.formUnidadeAtraso} obrigatorio required opcoes={[{ valor: 'HORA', rotulo: M.formUnidadeHora }, { valor: 'DIARIA', rotulo: M.formUnidadeDiaria }]} {...register('unidadeAtraso')} erro={errors.unidadeAtraso?.message} />
        <Select rotulo={M.formFracionamento} obrigatorio required opcoes={[{ valor: 'PROPORCIONAL', rotulo: M.formFracionamentoProporcional }, { valor: 'INICIADA', rotulo: M.formFracionamentoIniciada }]} {...register('fracionamentoAtraso')} erro={errors.fracionamentoAtraso?.message} />
        <Campo rotulo={M.formValorUnidade} obrigatorio required inputMode="decimal" dica={M.formValorUnidadeDica} {...register('valorUnidadeAtraso')} erro={errors.valorUnidadeAtraso?.message} />
        <Select rotulo={M.formBaseAvarias} obrigatorio required opcoes={[{ valor: 'ESTIMATIVA_VISTORIA', rotulo: M.formBaseAvariasEstimativa }]} {...register('baseAvarias')} erro={errors.baseAvarias?.message} />
      </div>
      <p className="text-corpo-denso text-texto-secundario">{M.formAvariasNota}</p>
      <div className="flex flex-wrap gap-4"><Botao type="submit" onClick={() => aoAcionarSalvar?.()} disabled={ocupado || conflito || categorias.isPending || categorias.isError} carregando={salvar.isPending}>{inicial ? M.salvarNovaVersao : M.salvarPolitica}</Botao><Botao variante="contorno" onClick={aoCancelar}>{M.cancelarEdicao}</Botao></div>
    </fieldset>
    {erro && <p role="alert" className="text-erro-texto">{erro}</p>}
    {conflito && recarregar && <Botao variante="contorno" onClick={() => { void recarregarDados(); }} disabled={ocupado}>{M.formRecarregarDados}</Botao>}
  </form>;
}
