import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import {
  AlertTriangle,
  TrendingUp,
  Calendar,
  Users,
  Receipt,
  Scissors,
  Bell,
  Download,
  ArrowRight,
  CheckCircle2,
  PhoneCall,
  Wrench,
  DollarSign,
  Zap,
  Clock,
  CalendarSync,
  XCircle,
  ExternalLink,
  X,
  MessageSquare,
  Plus,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { obterSituacaoMensalidade } from '@/utils/mensalidadeUtils';
import { LembreteAgenda, TipoEventoAgenda } from '@/types';
import { useScrollLock } from '@/utils/scrollLock';

export default function Dashboard() {
  const {
    clientes,
    mensalidades,
    lembretes,
    addLembrete,
    marcarLembreteRealizado,
    reagendarLembrete,
    cancelarLembrete,
    gerarProximos12Meses,
  } = useData();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loadingGerar, setLoadingGerar] = useState(false);
  const [modalCorteAberto, setModalCorteAberto] = useState(false);

  // Estados dos Lembretes no Dashboard
  const [tabCompromissos, setTabCompromissos] = useState<'lembretes' | 'financeiro'>('lembretes');
  const [modalConcluirDashboard, setModalConcluirDashboard] = useState<LembreteAgenda | null>(null);
  const [obsConclusaoDashboard, setObsConclusaoDashboard] = useState('');
  const [modalReagendarDashboard, setModalReagendarDashboard] = useState<LembreteAgenda | null>(null);
  const [novaDataDashboard, setNovaDataDashboard] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [novaHoraDashboard, setNovaHoraDashboard] = useState('');
  const [motivoReagendamentoDashboard, setMotivoReagendamentoDashboard] = useState('');

  // Modal Novo Lembrete direto no Dashboard
  const [modalNovoLembreteDashboard, setModalNovoLembreteDashboard] = useState(false);
  const [novoLembreteClienteId, setNovoLembreteClienteId] = useState('');
  const [novoLembreteTipo, setNovoLembreteTipo] = useState<TipoEventoAgenda>('entrar_em_contato');
  const [novoLembreteDescricao, setNovoLembreteDescricao] = useState('');
  const [novoLembreteData, setNovoLembreteData] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [novoLembreteHora, setNovoLembreteHora] = useState('');

  useScrollLock(
    Boolean(
      modalCorteAberto ||
        modalConcluirDashboard ||
        modalReagendarDashboard ||
        modalNovoLembreteDashboard
    )
  );

  // Data de hoje e formatações com suporte estrito a fuso horário local e UTC
  const hojeObj = new Date();
  const anoLocal = hojeObj.getFullYear();
  const mesLocal = String(hojeObj.getMonth() + 1).padStart(2, '0');
  const diaLocal = String(hojeObj.getDate()).padStart(2, '0');
  const hojeLocalStr = `${anoLocal}-${mesLocal}-${diaLocal}`;
  const hojeUtcStr = hojeObj.toISOString().split('T')[0];
  const hojeStr = hojeLocalStr;

  const isDataHoje = (dataStr?: string) => {
    if (!dataStr) return false;
    const clean = dataStr.split('T')[0].trim();
    return clean === hojeLocalStr || clean === hojeUtcStr;
  };

  const mesAtualNum = hojeObj.getMonth();
  const anoAtualNum = hojeObj.getFullYear();
  const mesesAbrev = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
  ];
  const nomeMesAtual = `${mesesAbrev[mesAtualNum]}/${anoAtualNum}`;

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const formatDataBR = (dataStr?: string) => {
    if (!dataStr) return '—';
    if (dataStr.includes('-')) {
      const parts = dataStr.split('T')[0].split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dataStr;
  };

  const getTipoEventoInfo = (tipo: TipoEventoAgenda) => {
    switch (tipo) {
      case 'entrar_em_contato':
        return { rotulo: 'Entrar em contato', cor: 'bg-blue-50 text-blue-700 border-blue-200', icon: PhoneCall };
      case 'confirmar_manutencao':
        return { rotulo: 'Confirmar manutenção', cor: 'bg-amber-50 text-amber-800 border-amber-200', icon: Wrench };
      case 'pagamento_prometido':
        return { rotulo: 'Pagamento prometido', cor: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: DollarSign };
      case 'visita_tecnica':
        return { rotulo: 'Visita técnica', cor: 'bg-purple-50 text-purple-700 border-purple-200', icon: Zap };
      default:
        return { rotulo: 'Outro agendamento', cor: 'bg-slate-100 text-slate-700 border-slate-300', icon: Bell };
    }
  };

  // 1. EM ATRASO (INADIMPLÊNCIA)
  const mensalidadesAtrasadas = mensalidades.filter(
    (m) => obterSituacaoMensalidade(m).tipo === 'em_atraso'
  );
  const totalAtrasado = mensalidadesAtrasadas.reduce((acc, m) => acc + m.valorFinal, 0);

  // 2. RECEBIDO HOJE
  const baixasHojeList = mensalidades.filter(
    (m) => m.status === 'pago' && m.dataPagamento === hojeStr
  );
  const totalRecebidoHoje = baixasHojeList.reduce((acc, m) => acc + m.valorFinal, 0);
  const qtdBaixasHoje = baixasHojeList.length;

  // 3. RECEBIDO NO MÊS
  const baixasMesList = mensalidades.filter((m) => {
    if (m.status !== 'pago') return false;
    if (m.dataPagamento) {
      const d = new Date(m.dataPagamento);
      return d.getMonth() === mesAtualNum && d.getFullYear() === anoAtualNum;
    }
    const [mes, ano] = m.referencia.split('/');
    return parseInt(mes) === mesAtualNum + 1 && parseInt(ano) === anoAtualNum;
  });
  const totalRecebidoMes = baixasMesList.reduce((acc, m) => acc + m.valorFinal, 0);
  const qtdBaixasMes = baixasMesList.length;

  // 4. ATIVOS / CORTADOS / CANCELADOS
  const clientesAtivos = clientes.filter((c) => c.statusSinal === 'ativo' || c.statusSinal === 'desbloqueio_confianca').length;
  const clientesCortados = clientes.filter((c) => c.statusSinal === 'bloqueado').length;
  const clientesCancelados = clientes.filter((c) => c.statusSinal === 'cancelado' || c.status === 'inativo').length;

  // 5. CLIENTES PARA CORTE (60+ DIAS)
  // Assinantes com faturas vencidas há mais de 60 dias ou 2 ou mais faturas atrasadas
  const clientesParaCorte60 = clientes.filter((cliente) => {
    if (cliente.statusSinal === 'bloqueado' || cliente.statusSinal === 'cancelado') return false;
    const faturasAtrasadas = mensalidades.filter(
      (m) => m.clienteId === cliente.id && obterSituacaoMensalidade(m).tipo === 'em_atraso'
    );
    if (faturasAtrasadas.length >= 2) return true;

    return faturasAtrasadas.some((f) => {
      const venc = new Date(f.vencimento);
      const diffDias = Math.floor((hojeObj.getTime() - venc.getTime()) / (1000 * 60 * 60 * 24));
      return diffDias >= 60;
    });
  });

  // 7. COMPROMISSOS DO DIA
  // Agendamentos e Lembretes da Agenda para hoje (permanecem visíveis durante todo o dia)
  // REGRA: Quando reagendar um compromisso e a data do reagendamento não for a data de "hoje",
  // ele deve sair de compromissos do dia e só aparecer novamente quando for o dia correto do reagendamento.
  const lembretesHoje = lembretes.filter((l) => {
    if (!l.dataAgendada) return false;
    if (l.status === 'cancelado') return false;

    const clean = l.dataAgendada.split('T')[0].trim();

    // 1. Data agendada / reagendada é hoje (fuso local ou UTC)
    const isHoje =
      isDataHoje(clean) ||
      clean === hojeLocalStr ||
      clean === hojeUtcStr ||
      clean === hojeStr;

    if (isHoje) return true;

    // 2. Se a data for posterior a hoje (reagendamento no futuro),
    // NUNCA exibe no compromisso do dia. Só aparecerá no dia correto do reagendamento.
    if (clean > hojeLocalStr || clean > hojeUtcStr) {
      return false;
    }

    // 3. Lembretes pendentes que venceram antes de hoje e ainda não foram reagendados para data futura nem concluídos
    if (l.status === 'pendente' && !l.dataAnteriorReagendada && (clean < hojeLocalStr && clean < hojeUtcStr)) {
      return true;
    }

    return false;
  });
  const lembretesHojePendentes = lembretesHoje.filter(
    (l) => l.status === 'pendente' || l.status === 'reagendado'
  );
  const lembretesHojeRealizados = lembretesHoje.filter((l) => l.status === 'realizado');

  // Faturas com vencimento hoje
  const faturasHoje = mensalidades
    .filter((m) => obterSituacaoMensalidade(m).tipo === 'vence_hoje')
    .map((m) => ({
      tipo: 'Mensalidade',
      clienteNome: m.clienteNome,
      clienteId: m.clienteId,
      numeroContrato: m.numeroContrato,
      descricao: `Fatura Ref: ${m.referencia} de ${formatBRL(m.valorFinal)} (Vence Hoje)`,
      valor: m.valorFinal,
    }));
  const compromissosFinanceirosHoje = [...faturasHoje];
  const compromissosHoje = [...lembretesHoje, ...compromissosFinanceirosHoje];

  // 8. PREVISÃO DE RECEBIMENTO NESTE MÊS
  const faturasPrevisaoMes = mensalidades.filter((m) => {
    if (m.status !== 'pendente') return false;
    const d = new Date(m.vencimento);
    return d.getMonth() === mesAtualNum && d.getFullYear() === anoAtualNum;
  });
  const totalPrevistoMes = faturasPrevisaoMes.reduce((acc, m) => acc + m.valorFinal, 0);

  const handleGerar12Meses = () => {
    setLoadingGerar(true);
    try {
      gerarProximos12Meses();
    } finally {
      setLoadingGerar(false);
    }
  };

  const handleExportarExcelPrevisao = () => {
    if (faturasPrevisaoMes.length === 0) {
      toast.info('Nenhuma previsão de faturas pendentes para exportar neste mês.');
      return;
    }

    const headers = 'Contrato;Assinante;Referência;Vencimento;Valor;Status\n';
    const rows = faturasPrevisaoMes
      .map(
        (f) =>
          `${f.numeroContrato};${f.clienteNome};${f.referencia};${f.vencimento};${f.valorFinal.toFixed(2)};${f.status}`
      )
      .join('\n');

    const csvContent = headers + rows;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `previsao_recebimento_${nomeMesAtual.replace('/', '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Previsão de faturas exportada com sucesso em Excel (CSV)!');
  };

  return (
    <div className="space-y-5">
      {/* Top Header / Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Dashboard
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Visão geral da operação, faturamento e sinais.
          </p>
        </div>

        <button
          onClick={handleGerar12Meses}
          disabled={loadingGerar}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
        >
          {loadingGerar ? 'Gerando...' : 'Gerar próximos 12 meses'}
        </button>
      </div>

      {/* Row of 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: EM ATRASO (INADIMPLÊNCIA) */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-colors">
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Inadimplência (Em atraso)
            </span>
            <div className="p-1 rounded-md bg-rose-50 text-rose-600 border border-rose-200/60">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(totalAtrasado)}
            </p>
            <button
              onClick={() => navigate('/mensalidades')}
              className="text-[11px] text-slate-500 hover:text-blue-600 mt-1 block text-left transition-colors font-medium cursor-pointer"
            >
              Ver {mensalidadesAtrasadas.length} títulos atrasados &rarr;
            </button>
          </div>
        </div>

        {/* Card 2: RECEBIDO HOJE */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-colors">
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Recebido hoje
            </span>
            <div className="p-1 rounded-md bg-emerald-50 text-emerald-600 border border-emerald-200/60">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(totalRecebidoHoje)}
            </p>
            <button
              onClick={() => navigate('/relatorios')}
              className="text-[11px] text-slate-500 hover:text-blue-600 mt-1 block text-left transition-colors font-medium cursor-pointer"
            >
              {qtdBaixasHoje} baixas hoje &bull; relatório &rarr;
            </button>
          </div>
        </div>

        {/* Card 3: RECEBIDO NO MÊS */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-colors">
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Recebido no mês
            </span>
            <div className="p-1 rounded-md bg-blue-50 text-blue-600 border border-blue-200/60">
              <Calendar className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(totalRecebidoMes)}
            </p>
            <button
              onClick={() => navigate('/relatorios')}
              className="text-[11px] text-slate-500 hover:text-blue-600 mt-1 block text-left transition-colors font-medium cursor-pointer"
            >
              {qtdBaixasMes} baixas &bull; {nomeMesAtual} &rarr;
            </button>
          </div>
        </div>

        {/* Card 4: ATIVOS / CORTADOS / CANCELADOS */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-colors">
          <div className="flex items-start justify-between">
            <span className="text-[11px] font-semibold text-slate-500">
              Assinantes (Ativos/Corte/Canc)
            </span>
            <div className="p-1 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl font-bold font-mono tabular-nums text-slate-900 tracking-tight">
              {clientesAtivos} / {clientesCortados} / {clientesCancelados}
            </p>
            <span className="text-[11px] text-slate-500 mt-1 block">
              Total: {clientes.length} assinantes
            </span>
          </div>
        </div>
      </div>

      {/* Section 1: Clientes para corte (60+ dias) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-rose-50 text-rose-500 border border-rose-100 flex items-center justify-center shrink-0">
            <Scissors className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm">
              Clientes para corte (60+ dias)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {clientesParaCorte60.length} clientes atingiram o limite de atraso.
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            if (clientesParaCorte60.length > 0) {
              setModalCorteAberto(true);
            } else {
              navigate('/clientes');
            }
          }}
          className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
        >
          Ver lista <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {/* Section 2: Compromissos do dia */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 border border-purple-200 flex items-center justify-center shrink-0 shadow-2xs">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                Compromissos do Dia
                {lembretesHojePendentes.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                    {lembretesHojePendentes.length} pendente(s)
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lembretesHoje.length} agendamento(s) para hoje &bull; {compromissosFinanceirosHoje.length} vencimento(s) financeiro(s)
              </p>
            </div>
          </div>

          {/* Abas / Switcher de Visualização e Botão de Novo Lembrete */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setTabCompromissos('lembretes')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  tabCompromissos === 'lembretes'
                    ? 'bg-white text-purple-700 shadow-2xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Bell className="w-3.5 h-3.5 text-purple-600" />
                Lembretes &amp; Agenda ({lembretesHoje.length})
              </button>

              <button
                type="button"
                onClick={() => setTabCompromissos('financeiro')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                  tabCompromissos === 'financeiro'
                    ? 'bg-white text-blue-700 shadow-2xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Receipt className="w-3.5 h-3.5 text-blue-600" />
                Vencimentos Hoje ({compromissosFinanceirosHoje.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const d = new Date();
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                setNovoLembreteData(`${y}-${m}-${day}`);
                setNovoLembreteHora('');
                setNovoLembreteDescricao('');
                setNovoLembreteTipo('entrar_em_contato');
                setNovoLembreteClienteId(clientes[0]?.id || '');
                setModalNovoLembreteDashboard(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-colors shadow-2xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Lembrete
            </button>
          </div>
        </div>

        {/* Visualização de Lembretes & Agenda */}
        {tabCompromissos === 'lembretes' && (
          <div className="space-y-2.5">
            {lembretesHoje.length === 0 ? (
              <div className="text-center py-8 px-4 text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200 flex flex-col items-center">
                <Bell className="w-7 h-7 text-slate-300 mb-1.5" />
                <p className="font-semibold text-slate-700">Nenhum lembrete ou agendamento para hoje.</p>
                <p className="text-slate-500 mt-0.5 max-w-md">
                  Os compromissos cadastrados na aba Lembretes dos clientes ou criados aqui ficam disponíveis durante todo o dia.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const d = new Date();
                    const y = d.getFullYear();
                    const m = String(d.getMonth() + 1).padStart(2, '0');
                    const day = String(d.getDate()).padStart(2, '0');
                    setNovoLembreteData(`${y}-${m}-${day}`);
                    setNovoLembreteHora('');
                    setNovoLembreteDescricao('');
                    setNovoLembreteTipo('entrar_em_contato');
                    setNovoLembreteClienteId(clientes[0]?.id || '');
                    setModalNovoLembreteDashboard(true);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-2xs cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar Lembrete Agora
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {lembretesHoje.map((item) => {
                  const tipoInfo = getTipoEventoInfo(item.tipoEvento);
                  const IconTipo = tipoInfo.icon;
                  const isPendente = item.status === 'pendente';
                  const isRealizado = item.status === 'realizado';
                  const isReagendado = item.status === 'reagendado';

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        isRealizado
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : isReagendado
                          ? 'bg-indigo-50/40 border-indigo-200'
                          : 'bg-white border-slate-200 shadow-2xs hover:border-purple-300'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                        <div className="space-y-1.5 flex-1 min-w-0">
                          {/* Linha de Badges */}
                          <div className="flex items-center flex-wrap gap-2 text-xs">
                            {/* Horário */}
                            <span className="font-mono font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md border border-slate-200 text-[11px] flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-500" />
                              {item.horaAgendada ? item.horaAgendada : 'Dia todo'}
                            </span>

                            {/* Tipo do Evento */}
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold text-[10px] border ${tipoInfo.cor}`}>
                              <IconTipo className="w-3 h-3" />
                              {item.tipoEventoRotulo}
                            </span>

                            {/* Status */}
                            {isPendente && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-300 font-bold text-[10px]">
                                <Clock className="w-3 h-3 text-amber-600" />
                                Pendente
                              </span>
                            )}
                            {isRealizado && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[10px]">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Concluído
                              </span>
                            )}
                            {isReagendado && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-300 font-bold text-[10px]">
                                <CalendarSync className="w-3 h-3 text-indigo-600" />
                                Reagendado
                              </span>
                            )}
                          </div>

                          {/* Assinante e Contrato */}
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => navigate(`/clientes/${item.clienteId}?aba=lembretes`)}
                              className="font-extrabold text-slate-900 text-xs hover:text-blue-600 hover:underline flex items-center gap-1 text-left cursor-pointer"
                              title="Abrir ficha do assinante na aba Lembretes"
                            >
                              {item.clienteNome}
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </button>
                            <span className="text-[11px] text-slate-500 font-mono">
                              ({item.numeroContrato})
                            </span>
                          </div>

                          {/* O que é para ser lembrado */}
                          <p className="text-xs text-slate-700 bg-slate-50/80 p-2 rounded-lg border border-slate-100 font-medium">
                            {item.descricao}
                          </p>

                          {/* Observação de Conclusão ou Reagendamento */}
                          {isRealizado && (
                            <p className="text-[11px] text-emerald-800 font-medium italic">
                              ✓ Concluído por {item.concluidoPor || 'Atendente'}{item.observacaoConclusao ? `: "${item.observacaoConclusao}"` : ''}
                            </p>
                          )}
                          {isReagendado && (
                            <p className="text-[11px] text-indigo-800 font-medium italic">
                              📅 Reagendado para {formatDataBR(item.dataAgendada)}{item.motivoReagendamento ? `: "${item.motivoReagendamento}"` : ''}
                            </p>
                          )}
                        </div>

                        {/* Botões de Ação na direita */}
                        <div className="flex items-center sm:flex-col gap-1.5 shrink-0 self-end sm:self-center">
                          {(isPendente || isReagendado) && (
                            <button
                              type="button"
                              onClick={() => {
                                setModalConcluirDashboard(item);
                                setObsConclusaoDashboard('');
                              }}
                              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs w-full"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Marcar Realizado
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setModalReagendarDashboard(item);
                              setNovaDataDashboard(hojeLocalStr);
                              setNovaHoraDashboard(item.horaAgendada || '');
                              setMotivoReagendamentoDashboard('');
                            }}
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer border border-slate-300 w-full"
                          >
                            <CalendarSync className="w-3.5 h-3.5" />
                            Reagendar
                          </button>

                          <button
                            type="button"
                            onClick={() => navigate(`/clientes/${item.clienteId}?aba=lembretes`)}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1 text-slate-500 hover:text-slate-800 text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            Ver Ficha <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Visualização de Vencimentos Financeiros Hoje */}
        {tabCompromissos === 'financeiro' && (
          <div className="space-y-2">
            {compromissosFinanceirosHoje.length === 0 ? (
              <p className="text-xs text-slate-400 pl-1 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                Nenhuma fatura vencendo hoje.
              </p>
            ) : (
              <div className="space-y-1.5">
                {compromissosFinanceirosHoje.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs py-2 px-3 bg-slate-50 rounded-lg border border-slate-200 hover:bg-slate-100/70 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-blue-100 text-blue-800">
                        {item.tipo}
                      </span>
                      <span className="font-medium text-slate-800">
                        <strong>{item.clienteNome}</strong> ({item.numeroContrato}) &bull; {item.descricao}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-slate-900 font-mono">
                        {formatBRL(item.valor)}
                      </span>
                      {item.clienteId && (
                        <button
                          type="button"
                          onClick={() => navigate(`/clientes/${item.clienteId}`)}
                          className="text-blue-600 hover:underline text-[11px] font-semibold cursor-pointer"
                        >
                          Ver
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 3: Previsão de recebimento — Mês/Ano */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Previsão de recebimento &mdash; {nomeMesAtual}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                A vencer neste mês &bull; total previsto <strong className="text-slate-700">{formatBRL(totalPrevistoMes)}</strong>
              </p>
            </div>
          </div>

          <button
            onClick={handleExportarExcelPrevisao}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <Download className="w-3.5 h-3.5" />
            Excel
          </button>
        </div>

        <div className="pt-2">
          {faturasPrevisaoMes.length === 0 ? (
            <p className="text-xs text-slate-400 pl-1">
              Nenhum recebimento previsto para este mês.
            </p>
          ) : (
            <div className="text-xs text-slate-600 pl-1 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              <span>
                <strong>{faturasPrevisaoMes.length}</strong> fatura(s) a vencer neste mês totalizando{' '}
                <strong className="text-slate-900">{formatBRL(totalPrevistoMes)}</strong>.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Section 4: 2 Quick Navigation Bottom Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
        {/* Card: Clientes */}
        <div
          onClick={() => navigate('/clientes')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:border-blue-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-600 group-hover:text-blue-600 transition-colors" />
            <h4 className="font-bold text-slate-900 text-sm">Clientes</h4>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Cadastre, edite e consulte a base completa.
          </p>
        </div>

        {/* Card: Mensalidades */}
        <div
          onClick={() => navigate('/mensalidades')}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs hover:border-blue-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-600 group-hover:text-blue-600 transition-colors" />
            <h4 className="font-bold text-slate-900 text-sm">Mensalidades</h4>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Baixa de pagamentos com valor, forma e recebedor.
          </p>
        </div>
      </div>

      {/* Modal Lista de Clientes para Corte (60+ dias) */}
      {modalCorteAberto && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl max-h-[92vh] flex flex-col overflow-hidden my-auto shadow-2xl text-xs">
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                  <Scissors className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Assinantes para Corte de Sinal (60+ dias de atraso)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {clientesParaCorte60.length} cliente(s) nesta situação
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalCorteAberto(false)}
                className="text-slate-400 hover:text-slate-700 font-bold px-2 py-1 cursor-pointer"
              >
                &times;
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-2">
              {clientesParaCorte60.map((cli) => (
                <div
                  key={cli.id}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between"
                >
                  <div>
                    <span className="font-bold text-slate-900 text-xs">{cli.nome}</span>
                    <span className="text-[11px] text-slate-500 ml-2 font-mono">({cli.numeroContrato})</span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Telefone: {cli.telefone} &bull; Plano: {cli.planoTV}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setModalCorteAberto(false);
                      navigate(`/clientes/${cli.id}`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs cursor-pointer"
                  >
                    Ver Assinante
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end px-5 py-3 border-t border-slate-100 bg-white shrink-0">
              <button
                onClick={() => setModalCorteAberto(false)}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CONCLUIR COMPROMISSO DO DASHBOARD */}
      {modalConcluirDashboard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto overscroll-contain animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden my-auto shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Concluir Compromisso</h3>
                  <p className="text-xs text-slate-500">
                    {modalConcluirDashboard.clienteNome} ({modalConcluirDashboard.numeroContrato})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalConcluirDashboard(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Tipo de Evento:</span>
                  <span className="font-bold text-slate-800">{modalConcluirDashboard.tipoEventoRotulo}</span>
                </div>
                <p className="text-slate-700 font-medium pt-1 border-t border-slate-200/60">
                  {modalConcluirDashboard.descricao}
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  marcarLembreteRealizado(modalConcluirDashboard.id, obsConclusaoDashboard);
                  setModalConcluirDashboard(null);
                }}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Observações da Realização (opcional):
                  </label>
                  <textarea
                    rows={3}
                    value={obsConclusaoDashboard}
                    onChange={(e) => setObsConclusaoDashboard(e.target.value)}
                    placeholder="Ex: Assinante atendeu e confirmou o pagamento via Pix até o fim do dia..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-emerald-500 text-slate-900 text-xs resize-none placeholder:text-slate-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalConcluirDashboard(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirmar Realizado
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL REAGENDAR COMPROMISSO DO DASHBOARD */}
      {modalReagendarDashboard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto overscroll-contain animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden my-auto shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                  <CalendarSync className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Reagendar Compromisso</h3>
                  <p className="text-xs text-slate-500">
                    {modalReagendarDashboard.clienteNome} &bull; Data atual: {formatDataBR(modalReagendarDashboard.dataAgendada)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalReagendarDashboard(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Compromisso:</span>
                <p className="text-slate-800 font-medium">{modalReagendarDashboard.descricao}</p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!novaDataDashboard) {
                    toast.error('Informe a nova data para o reagendamento.');
                    return;
                  }
                  reagendarLembrete(
                    modalReagendarDashboard.id,
                    novaDataDashboard,
                    novaHoraDashboard.trim() || undefined,
                    motivoReagendamentoDashboard.trim() || undefined
                  );
                  setModalReagendarDashboard(null);
                }}
                className="space-y-4 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Nova Data: <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={novaDataDashboard}
                      onChange={(e) => setNovaDataDashboard(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-indigo-500 text-slate-900 text-xs font-mono font-bold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Novo Horário:
                    </label>
                    <input
                      type="time"
                      value={novaHoraDashboard}
                      onChange={(e) => setNovaHoraDashboard(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-indigo-500 text-slate-900 text-xs font-mono font-bold bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Motivo do Reagendamento (opcional):
                  </label>
                  <textarea
                    rows={2}
                    value={motivoReagendamentoDashboard}
                    onChange={(e) => setMotivoReagendamentoDashboard(e.target.value)}
                    placeholder="Ex: Assinante pediu para contatar após as 14h..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-indigo-500 text-slate-900 text-xs resize-none placeholder:text-slate-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalReagendarDashboard(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                  >
                    <CalendarSync className="w-3.5 h-3.5" />
                    Salvar Reagendamento
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal Novo Lembrete / Agendamento Direto no Dashboard */}
      {modalNovoLembreteDashboard && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 my-auto">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-purple-50/70 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-purple-600 text-white flex items-center justify-center shadow-xs">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Novo Agendamento / Lembrete</h3>
                  <p className="text-[11px] text-slate-500">Agende compromissos, ligações e cobranças no sistema</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalNovoLembreteDashboard(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!novoLembreteDescricao.trim()) {
                  toast.error('Informe a descrição do lembrete.');
                  return;
                }
                const cli = clientes.find((c) => c.id === novoLembreteClienteId) || clientes[0];
                if (!cli) {
                  toast.error('Nenhum cliente selecionado.');
                  return;
                }
                const rotulo = getTipoEventoInfo(novoLembreteTipo).rotulo;
                addLembrete({
                  clienteId: cli.id,
                  clienteNome: cli.nome,
                  numeroContrato: cli.numeroContrato,
                  telefone: cli.telefone,
                  dataAgendada: novoLembreteData,
                  horaAgendada: novoLembreteHora.trim() || undefined,
                  tipoEvento: novoLembreteTipo,
                  tipoEventoRotulo: rotulo,
                  descricao: novoLembreteDescricao.trim(),
                  criadoPor: user && typeof user === 'object' ? user.name : 'Atendente',
                });
                setModalNovoLembreteDashboard(false);
                setTabCompromissos('lembretes');
              }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden text-xs"
            >
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-4">
                {/* Seleção do Cliente */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Assinante / Cliente: <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={novoLembreteClienteId}
                    onChange={(e) => setNovoLembreteClienteId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-medium"
                  >
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.numeroContrato} - {c.nome} ({c.telefone || 'Sem tel'})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Seleção do Tipo de Evento */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">
                    Tipo de Compromisso: <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'entrar_em_contato' as TipoEventoAgenda, label: 'Entrar em Contato', icon: PhoneCall },
                      { id: 'confirmar_manutencao' as TipoEventoAgenda, label: 'Confirmar Manutenção', icon: Wrench },
                      { id: 'pagamento_prometido' as TipoEventoAgenda, label: 'Pagamento Prometido', icon: DollarSign },
                      { id: 'visita_tecnica' as TipoEventoAgenda, label: 'Visita Técnica', icon: Zap },
                      { id: 'outro' as TipoEventoAgenda, label: 'Outro Agendamento', icon: Bell },
                    ].map((item) => {
                      const Icon = item.icon;
                      const isSelected = novoLembreteTipo === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setNovoLembreteTipo(item.id)}
                          className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 text-center transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-purple-50 border-purple-500 text-purple-900 font-bold shadow-2xs'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <Icon className={`w-4 h-4 ${isSelected ? 'text-purple-600' : 'text-slate-400'}`} />
                          <span className="text-[11px] leading-tight">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Data e Horário */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Data do Compromisso: <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={novoLembreteData}
                      onChange={(e) => setNovoLembreteData(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-purple-500 text-slate-900 text-xs font-mono font-bold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Horário (opcional):
                    </label>
                    <input
                      type="time"
                      value={novoLembreteHora}
                      onChange={(e) => setNovoLembreteHora(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-purple-500 text-slate-900 text-xs font-mono font-bold bg-white"
                    />
                  </div>
                </div>

                {/* Descrição */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Descrição detalhada: <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={novoLembreteDescricao}
                    onChange={(e) => setNovoLembreteDescricao(e.target.value)}
                    placeholder="Ex: Assinante solicitou retorno sobre liberação dos canais ou visita técnica..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-purple-500 text-slate-900 text-xs resize-none placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 px-4 sm:px-5 py-3 border-t border-slate-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setModalNovoLembreteDashboard(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Salvar Lembrete
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
