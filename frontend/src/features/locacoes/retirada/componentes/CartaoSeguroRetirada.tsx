import { useEffect, useId, useRef, useState } from 'react';
import { useConfiguracaoCartaoRetirada } from '../../hooks/useConfiguracaoCartaoRetirada';
import { Botao, Campo, Select } from '@/components/ui';
import type { DadosCaucaoAbertura } from '@/types/retirada';
import { MENSAGENS_RETIRADA as M } from '@/lib/mensagensRetirada';
import { formatarCpf } from '@/lib/formatters';
import { carregarSdkCartao, type CampoSeguro, type EmissorCartao, type MercadoPagoCartao, type MetodoCartao } from '../mercadoPagoCartao';

const TIPOS_CAMPOS = ['cardNumber', 'expirationDate', 'securityCode'] as const;
const ROTULOS_CAMPOS = [M.cartaoNumero, M.cartaoValidade, M.cartaoCodigo];

export interface ControleCartaoSeguro { configuracao: string; tokenizar: () => Promise<DadosCaucaoAbertura>; }
export interface CartaoSeguroRetiradaProps {
  idReserva: number; bloqueado: boolean;
  aoPronto: (controle: ControleCartaoSeguro | null) => void;
  aoConfiguracao: (identidade: string) => void;
}

/** Only non-PCI holder information is held by React. All card fields belong to SDK iframes. */
export function CartaoSeguroRetirada({ idReserva, bloqueado, aoPronto, aoConfiguracao }: CartaoSeguroRetiradaProps) {
  const carregarConfiguracao = useConfiguracaoCartaoRetirada(idReserva);
  const prefixo = useId().replace(/:/g, '');
  const [versao, setVersao] = useState(0);
  const [erro, setErro] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [nome, setNome] = useState('');
  const [documento, setDocumento] = useState('');
  const [emissores, setEmissores] = useState<EmissorCartao[]>([]);
  const [emissor, setEmissor] = useState('');
  const [metodo, setMetodo] = useState<MetodoCartao | null>(null);
  const [validos, setValidos] = useState<Record<string, boolean>>({});
  const sdk = useRef<MercadoPagoCartao | null>(null);
  const configuracao = useRef('');
  const geracao = useRef(0);
  const sequenciaBin = useRef(0);
  const callback = useRef({ aoPronto, aoConfiguracao });
  useEffect(() => { callback.current = { aoPronto, aoConfiguracao }; }, [aoPronto, aoConfiguracao]);

  useEffect(() => {
    const atual = geracao.current + 1;
    geracao.current = atual;
    sequenciaBin.current = 0;
    const vigente = () => geracao.current === atual;
    const aoEncerrar = callback.current.aoPronto;
    const campos: CampoSeguro[] = [];
    const limite = setTimeout(() => { if (vigente()) { setCarregando(false); setErro(true); callback.current.aoPronto(null); } }, 30_000);
    void (async () => {
      try {
        const config = await carregarConfiguracao();
        if (!vigente()) return;
        if (config.provedor !== 'MERCADOPAGO' || config.modoSimulacao || !config.chavePublica.trim()) throw new Error();
        configuracao.current = `${config.provedor}:${config.chavePublica}:${config.modoSimulacao}`;
        callback.current.aoConfiguracao(configuracao.current);
        const Constructor = await carregarSdkCartao();
        if (!vigente()) return;
        const mp = new Constructor(config.chavePublica, { locale: 'pt-BR', advancedFraudPrevention: false });
        sdk.current = mp;
        const prontos = new Set<string>();
        TIPOS_CAMPOS.forEach((tipo, indice) => {
          const campo = mp.fields.create(tipo, { srLabel: ROTULOS_CAMPOS[indice], ariaRequired: true, placeholder: ROTULOS_CAMPOS[indice] });
          campos.push(campo);
          campo.on('ready', () => { if (vigente()) { prontos.add(tipo); if (prontos.size === 3) { clearTimeout(limite); setCarregando(false); } } });
          campo.on('validityChange', (event) => { if (vigente()) setValidos((old) => ({ ...old, [tipo]: Array.isArray(event.errorMessages) && event.errorMessages.length === 0 })); });
          campo.on('error', () => { if (vigente()) { setErro(true); setCarregando(false); callback.current.aoPronto(null); } });
          if (tipo === 'cardNumber') campo.on('binChange', (event) => {
            if (!vigente()) return;
            const seq = sequenciaBin.current + 1;
            sequenciaBin.current = seq;
            setMetodo(null); setEmissores([]); setEmissor(''); callback.current.aoPronto(null);
            if (!event.bin) return;
            const bin = event.bin;
            void (async () => {
              try {
                const resposta = await mp.getPaymentMethods({ bin });
                if (!vigente() || seq !== sequenciaBin.current) return;
                const credito = resposta.results.find((item) => item.payment_type_id === 'credit_card');
                if (!credito) { setErro(true); return; }
                const settings = credito.settings?.[0];
                if (settings?.card_number) campos[0]?.update({ settings: settings.card_number });
                if (settings?.security_code) campos[2]?.update({ settings: settings.security_code });
                const lista = credito.additional_info_needed?.includes('issuer_id')
                  ? await mp.getIssuers({ paymentMethodId: credito.id, bin }) : [];
                if (!vigente() || seq !== sequenciaBin.current) return;
                setEmissores(lista); setMetodo(credito); setErro(false);
              } catch { if (vigente() && seq === sequenciaBin.current) { setErro(true); callback.current.aoPronto(null); } }
            })();
          });
          campo.mount(`${prefixo}-${tipo}`);
        });
      } catch { clearTimeout(limite); if (vigente()) { setErro(true); setCarregando(false); callback.current.aoPronto(null); } }
    })();
    return () => {
      clearTimeout(limite); geracao.current = atual + 1;
      sdk.current = null; configuracao.current = ''; aoEncerrar(null);
      campos.forEach((campo) => { try { campo.unmount(); } catch { /* SDK cleanup is best effort. */ } });
    };
  }, [idReserva, versao, prefixo, carregarConfiguracao]);

  useEffect(() => {
    const exigeEmissor = metodo?.additional_info_needed?.includes('issuer_id');
    const pronto = !erro && !carregando && TIPOS_CAMPOS.every((tipo) => validos[tipo]) && nome.trim() !== '' && /^\d{11}$/.test(documento) && metodo && (!exigeEmissor || emissores.some((item) => String(item.id) === emissor));
    if (!pronto || !sdk.current || !metodo) { callback.current.aoPronto(null); return; }
    const mp = sdk.current;
    const atual = geracao.current;
    callback.current.aoPronto({ configuracao: configuracao.current, tokenizar: async () => {
      try {
        const token = await mp.fields.createCardToken({ cardholderName: nome.trim(), identificationType: 'CPF', identificationNumber: documento });
        if (atual !== geracao.current || !token?.id || !/^[a-zA-Z0-9_-]{8,128}$/.test(token.id)) throw new Error();
        return { caucaoTokenCartao: token.id, caucaoMetodoPagamentoId: metodo.id,
          caucaoEmissorId: exigeEmissor ? Number(emissor) : null,
          caucaoIdentificadorDispositivo: window.MP_DEVICE_SESSION_ID && /^[A-Za-z0-9_.:-]{8,128}$/.test(window.MP_DEVICE_SESSION_ID) ? window.MP_DEVICE_SESSION_ID : null };
      } catch { throw new Error(M.cartaoErro); }
    } });
  }, [erro, carregando, validos, nome, documento, metodo, emissor, emissores]);

  return <section aria-label={M.cartaoTitulo} className="mt-3 space-y-3">
    <p className="text-corpo-denso text-texto-apoio-escuro">{M.cartaoAviso}</p>
    {carregando && <output className="block text-corpo-denso text-texto-secundario">{M.cartaoCarregando}</output>}
    {erro && <div role="alert" className="space-y-3 rounded-bloco bg-erro-fundo p-4 text-corpo-denso text-erro-texto"><p>{M.cartaoErro}</p><Botao type="button" variante="contorno" tamanho="medio" disabled={bloqueado} onClick={() => { setCarregando(true); setErro(false); setMetodo(null); setValidos({}); callback.current.aoPronto(null); setVersao((n) => n + 1); }}>{M.cartaoRecarregar}</Botao></div>}
    <div ref={(elemento) => { if (elemento) elemento.inert = bloqueado; }} aria-disabled={bloqueado} className={bloqueado ? 'pointer-events-none opacity-60' : ''}>
      {TIPOS_CAMPOS.map((tipo, indice) => <div key={tipo} className="mb-3"><label className="mb-1.5 block text-corpo-denso font-semibold text-preto" htmlFor={`${prefixo}-${tipo}`}>{ROTULOS_CAMPOS[indice]} *</label><div id={`${prefixo}-${tipo}`} className="h-14 rounded-controle border border-borda-campo bg-branco p-2" /></div>)}
      <Campo rotulo={M.cartaoTitular} obrigatorio required autoComplete="off" maxLength={100} value={nome} onChange={(e) => setNome(e.target.value)} />
      <Campo rotulo={M.cartaoDocumento} obrigatorio required autoComplete="off" inputMode="numeric" maxLength={14} mascara={formatarCpf} value={formatarCpf(documento)} onChange={(e) => setDocumento(e.target.value.replace(/\D/g, ''))} />
      {metodo?.additional_info_needed?.includes('issuer_id') && <Select rotulo={M.cartaoEmissor} obrigatorio required value={emissor} onChange={(e) => setEmissor(e.target.value)} opcaoVazia={M.cartaoSelecionarEmissor} opcoes={emissores.map((item) => ({ valor: String(item.id), rotulo: item.name }))} />}
    </div>
  </section>;
}
