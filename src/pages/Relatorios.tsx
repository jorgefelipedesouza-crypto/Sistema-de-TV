import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '@/context/DataContext';
import {
  Download,
  Printer,
  Calendar,
  AlertTriangle,
  CheckCircle,
  Scissors,
  Wrench,
  Users,
  Mail,
  Send,
  FileSpreadsheet,
  Check,
  Clock,
  ShieldCheck,
  RefreshCw,
  Database,
  HardDrive,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import {
  getUltimos6Meses,
  gerarDadosPlanilhaExcel,
  baixarPlanilhaExcelBackup,
  enviarBackupPorEmail,
  calcularProximoSabado2359,
  DEFAULT_BACKUP_CONFIG,
  BackupEmailConfig,
  DailyBackupSnapshot,
  baixarSnapshotDiarioExcel,
  baixarSnapshotDiarioJSON,
} from '@/utils/excelBackup';

const OPCOES_BLOCOS = [
  'HAIVA',
  'B AMARAL',
  'PAPELANDIA',
  'JD CACHOEIRA',
  'ADRIANOPOLIS',
  'CORUMBA 1',
  'CORUMBA 2',
  'CORUMBA 3',
  'CORUMBA 4',
  'CORUMBA 5',
  'CORUMBA 6',
  'CORUMBA 7',
];

export default function Relatorios() {
  const {
    clientes,
    mensalidades,
    servicosComissao,
    snapshotsDiarios,
    salvarBackupDiarioManual,
  } = useData();
  const [searchParams] = useSearchParams();

  // Aba selecionada (inadimplencia, recebimentos, corte60, servicos, bloco, backup_email)
  const [abaAtiva, setAbaAtiva] = useState<
    'inadimplencia' | 'recebimentos' | 'corte60' | 'servicos' | 'bloco' | 'backup_email'
  >(() => {
    const param = searchParams.get('aba');
    if (param === 'backup_email') return 'backup_email';
    return 'bloco';
  });

  useEffect(() => {
    const param = searchParams.get('aba');
    if (param === 'backup_email') {
      setAbaAtiva('backup_email');
    }
  }, [searchParams]);

  // Estados para a aba Backup Semanal por E-mail
  const [backupConfig, setBackupConfig] = useState<BackupEmailConfig>(() => {
    const saved = localStorage.getItem('tv_backup_email_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (!parsed.proximoEnvio) parsed.proximoEnvio = calcularProximoSabado2359();
        return parsed;
      } catch {
        // fallback
      }
    }
    return {
      ...DEFAULT_BACKUP_CONFIG,
      proximoEnvio: calcularProximoSabado2359(),
    };
  });

  const [inputEmail, setInputEmail] = useState(backupConfig.emailDestino);
  const [enviandoEmail, setEnviandoEmail] = useState(false);
  const [logsEnvio, setLogsEnvio] = useState<any[]>(() => {
    const saved = localStorage.getItem('tv_backup_email_logs');
    return saved ? JSON.parse(saved) : [];
  });

  // Filtros da aba Bloco
  const [blocoSelecionado, setBlocoSelecionado] = useState('todos');

  // Filtros da aba Recebimentos
  const [filtroMesRecebimento, setFiltroMesRecebimento] = useState('2026-10');

  // Filtros da aba Instalações & Serviços
  const [filtroTecnico, setFiltroTecnico] = useState('todos');

  const hoje = new Date();
  const hojeStr = hoje.toISOString().split('T')[0];

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const formatDataBR = (dataStr?: string) => {
    if (!dataStr) return '—';
    if (dataStr.includes('-')) {
      const parts = dataStr.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dataStr;
  };

  const handleImprimir = () => {
    window.print();
  };

  // ==========================================
  // 1. ABA BLOCO
  // ==========================================
  const clientesDoBloco = clientes.filter((c) => {
    if (blocoSelecionado === 'todos') return true;
    return c.bloco === blocoSelecionado;
  });

  const exportarCSVBloco = () => {
    if (clientesDoBloco.length === 0) {
      toast.info('Nenhum cliente para exportar neste bloco.');
      return;
    }

    const headers = 'Nome;Endereco;Bloco;DiaVencimento;ValorMensal;Status;SaldoVencido\n';
    const rows = clientesDoBloco
      .map((c) => {
        const faturasAtrasadas = mensalidades.filter(
          (m) => m.clienteId === c.id && m.status === 'atrasado'
        );
        const saldoVencido = faturasAtrasadas.reduce((acc, m) => acc + m.valorFinal, 0);
        const enderecoLimpo = (c.endereco || `${c.logradouro || ''}, ${c.numero || ''}`).replace(/;/g, ',');
        return `"${c.nome}";"${enderecoLimpo}";"${c.bloco || ''}";${c.diaVencimento || 10};${c.valorMensalidadePlano.toFixed(2)};"${c.statusSinal}";${saldoVencido.toFixed(2)}`;
      })
      .join('\n');

    const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_bloco_${blocoSelecionado}_${hojeStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório do bloco exportado em CSV!');
  };

  // ==========================================
  // 2. ABA INADIMPLÊNCIA
  // ==========================================
  const clientesInadimplentes = clientes.filter((c) => {
    const faturas = mensalidades.filter((m) => m.clienteId === c.id && m.status === 'atrasado');
    return faturas.length > 0;
  });

  const totalInadimplencia = mensalidades
    .filter((m) => m.status === 'atrasado')
    .reduce((acc, m) => acc + m.valorFinal, 0);

  const exportarCSVInadimplencia = () => {
    if (clientesInadimplentes.length === 0) {
      toast.info('Nenhum cliente inadimplente para exportar.');
      return;
    }

    const headers = 'Cliente;Contrato;Telefone;Bloco;QtdFaturasAtrasadas;SaldoVencido\n';
    const rows = clientesInadimplentes
      .map((c) => {
        const atrasadas = mensalidades.filter((m) => m.clienteId === c.id && m.status === 'atrasado');
        const saldo = atrasadas.reduce((acc, m) => acc + m.valorFinal, 0);
        return `"${c.nome}";"${c.numeroContrato}";"${c.telefone}";"${c.bloco || ''}";${atrasadas.length};${saldo.toFixed(2)}`;
      })
      .join('\n');

    const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_inadimplencia_${hojeStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório de inadimplência exportado em CSV!');
  };

  // ==========================================
  // 3. ABA RECEBIMENTOS
  // ==========================================
  const mensalidadesRecebidas = mensalidades.filter((m) => {
    if (m.status !== 'pago') return false;
    if (filtroMesRecebimento) {
      if (m.dataPagamento) return m.dataPagamento.startsWith(filtroMesRecebimento);
      const [mes, ano] = m.referencia.split('/');
      return `${ano}-${mes.padStart(2, '0')}` === filtroMesRecebimento;
    }
    return true;
  });

  const totalRecebidoMes = mensalidadesRecebidas.reduce((acc, m) => acc + m.valorFinal, 0);

  const exportarCSVRecebimentos = () => {
    if (mensalidadesRecebidas.length === 0) {
      toast.info('Nenhum recebimento registrado neste período para exportar.');
      return;
    }

    const headers = 'Assinante;Contrato;Referencia;DataPagamento;FormaPagamento;ValorRecebido\n';
    const rows = mensalidadesRecebidas
      .map((m) => {
        return `"${m.clienteNome}";"${m.numeroContrato}";"${m.referencia}";"${m.dataPagamento || ''}";"${m.formaPagamento || 'PIX'}";${m.valorFinal.toFixed(2)}`;
      })
      .join('\n');

    const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_recebimentos_${filtroMesRecebimento}_${hojeStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório de recebimentos exportado em CSV!');
  };

  // ==========================================
  // 4. ABA CORTE 60+
  // ==========================================
  const clientesCorte60 = clientes.filter((c) => {
    if (c.statusSinal === 'bloqueado' || c.statusSinal === 'cancelado') return false;
    const faturas = mensalidades.filter((m) => m.clienteId === c.id && m.status === 'atrasado');
    if (faturas.length >= 2) return true;
    return faturas.some((f) => {
      const v = new Date(f.vencimento);
      const diff = Math.floor((hoje.getTime() - v.getTime()) / (1000 * 60 * 60 * 24));
      return diff >= 60;
    });
  });

  const totalCorte60 = clientesCorte60.reduce((acc, c) => {
    const faturas = mensalidades.filter((m) => m.clienteId === c.id && m.status === 'atrasado');
    return acc + faturas.reduce((fAcc, f) => fAcc + f.valorFinal, 0);
  }, 0);

  const exportarCSVCorte60 = () => {
    if (clientesCorte60.length === 0) {
      toast.info('Nenhum cliente para corte de sinal no período.');
      return;
    }

    const headers = 'Assinante;Contrato;Bloco;Telefone;FaturasAtrasadas;TotalEmAberto\n';
    const rows = clientesCorte60
      .map((c) => {
        const faturas = mensalidades.filter((m) => m.clienteId === c.id && m.status === 'atrasado');
        const saldo = faturas.reduce((fAcc, f) => fAcc + f.valorFinal, 0);
        return `"${c.nome}";"${c.numeroContrato}";"${c.bloco || ''}";"${c.telefone}";${faturas.length};${saldo.toFixed(2)}`;
      })
      .join('\n');

    const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_corte_60_dias_${hojeStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório de corte 60+ exportado em CSV!');
  };

  // ==========================================
  // 5. ABA INSTALAÇÕES & SERVIÇOS TÉCNICOS
  // ==========================================
  const servicosFiltrados = servicosComissao.filter((s) => {
    if (filtroTecnico === 'todos') return true;
    return s.tecnicoNome === filtroTecnico;
  });

  const listaTecnicosUnicos = Array.from(
    new Set(servicosComissao.map((s) => s.tecnicoNome))
  );

  const exportarCSVServicos = () => {
    if (servicosFiltrados.length === 0) {
      toast.info('Nenhum serviço técnico para exportar.');
      return;
    }

    const headers = 'Tecnico;Telefone;Servico;Cliente;Contrato;Data;Observacoes\n';
    const rows = servicosFiltrados
      .map((s) => {
        const obsLimpa = (s.observacoes || '').replace(/"/g, '""');
        return `"${s.tecnicoNome}";"${s.tecnicoTelefone || ''}";"${s.tipoServicoDescricao}";"${s.clienteNome}";"${s.numeroContrato || ''}";"${s.dataServico}";"${obsLimpa}"`;
      })
      .join('\n');

    const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_servicos_instalacoes_${hojeStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório de instalações e serviços técnicos exportado em CSV!');
  };

  // ==========================================
  // 6. ABA CÓPIA DE SEGURANÇA & BACKUP POR E-MAIL (EXCEL)
  // ==========================================
  const ultimos6Meses = getUltimos6Meses(new Date());
  const dadosPlanilhaPreview = gerarDadosPlanilhaExcel(clientes, mensalidades, new Date());

  const handleSalvarEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputEmail || !inputEmail.includes('@')) {
      toast.error('Informe um endereço de e-mail válido.');
      return;
    }
    const updated: BackupEmailConfig = {
      ...backupConfig,
      emailDestino: inputEmail.trim(),
    };
    setBackupConfig(updated);
    localStorage.setItem('tv_backup_email_config', JSON.stringify(updated));
    toast.success('E-mail de destino atualizado com sucesso!', {
      description: `Planilha semanal será encaminhada para ${inputEmail.trim()}`,
    });
  };

  const handleDispararEmailAgora = async () => {
    setEnviandoEmail(true);
    try {
      const emailFinal = inputEmail.trim() || backupConfig.emailDestino;
      const res = await enviarBackupPorEmail(emailFinal, clientes, mensalidades, new Date());
      if (res.success) {
        toast.success(res.message);
        const savedLogs = localStorage.getItem('tv_backup_email_logs');
        setLogsEnvio(savedLogs ? JSON.parse(savedLogs) : []);

        const updated: BackupEmailConfig = {
          ...backupConfig,
          emailDestino: emailFinal,
          ultimoEnvio: new Date().toISOString(),
          proximoEnvio: calcularProximoSabado2359(new Date()),
        };
        setBackupConfig(updated);
        localStorage.setItem('tv_backup_email_config', JSON.stringify(updated));
      } else {
        toast.error(res.message);
      }
    } catch {
      toast.error('Erro ao gerar e encaminhar cópia de segurança.');
    } finally {
      setEnviandoEmail(false);
    }
  };

  const handleBaixarExcelBackup = () => {
    baixarPlanilhaExcelBackup(clientes, mensalidades, new Date());
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho que aparece apenas na Impressão Oficial */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
        <h1 className="text-xl font-black text-slate-900 uppercase">
          Gestão TV &bull; Relatório Operacional
        </h1>
        <div className="flex justify-between text-xs text-slate-600 mt-1">
          <span>Relatório: <strong>{abaAtiva.toUpperCase()}</strong></span>
          <span>Emissão: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>

      {/* Top Header & Abas (Ocultos na impressão) */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Relatórios
        </h1>

        {/* Barra de Abas (Exatamente como no print) */}
        <div className="bg-slate-100/90 rounded-xl p-1 flex items-center gap-1 overflow-x-auto text-xs shadow-2xs">
          {[
            { id: 'inadimplencia', label: 'Inadimplência' },
            { id: 'recebimentos', label: 'Recebimentos' },
            { id: 'corte60', label: 'Para corte 60+' },
            { id: 'servicos', label: 'Instalações & Serviços' },
            { id: 'bloco', label: 'Bloco' },
            { id: 'backup_email', label: 'Cópia de Segurança Excel (E-mail)' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setAbaAtiva(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-all ${
                abaAtiva === tab.id
                  ? 'bg-white text-slate-900 font-bold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================= */}
      {/* ABA 1: BLOCO (Ativa no print)                             */}
      {/* ========================================================= */}
      {abaAtiva === 'bloco' && (
        <div className="space-y-3">
          {/* Card de Filtro por Bloco + Ações */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:border-none print:shadow-none print:p-0">
            <div className="flex items-center gap-2 print:hidden">
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  BLOCO
                </span>
                <select
                  value={blocoSelecionado}
                  onChange={(e) => setBlocoSelecionado(e.target.value)}
                  className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer min-w-[180px]"
                >
                  <option value="todos">Todos os blocos</option>
                  {OPCOES_BLOCOS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-4 flex items-center gap-1.5">
                <button
                  onClick={exportarCSVBloco}
                  title="Exportar planilha CSV do bloco"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  onClick={handleImprimir}
                  title="Imprimir relatório do bloco"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir
                </button>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                CLIENTES NO BLOCO
              </span>
              <span className="text-xl font-extrabold text-slate-900 leading-tight block mt-0.5">
                {clientesDoBloco.length}
              </span>
            </div>
          </div>

          {/* Tabela de Clientes por Bloco */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-white">
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      NOME
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      ENDEREÇO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      BLOCO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      DIA VENC.
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      VALOR
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      STATUS
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      SALDO VENCIDO
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientesDoBloco.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Nenhum cliente neste bloco.
                      </td>
                    </tr>
                  ) : (
                    clientesDoBloco.map((cliente) => {
                      const faturasAtrasadas = mensalidades.filter(
                        (m) => m.clienteId === cliente.id && m.status === 'atrasado'
                      );
                      const saldoVencido = faturasAtrasadas.reduce(
                        (acc, m) => acc + m.valorFinal,
                        0
                      );

                      return (
                        <tr key={cliente.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {cliente.nome}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {cliente.logradouro
                              ? `${cliente.logradouro}, ${cliente.numero || ''} ${cliente.bairro ? '- ' + cliente.bairro : ''}`
                              : cliente.endereco || '—'}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-700">
                            {cliente.bloco || '—'}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700">
                            {cliente.diaVencimento || 10}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900 font-mono">
                            {formatBRL(cliente.valorMensalidadePlano)}
                          </td>
                          <td className="py-3 px-4">
                            {cliente.statusSinal === 'ativo' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Ativo
                              </span>
                            )}
                            {cliente.statusSinal === 'bloqueado' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-0.5 rounded-full">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                Cortado
                              </span>
                            )}
                            {cliente.statusSinal === 'desbloqueio_confianca' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                                Confiança
                              </span>
                            )}
                            {cliente.statusSinal === 'cancelado' && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full">
                                Cancelado
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-semibold font-mono">
                            {saldoVencido > 0 ? (
                              <span className="text-rose-600">{formatBRL(saldoVencido)}</span>
                            ) : (
                              <span className="text-slate-400">R$ 0,00</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 2: INADIMPLÊNCIA                                      */}
      {/* ========================================================= */}
      {abaAtiva === 'inadimplencia' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Relatório de Inadimplência &bull; Faturas Vencidas
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total acumulado vencido:{' '}
                <strong className="text-rose-600">{formatBRL(totalInadimplencia)}</strong> em{' '}
                {clientesInadimplentes.length} cliente(s)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={exportarCSVInadimplencia}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 shadow-2xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                onClick={handleImprimir}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 shadow-2xs transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50">
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      ASSINANTE
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      CONTRATO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      BLOCO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      TELEFONE
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      FATURAS VENCIDAS
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      VALOR TOTAL
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientesInadimplentes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Nenhum cliente inadimplente. Todos os pagamentos em dia!
                      </td>
                    </tr>
                  ) : (
                    clientesInadimplentes.map((cli) => {
                      const faturas = mensalidades.filter(
                        (m) => m.clienteId === cli.id && m.status === 'atrasado'
                      );
                      const totalAtrasadoCli = faturas.reduce(
                        (acc, m) => acc + m.valorFinal,
                        0
                      );
                      return (
                        <tr key={cli.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {cli.nome}
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {cli.numeroContrato}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-700">
                            {cli.bloco || '—'}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{cli.telefone}</td>
                          <td className="py-3 px-4 font-bold text-rose-600">
                            {faturas.length} fatura(s)
                          </td>
                          <td className="py-3 px-4 font-bold text-rose-600 font-mono">
                            {formatBRL(totalAtrasadoCli)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 3: RECEBIMENTOS                                       */}
      {/* ========================================================= */}
      {abaAtiva === 'recebimentos' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Relatório de Recebimentos &bull; Arrecadação
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total liquidado no período:{' '}
                <strong className="text-emerald-700">{formatBRL(totalRecebidoMes)}</strong> ({mensalidadesRecebidas.length} baixa(s))
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={filtroMesRecebimento}
                onChange={(e) => setFiltroMesRecebimento(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
              >
                <option value="2026-10">outubro de 2026</option>
                <option value="2026-11">novembro de 2026</option>
                <option value="2026-12">dezembro de 2026</option>
                <option value="2026-09">setembro de 2026</option>
                <option value="2026-08">agosto de 2026</option>
              </select>

              <button
                onClick={exportarCSVRecebimentos}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 shadow-2xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                onClick={handleImprimir}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 shadow-2xs transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50">
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      ASSINANTE
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      CONTRATO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      REF
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      DATA PAGAMENTO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      FORMA
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      VALOR RECEBIDO
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mensalidadesRecebidas.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        Nenhum pagamento registrado neste período.
                      </td>
                    </tr>
                  ) : (
                    mensalidadesRecebidas.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {m.clienteNome}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {m.numeroContrato}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-700">
                          {m.referencia}
                        </td>
                        <td className="py-3 px-4 font-mono text-emerald-700 font-medium">
                          {formatDataBR(m.dataPagamento)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">
                          {m.formaPagamento || 'PIX'}
                        </td>
                        <td className="py-3 px-4 font-bold text-emerald-700 font-mono">
                          {formatBRL(m.valorFinal)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 4: PARA CORTE 60+                                     */}
      {/* ========================================================= */}
      {abaAtiva === 'corte60' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Relatório de Clientes para Corte (60+ dias de atraso)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {clientesCorte60.length} cliente(s) elegíveis &bull; Total em risco: <strong className="text-rose-600">{formatBRL(totalCorte60)}</strong>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={exportarCSVCorte60}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 shadow-2xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                onClick={handleImprimir}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 shadow-2xs transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50">
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      ASSINANTE
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      CONTRATO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      BLOCO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      TELEFONE
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      FATURAS PENDENTES
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {clientesCorte60.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Nenhum assinante com atraso superior a 60 dias.
                      </td>
                    </tr>
                  ) : (
                    clientesCorte60.map((cli) => (
                      <tr key={cli.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {cli.nome}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {cli.numeroContrato}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-700">
                          {cli.bloco || '—'}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{cli.telefone}</td>
                        <td className="py-3 px-4 font-bold text-rose-600">
                          {formatBRL(cli.totalAberto)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 5: INSTALAÇÕES & SERVIÇOS                             */}
      {/* ========================================================= */}
      {abaAtiva === 'servicos' && (
        <div className="space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Relatório de Instalações &amp; Serviços Técnicos
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Total de {servicosFiltrados.length} serviço(s) técnico(s) registrado(s)
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={filtroTecnico}
                onChange={(e) => setFiltroTecnico(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
              >
                <option value="todos">Todos os técnicos</option>
                {listaTecnicosUnicos.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              <button
                onClick={exportarCSVServicos}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 shadow-2xs transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
              <button
                onClick={handleImprimir}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 shadow-2xs transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50">
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      TÉCNICO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      SERVIÇO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      CLIENTE / CONTRATO
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      DATA
                    </th>
                    <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      OBSERVAÇÕES / DETALHES
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {servicosFiltrados.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Nenhum serviço técnico encontrado para este filtro.
                      </td>
                    </tr>
                  ) : (
                    servicosFiltrados.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{s.tecnicoNome}</div>
                          {s.tecnicoTelefone && (
                            <div className="text-[11px] text-slate-400">{s.tecnicoTelefone}</div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">
                          {s.tipoServicoDescricao}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <div>{s.clienteNome}</div>
                          {s.numeroContrato && (
                            <div className="text-[11px] text-slate-400 font-mono">
                              Contrato: {s.numeroContrato}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {formatDataBR(s.dataServico)}
                        </td>
                        <td className="py-3 px-4 text-slate-600 text-[11px] max-w-xs">
                          {s.observacoes || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* ABA 6: CÓPIA DE SEGURANÇA DIÁRIA & ENVIO SEMANAL (E-MAIL)   */}
      {/* ========================================================= */}
      {abaAtiva === 'backup_email' && (
        <div className="space-y-4">
          {/* Banner Informativo da Rotina */}
          <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center text-emerald-400 shrink-0">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-extrabold text-white">
                      Cópia de Segurança Diária & Planilha Semanal Excel
                    </h2>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950">
                      Sábados às 23:59
                    </span>
                  </div>
                  <p className="text-xs text-blue-200 mt-1 leading-relaxed max-w-3xl">
                    Rotina dupla de segurança: <strong>cópia de segurança diária</strong> das informações de todos os clientes no navegador e <strong>envio semanal aos sábados às 23:59 por e-mail</strong> de planilha Excel (.xlsx) completa com <strong>Nome, Vencimento, Contato, Endereço, Numero, Bairro</strong> e a <strong>data de pagamento de cada um dos últimos 6 meses</strong> em colunas separadas.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-emerald-300 font-medium">
                    <span className="flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> 100% Programático (sem uso de IA)
                    </span>
                    <span className="flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Planilha oficial Microsoft Excel (.xlsx)
                    </span>
                    <span className="flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> 6 meses retroativos contados para trás do envio
                    </span>
                    <span className="flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Backup diário automático mantido
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row md:flex-col gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleBaixarExcelBackup}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-sm transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Baixar Excel (.xlsx) Agora
                </button>
                <button
                  type="button"
                  onClick={handleDispararEmailAgora}
                  disabled={enviandoEmail}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20 transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4 text-blue-300" />
                  {enviandoEmail ? 'Processando...' : 'Disparar Envio por E-mail Agora'}
                </button>
              </div>
            </div>
          </div>

          {/* Grid de 3 Cards: Cópia Diária + E-mail Destino + Horário Semanal */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Card 1: Cópia de Segurança Diária */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
                  <Database className="w-4 h-4 text-emerald-600" />
                  Cópia de Segurança Diária
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Diário Ativo
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  O sistema mantém uma cópia diária atualizada de todos os clientes e mensalidades com retenção dos últimos 30 dias.
                </p>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 text-[11px]">
                  <div className="flex justify-between text-slate-600">
                    <span>Último snapshot diário:</span>
                    <strong className="text-slate-900">
                      {snapshotsDiarios[0]?.dataHora || 'Hoje (Automático)'}
                    </strong>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Clientes no snapshot:</span>
                    <strong className="text-emerald-700 font-bold">
                      {snapshotsDiarios[0]?.totalClientes ?? clientes.length} clientes
                    </strong>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Snapshots salvos:</span>
                    <strong className="text-slate-700">
                      {snapshotsDiarios.length} dias retidos
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={salvarBackupDiarioManual}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
                  Salvar Snapshot Diário Agora
                </button>
              </div>
            </div>

            {/* Card 2: E-mail de Destino */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
                  <Mail className="w-4 h-4 text-blue-600" />
                  E-mail de Destino da Planilha
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  Configurável
                </span>
              </div>

              <form onSubmit={handleSalvarEmail} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Definir endereço de e-mail de destino:
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={inputEmail}
                      onChange={(e) => setInputEmail(e.target.value)}
                      placeholder="seuemail@exemplo.com"
                      className="w-full bg-slate-50 border border-slate-300 focus:border-blue-500 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-500 truncate max-w-[140px]" title={backupConfig.emailDestino}>
                    Atual: <strong className="text-slate-800">{backupConfig.emailDestino || 'Não definido'}</strong>
                  </span>
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer"
                  >
                    Salvar E-mail
                  </button>
                </div>
              </form>
            </div>

            {/* Card 3: Horário & Monitoramento Automático */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
                  <Clock className="w-4 h-4 text-blue-600" />
                  Programação Semanal do Envio
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Semanal
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Frequência
                  </span>
                  <span className="font-extrabold text-slate-900 mt-0.5 block text-[11px]">
                    Sábados às 23:59
                  </span>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Próximo Envio
                  </span>
                  <span className="font-extrabold text-blue-700 mt-0.5 block font-mono text-[11px]">
                    {backupConfig.proximoEnvio ? new Date(backupConfig.proximoEnvio).toLocaleString('pt-BR') : 'Próximo Sábado 23:59'}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1">
                <span>
                  Último envio:{' '}
                  <strong className="text-slate-800">
                    {backupConfig.ultimoEnvio ? new Date(backupConfig.ultimoEnvio).toLocaleString('pt-BR') : 'Nenhum ainda'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={handleDispararEmailAgora}
                  disabled={enviandoEmail}
                  className="text-xs text-blue-600 hover:text-blue-800 font-bold underline cursor-pointer"
                >
                  Testar Envio
                </button>
              </div>
            </div>
          </div>

          {/* Histórico de Snapshots Diários se houver */}
          {snapshotsDiarios.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-emerald-600" />
                  Cópias de Segurança Diárias Salvas ({snapshotsDiarios.length} dias armazenados)
                </h4>
                <span className="text-[11px] text-slate-500">
                  Atualização contínua e download individual disponível
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5">
                {snapshotsDiarios.slice(0, 4).map((snap) => (
                  <div
                    key={snap.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-slate-800">
                      <span>{snap.dataIso}</span>
                      <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded font-bold">
                        {snap.totalClientes} clientes
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Salvo em: {snap.dataHora}
                    </div>
                    <div className="flex items-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => baixarSnapshotDiarioExcel(snap)}
                        title="Baixar planilha deste dia"
                        className="flex-1 py-1 px-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-bold text-center transition-colors cursor-pointer"
                      >
                        Baixar Excel
                      </button>
                      <button
                        type="button"
                        onClick={() => baixarSnapshotDiarioJSON(snap)}
                        title="Baixar JSON deste dia"
                        className="py-1 px-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-medium text-center transition-colors cursor-pointer"
                      >
                        JSON
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Pré-visualização da Planilha Excel com os 6 meses */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden space-y-0">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-xs flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  Planilha Excel Semanal com os Últimos 6 Meses ({dadosPlanilhaPreview.length} clientes)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Campos obrigatórios: Nome, Vencimento, Contato, Endereço, Numero, Bairro e os 6 meses anteriores ({ultimos6Meses.map((m) => m.referencia).join(', ')}).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleBaixarExcelBackup}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar Arquivo .xlsx
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                    <th className="py-2.5 px-3.5 whitespace-nowrap">NOME</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">VENCIMENTO</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">CONTATO</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">ENDEREÇO</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">NUMERO</th>
                    <th className="py-2.5 px-3.5 whitespace-nowrap">BAIRRO</th>
                    {ultimos6Meses.map((m) => (
                      <th
                        key={m.referencia}
                        className="py-2.5 px-3.5 whitespace-nowrap bg-blue-50/70 text-blue-900 border-l border-slate-200"
                      >
                        {m.colunaTitulo}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dadosPlanilhaPreview.length === 0 ? (
                    <tr>
                      <td colSpan={6 + ultimos6Meses.length} className="py-10 text-center text-slate-400">
                        Nenhum cliente cadastrado no momento. Cadastre clientes na aba Clientes para gerar a planilha.
                      </td>
                    </tr>
                  ) : (
                    dadosPlanilhaPreview.map((linha, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3.5 font-bold text-slate-900 whitespace-nowrap">
                          {linha['Nome']}
                        </td>
                        <td className="py-2.5 px-3.5 font-semibold text-slate-700 whitespace-nowrap">
                          {linha['Vencimento']}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-slate-600 whitespace-nowrap">
                          {linha['Contato']}
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-700 whitespace-nowrap">
                          {linha['Endereço']}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-slate-700 whitespace-nowrap">
                          {linha['Numero'] || linha['Número']}
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-700 whitespace-nowrap">
                          {linha['Bairro']}
                        </td>
                        {ultimos6Meses.map((m) => {
                          const val = String(linha[m.colunaTitulo] || '—');
                          const isData = val.includes('/');
                          const isPago = isData || val.toLowerCase().includes('pago');
                          return (
                            <td
                              key={m.referencia}
                              className="py-2.5 px-3.5 font-mono text-center whitespace-nowrap border-l border-slate-100"
                            >
                              {isPago ? (
                                <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                  {val}
                                </span>
                              ) : val === 'Em Atraso' || val === 'Atrasado' ? (
                                <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 font-semibold">
                                  {val}
                                </span>
                              ) : val === 'Vence Hoje' ? (
                                <span className="text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-300 ring-1 ring-amber-300/40 font-bold">
                                  {val}
                                </span>
                              ) : val === 'Em Dia' || val === 'Pendente' ? (
                                <span className="text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-200 font-medium">
                                  {val}
                                </span>
                              ) : (
                                <span className="text-slate-400">{val}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Histórico de Disparos de Backup */}
          {logsEnvio.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2">
              <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Histórico Recente de Disparos e Cópias de Segurança
              </h4>
              <div className="divide-y divide-slate-100 text-[11px]">
                {logsEnvio.slice(0, 5).map((log, idx) => (
                  <div key={idx} className="py-2 flex items-center justify-between text-slate-600">
                    <div>
                      <span className="font-bold text-slate-800">{log.dataHora}</span> &bull;{' '}
                      <span>Destinatário: <strong className="text-blue-700">{log.destinatario}</strong></span> &bull;{' '}
                      <span>{log.totalClientes} clientes</span>
                    </div>
                    <span className="font-mono text-slate-500 text-[10px] bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                      {log.arquivo}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
