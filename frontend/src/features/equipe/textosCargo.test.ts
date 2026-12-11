import { describe, expect, it } from 'vitest';
import { CARGO_FUNCIONARIO, type CargoFuncionario } from '@/types/enums';
import { CARGOS_CADASTRAR_E_EDITAR_VEICULO } from '@/features/frota/permissoes';
import { CARGOS_VER_PAINEL_FINANCEIRO } from '@/features/financeiro/permissoes';
import { CARGOS_ENCERRAM_LOCACAO } from '@/features/devolucao/regras/regrasDevolucao';
import { CARGOS_APURAM_COBRANCAS_EXTRAS } from '@/features/devolucao/cobrancas/permissaoCobrancasExtras';
import { CARGOS_CONTRATO_LOCACAO } from '@/features/locacoes/contrato/permissoesContrato';
import { CARGOS_INICIAM_COM_CAUCAO } from '@/features/locacoes/retirada/regrasCaucaoRetirada';
import { CARGOS_OPERAR_MANUTENCAO } from '@/features/manutencao/permissoes';
import { CARGOS_GERIR_APOLICES, CARGOS_VER_SEGUROS } from '@/features/seguros/permissoes';
import { CARGOS_OPERAR_VENDAS, CARGOS_VER_VENDAS } from '@/features/vendas/permissoes';
import { ICONE_CARGO, RESPONSABILIDADES_CARGO } from './textosCargo';

// Lista inteira de cada cargo, travada. Mudar uma frase exige mudar este teste junto, com a fonte no código.
const LISTAS_ESPERADAS: Record<CargoFuncionario, readonly string[]> = {
  ATENDENTE: [
    'Clientes: verificar cadastros e documentos',
    'Locações: retirada com caução, contrato, encerramento e apuração de cobranças extras',
    'Reservas: acompanhar e consultar',
    'Frota: consultar os veículos',
  ],
  VENDEDOR: [
    'Vendas: negociar e efetivar a venda de seminovos',
    'Reservas e locações: acompanhar e consultar',
    'Frota: consultar os veículos',
  ],
  GESTOR_FROTA: [
    'Frota: cadastrar, editar e trocar o status dos veículos',
    'Manutenção: abrir e encerrar ordens',
    'Seguros: criar e editar apólices e acompanhar sinistros, com atualização da etapa',
    'Reservas e locações: acompanhar e consultar',
  ],
  FINANCEIRO: [
    'Financeiro: painel de cobranças e pagamentos',
    'Vendas: consultar, sem efetivar a venda',
    'Reservas e locações: acompanhar e consultar',
    'Frota: consultar os veículos',
  ],
  ADMINISTRATIVO: [
    'Seguros: apólices em consulta; sinistros com acompanhamento e atualização da etapa',
    'Reservas e locações: acompanhar e consultar',
    'Frota: consultar os veículos',
  ],
  ADMINISTRADOR: ['Acesso a todos os módulos do painel', 'Gerenciar a equipe e as cobranças extras'],
};

// Cada constante de permissão e o trecho que a frase do cargo precisa ter (ou não ter) para ela.
const PERMISSOES: readonly { nome: string; cargos: readonly CargoFuncionario[]; trecho: string }[] = [
  { nome: 'CARGOS_VER_SEGUROS', cargos: CARGOS_VER_SEGUROS, trecho: 'Seguros:' },
  { nome: 'CARGOS_GERIR_APOLICES', cargos: CARGOS_GERIR_APOLICES, trecho: 'criar e editar apólices' },
  { nome: 'CARGOS_VER_VENDAS', cargos: CARGOS_VER_VENDAS, trecho: 'Vendas:' },
  { nome: 'CARGOS_OPERAR_VENDAS', cargos: CARGOS_OPERAR_VENDAS, trecho: 'negociar e efetivar' },
  { nome: 'CARGOS_VER_PAINEL_FINANCEIRO', cargos: CARGOS_VER_PAINEL_FINANCEIRO, trecho: 'Financeiro:' },
  { nome: 'CARGOS_OPERAR_MANUTENCAO', cargos: CARGOS_OPERAR_MANUTENCAO, trecho: 'Manutenção:' },
  { nome: 'CARGOS_CADASTRAR_E_EDITAR_VEICULO', cargos: CARGOS_CADASTRAR_E_EDITAR_VEICULO, trecho: 'cadastrar, editar' },
  { nome: 'CARGOS_CONTRATO_LOCACAO', cargos: CARGOS_CONTRATO_LOCACAO, trecho: 'contrato' },
  { nome: 'CARGOS_ENCERRAM_LOCACAO', cargos: CARGOS_ENCERRAM_LOCACAO, trecho: 'encerramento' },
  { nome: 'CARGOS_INICIAM_COM_CAUCAO', cargos: CARGOS_INICIAM_COM_CAUCAO, trecho: 'retirada com caução' },
  { nome: 'CARGOS_APURAM_COBRANCAS_EXTRAS', cargos: CARGOS_APURAM_COBRANCAS_EXTRAS, trecho: 'apuração de cobranças extras' },
];

describe('RESPONSABILIDADES_CARGO', () => {
  it('trava a lista inteira de cada um dos seis cargos', () => {
    for (const cargo of CARGO_FUNCIONARIO) {
      expect(RESPONSABILIDADES_CARGO[cargo], cargo).toEqual(LISTAS_ESPERADAS[cargo]);
    }
  });

  it('cada frase de cada cargo bate com a constante CARGOS_* da feature (entra ou sai, o teste falha)', () => {
    for (const permissao of PERMISSOES) {
      for (const cargo of CARGO_FUNCIONARIO) {
        // O Administrador tem a frase de acesso total, que cobre todos os módulos: fica de fora desta conferência.
        if (cargo === 'ADMINISTRADOR') continue;
        const temFrase = RESPONSABILIDADES_CARGO[cargo].some((frase) => frase.includes(permissao.trecho));
        expect(temFrase, `${cargo} x ${permissao.nome}`).toBe(permissao.cargos.includes(cargo));
      }
    }
  });

  it('o Administrador pertence a todas as constantes de permissão', () => {
    for (const permissao of PERMISSOES) {
      expect(permissao.cargos, permissao.nome).toContain('ADMINISTRADOR');
    }
    expect(RESPONSABILIDADES_CARGO.ADMINISTRADOR).toEqual(LISTAS_ESPERADAS.ADMINISTRADOR);
  });

  it('todo cargo que não é Administrador vê Reservas e Frota (menu sem restrição de cargo)', () => {
    for (const cargo of CARGO_FUNCIONARIO) {
      if (cargo === 'ADMINISTRADOR') continue;
      expect(RESPONSABILIDADES_CARGO[cargo].some((frase) => frase.includes('Reservas')), cargo).toBe(true);
      expect(RESPONSABILIDADES_CARGO[cargo].some((frase) => frase.includes('Frota:')), cargo).toBe(true);
    }
  });

  it('nenhum texto por cargo fala em convite', () => {
    for (const cargo of CARGO_FUNCIONARIO) {
      for (const texto of RESPONSABILIDADES_CARGO[cargo]) {
        expect(texto.toLowerCase()).not.toContain('convite');
      }
    }
  });
});

describe('ICONE_CARGO', () => {
  it('tem um ícone para cada cargo, como no desenho', () => {
    for (const cargo of CARGO_FUNCIONARIO) {
      expect(ICONE_CARGO[cargo], cargo).toBeTruthy();
    }
    expect(ICONE_CARGO.ADMINISTRADOR).toBe('shield_person');
    expect(ICONE_CARGO.ATENDENTE).toBe('support_agent');
  });
});
