import { Mensalidade } from '@/types';

export type TipoSituacaoMensalidade = 'pago' | 'em_dia' | 'vence_hoje' | 'em_atraso' | 'cancelado';

export interface InfoSituacaoMensalidade {
  tipo: TipoSituacaoMensalidade;
  label: string; // "Pago" | "Em Dia" | "Vence Hoje" | "Em Atraso" | "Cancelado"
  badgeClass: string;
  dotClass: string;
  diasAtraso?: number;
}

/**
 * Normaliza qualquer formato de data (DD/MM/YYYY ou YYYY-MM-DD) para YYYY-MM-DD
 */
export function normalizarDataIso(dataStr?: string): string {
  if (!dataStr) return '';
  const limpa = dataStr.trim();
  if (limpa.includes('/')) {
    const parts = limpa.split('/');
    if (parts.length === 3) {
      const dia = parts[0].padStart(2, '0');
      const mes = parts[1].padStart(2, '0');
      const ano = parts[2];
      return `${ano}-${mes}-${dia}`;
    }
  }
  if (limpa.includes('-')) {
    const parts = limpa.split('-');
    if (parts.length === 3) {
      const ano = parts[0];
      const mes = parts[1].padStart(2, '0');
      const dia = parts[2].padStart(2, '0');
      return `${ano}-${mes}-${dia}`;
    }
  }
  return limpa;
}

/**
 * Retorna a data atual no formato YYYY-MM-DD considerando o horário local
 */
export function obterHojeIso(): string {
  const agora = new Date();
  const ano = agora.getFullYear();
  const mes = String(agora.getMonth() + 1).padStart(2, '0');
  const dia = String(agora.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Calcula a quantidade de dias em atraso entre a data de vencimento e hoje
 */
export function calcularDiasAtraso(vencimentoStr?: string): number {
  if (!vencimentoStr) return 0;
  const vencIso = normalizarDataIso(vencimentoStr);
  const hojeIso = obterHojeIso();
  if (!vencIso || vencIso >= hojeIso) return 0;

  const [aAno, aMes, aDia] = hojeIso.split('-').map(Number);
  const [vAno, vMes, vDia] = vencIso.split('-').map(Number);
  const dtHoje = new Date(aAno, aMes - 1, aDia);
  const dtVenc = new Date(vAno, vMes - 1, vDia);

  const diffMs = dtHoje.getTime() - dtVenc.getTime();
  const dias = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(1, dias);
}

/**
 * Determina a situação exata da fatura/mensalidade:
 * - Se já estiver paga -> "Pago"
 * - Se estiver cancelada -> "Cancelado"
 * - Se a fatura ainda não vencer -> "Em Dia"
 * - Se vence HOJE -> "Vence Hoje"
 * - Se estiver vencida -> "Em Atraso" (inclui quantidade de dias)
 */
export function obterSituacaoMensalidade(
  m: Pick<Mensalidade, 'status' | 'vencimento'> & { dataPagamento?: string }
): InfoSituacaoMensalidade {
  // 1. Faturas liquidadas
  if (m.status === 'pago') {
    return {
      tipo: 'pago',
      label: 'Pago',
      badgeClass: 'text-emerald-700 bg-emerald-50 border border-emerald-200',
      dotClass: 'bg-emerald-500',
    };
  }

  // 2. Faturas canceladas
  if (m.status === 'cancelado') {
    return {
      tipo: 'cancelado',
      label: 'Cancelado',
      badgeClass: 'text-slate-600 bg-slate-100 border border-slate-200',
      dotClass: 'bg-slate-400',
    };
  }

  // 3. Faturas em aberto (pendentes ou atrasadas): compara data de vencimento com hoje
  const vencIso = normalizarDataIso(m.vencimento);
  const hojeIso = obterHojeIso();

  if (!vencIso) {
    return {
      tipo: 'em_dia',
      label: 'Em Dia',
      badgeClass: 'text-sky-700 bg-sky-50 border border-sky-200',
      dotClass: 'bg-sky-500',
    };
  }

  // Vence exatamente hoje
  if (vencIso === hojeIso) {
    return {
      tipo: 'vence_hoje',
      label: 'Vence Hoje',
      badgeClass: 'text-amber-800 bg-amber-50 border border-amber-200 font-semibold',
      dotClass: 'bg-amber-500',
    };
  }

  // Já venceu (data de vencimento anterior à data de hoje)
  if (vencIso < hojeIso) {
    const dias = calcularDiasAtraso(vencIso);
    return {
      tipo: 'em_atraso',
      label: dias === 1 ? 'Em Atraso (1 dia)' : `Em Atraso (${dias} dias)`,
      badgeClass: 'text-rose-700 bg-rose-50 border border-rose-200 font-semibold',
      dotClass: 'bg-rose-500',
      diasAtraso: dias,
    };
  }

  // Ainda não venceu (data futura)
  return {
    tipo: 'em_dia',
    label: 'Em Dia',
    badgeClass: 'text-sky-700 bg-sky-50 border border-sky-200 font-semibold',
    dotClass: 'bg-sky-500',
  };
}

/**
 * Obtém a quantidade máxima de dias em atraso entre todas as mensalidades em aberto do assinante
 */
export function obterDiasAtrasoCliente(
  mensalidades: Mensalidade[],
  clienteId: string
): number {
  const faturasDoCliente = mensalidades.filter(
    (m) => m.clienteId === clienteId && m.status !== 'pago' && m.status !== 'cancelado'
  );
  let maxDias = 0;
  for (const f of faturasDoCliente) {
    const sit = obterSituacaoMensalidade(f);
    if (sit.tipo === 'em_atraso' && sit.diasAtraso && sit.diasAtraso > maxDias) {
      maxDias = sit.diasAtraso;
    }
  }
  return maxDias;
}
