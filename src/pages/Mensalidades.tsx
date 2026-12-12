import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData } from '@/context/DataContext';
import { Mensalidade, Cliente } from '@/types';
import {
  Calendar,
  Check,
  X,
  MessageCircle,
  AlertCircle,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Receipt,
  Copy,
  RotateCcw,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { obterSituacaoMensalidade } from '@/utils/mensalidadeUtils';
import ModalDarBaixa from '@/components/ModalDarBaixa';
import ModalHistoricoPagamentos from '@/components/ModalHistoricoPagamentos';
import ModalDesfazerBaixa from '@/components/ModalDesfazerBaixa';
import ModalReciboPagamento from '@/components/ModalReciboPagamento';
import WhatsAppDialog from '@/components/WhatsAppDialog';
import { ReciboPagamentoDados, criarReciboDeMensalidade } from '@/utils/reciboUtils';

export default function Mensalidades() {
  const {
    mensalidades,
    clientes,
  } = useData();

  const [searchParams] = useSearchParams();
  const statusParam = searchParams.get('status');

  const [busca, setBusca] = useState('');
  const [filtroMes, setFiltroMes] = useState(''); // Formato MM/YYYY ou vazio
  const [filtroStatus, setFiltroStatus] = useState<string>(() => {
    if (statusParam) return statusParam;
    return 'a_vencer_e_vencidas'; // Padrão: apenas a vencer e vencidas
  });

  useEffect(() => {
    if (statusParam) {
      setFiltroStatus(statusParam);
    } else {
      setFiltroStatus('a_vencer_e_vencidas');
    }
  }, [statusParam]);

  // Modal para Dar Baixa
  const [modalBaixaOpen, setModalBaixaOpen] = useState<Mensalidade | null>(null);
  const [modalDesfazerBaixa, setModalDesfazerBaixa] = useState<Mensalidade | null>(null);
  const [modalHistoricoOpen, setModalHistoricoOpen] = useState(false);
  const [reciboModalDados, setReciboModalDados] = useState<ReciboPagamentoDados | null>(null);

  // Modal de WhatsApp
  const [modalWhatsAppOpen, setModalWhatsAppOpen] = useState(false);
  const [mensalidadeWhatsApp, setMensalidadeWhatsApp] = useState<Mensalidade | null>(null);
  const [clienteWhatsApp, setClienteWhatsApp] = useState<Cliente | null>(null);

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const formatDataBR = (dataStr?: string) => {
    if (!dataStr) return '—';
    if (dataStr.includes('-')) {
      const parts = dataStr.split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }
    return dataStr;
  };

  // Cálculo do Total em aberto (pendentes + atrasadas)
  const mensalidadesAbertas = mensalidades.filter(
    (m) => m.status !== 'pago' && m.status !== 'cancelado'
  );
  const totalEmAberto = mensalidadesAbertas.reduce((acc, m) => acc + m.valorFinal, 0);

  // Contadores por situação
  const contadores = {
    aVencerEVencidas: mensalidadesAbertas.length,
    aVencer: mensalidades.filter((m) => {
      if (m.status === 'pago' || m.status === 'cancelado') return false;
      const s = obterSituacaoMensalidade(m);
      return s.tipo === 'em_dia' || s.tipo === 'vence_hoje';
    }).length,
    emDia: mensalidades.filter((m) => obterSituacaoMensalidade(m).tipo === 'em_dia').length,
    venceHoje: mensalidades.filter((m) => obterSituacaoMensalidade(m).tipo === 'vence_hoje').length,
    emAtraso: mensalidades.filter((m) => obterSituacaoMensalidade(m).tipo === 'em_atraso').length,
    pago: mensalidades.filter((m) => m.status === 'pago').length,
  };

  // Filtragem de mensalidades com base na situação da fatura
  const mensalidadesFiltradas = mensalidades.filter((m) => {
    const termo = busca.toLowerCase();
    const matchBusca =
      m.clienteNome.toLowerCase().includes(termo) ||
      m.numeroContrato.toLowerCase().includes(termo) ||
      m.referencia.includes(termo);

    if (!matchBusca) return false;

    if (filtroMes && filtroMes !== 'todos') {
      if (m.referencia !== filtroMes) return false;
    }

    const situacao = obterSituacaoMensalidade(m);

    if (filtroStatus === 'a_vencer_e_vencidas' || filtroStatus === 'abertas') {
      return m.status !== 'pago' && m.status !== 'cancelado';
    }
    if (filtroStatus === 'a_vencer') {
      return (situacao.tipo === 'em_dia' || situacao.tipo === 'vence_hoje') && m.status !== 'pago' && m.status !== 'cancelado';
    }
    if (filtroStatus === 'em_dia' || filtroStatus === 'pendente') {
      return situacao.tipo === 'em_dia';
    }
    if (filtroStatus === 'vence_hoje') {
      return situacao.tipo === 'vence_hoje';
    }
    if (filtroStatus === 'em_atraso' || filtroStatus === 'atrasado' || filtroStatus === 'vencidas') {
      return situacao.tipo === 'em_atraso';
    }
    if (filtroStatus === 'pago') return situacao.tipo === 'pago';
    if (filtroStatus === 'cancelado') return situacao.tipo === 'cancelado';
    if (filtroStatus === 'todos') return true;

    return true;
  });

  const handleEnviarWhatsApp = (m: Mensalidade) => {
    const cli = clientes.find((c) => c.id === m.clienteId);
    if (!cli) {
      toast.error('Assinante desta fatura não localizado.');
      return;
    }
    setMensalidadeWhatsApp(m);
    setClienteWhatsApp(cli);
    setModalWhatsAppOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Header Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Mensalidades &amp; Cobrança
            </h1>
            <button
              type="button"
              onClick={() => setModalHistoricoOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0B132B] hover:bg-slate-900 text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Histórico Pix &amp; Auditoria
            </button>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Total em aberto:{' '}
            <strong className="text-slate-900 font-semibold font-mono">{formatBRL(totalEmAberto)}</strong>
          </p>
        </div>

        {/* Resumo Rápido Filtrável */}
        <div className="flex items-center flex-wrap gap-1 bg-slate-100 p-1 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setFiltroStatus('a_vencer_e_vencidas')}
            title="Filtrar por faturas A Vencer e Vencidas (Em Aberto)"
            className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
              filtroStatus === 'a_vencer_e_vencidas'
                ? 'bg-blue-600 text-white shadow-2xs font-bold'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            A Vencer &amp; Vencidas: <span className="font-mono">{contadores.aVencerEVencidas}</span>
          </button>

          <button
            type="button"
            onClick={() => setFiltroStatus(filtroStatus === 'a_vencer' ? 'a_vencer_e_vencidas' : 'a_vencer')}
            title="Filtrar por faturas A Vencer"
            className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
              filtroStatus === 'a_vencer'
                ? 'bg-white text-slate-900 shadow-2xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            A Vencer: <span className="font-mono">{contadores.aVencer}</span>
          </button>

          <button
            type="button"
            onClick={() => setFiltroStatus(filtroStatus === 'em_atraso' || filtroStatus === 'vencidas' ? 'a_vencer_e_vencidas' : 'em_atraso')}
            title="Filtrar por faturas vencidas (Em Atraso)"
            className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
              filtroStatus === 'em_atraso' || filtroStatus === 'vencidas'
                ? 'bg-rose-100 text-rose-900 shadow-2xs font-bold'
                : 'text-rose-700 hover:text-rose-900'
            }`}
          >
            Vencidas: <span className="font-mono">{contadores.emAtraso}</span>
          </button>

          <button
            type="button"
            onClick={() => setFiltroStatus(filtroStatus === 'pago' ? 'a_vencer_e_vencidas' : 'pago')}
            title="Filtrar por faturas pagas"
            className={`px-2.5 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
              filtroStatus === 'pago'
                ? 'bg-emerald-100 text-emerald-900 shadow-2xs font-bold'
                : 'text-emerald-700 hover:text-emerald-900'
            }`}
          >
            Pago: <span className="font-mono">{contadores.pago}</span>
          </button>

          <button
            type="button"
            onClick={() => setFiltroStatus(filtroStatus === 'todos' ? 'a_vencer_e_vencidas' : 'todos')}
            title="Exibir todas as faturas (incluindo pagas)"
            className={`px-2 py-1 rounded-md font-medium text-xs transition-colors cursor-pointer ${
              filtroStatus === 'todos'
                ? 'bg-white text-slate-900 shadow-2xs font-bold'
                : 'text-slate-400 hover:text-slate-700'
            }`}
          >
            Todas
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Busca (Exatamente como no print) */}
      <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xs flex flex-col sm:flex-row items-center gap-2.5">
        {/* Buscar cliente */}
        <div className="flex-1 w-full">
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar cliente"
            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
          />
        </div>

        {/* Competência / Mês (--------- de ----) */}
        <div className="relative w-full sm:w-56">
          <select
            value={filtroMes}
            onChange={(e) => setFiltroMes(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs appearance-none cursor-pointer"
          >
            <option value="">--------- de ----</option>
            <option value="01/2026">Janeiro de 2026</option>
            <option value="02/2026">Fevereiro de 2026</option>
            <option value="03/2026">Março de 2026</option>
            <option value="04/2026">Abril de 2026</option>
            <option value="05/2026">Maio de 2026</option>
            <option value="06/2026">Junho de 2026</option>
            <option value="07/2026">Julho de 2026</option>
            <option value="08/2026">Agosto de 2026</option>
            <option value="09/2026">Setembro de 2026</option>
            <option value="10/2026">Outubro de 2026</option>
            <option value="11/2026">Novembro de 2026</option>
            <option value="12/2026">Dezembro de 2026</option>
          </select>
          <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Status Dropdown */}
        <div className="w-full sm:w-52">
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
          >
            <option value="a_vencer_e_vencidas">A Vencer e Vencidas (Padrão)</option>
            <option value="a_vencer">Apenas A Vencer</option>
            <option value="em_dia">Em Dia</option>
            <option value="vence_hoje">Vence Hoje</option>
            <option value="em_atraso">Vencidas (Em Atraso)</option>
            <option value="pago">Pagas</option>
            <option value="cancelado">Canceladas</option>
            <option value="todos">Todos os status</option>
          </select>
        </div>
      </div>

      {/* Tabela de Mensalidades */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-white">
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  CLIENTE
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  COMPETÊNCIA
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  VENCIMENTO
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  TOTAL
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  STATUS
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  PAGAMENTO
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {mensalidadesFiltradas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                    Sem mensalidades.
                  </td>
                </tr>
              ) : (
                mensalidadesFiltradas.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                    {/* CLIENTE */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {m.clienteNome}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {m.numeroContrato}
                      </div>
                    </td>

                    {/* COMPETÊNCIA */}
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {m.referencia}
                    </td>

                    {/* VENCIMENTO */}
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {formatDataBR(m.vencimento)}
                    </td>

                    {/* TOTAL */}
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {formatBRL(m.valorFinal)}
                    </td>

                    {/* STATUS */}
                    <td className="py-3 px-4">
                      {(() => {
                        const situacao = obterSituacaoMensalidade(m);
                        return (
                          <div className="space-y-1">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full border ${situacao.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${situacao.dotClass}`} />
                              {situacao.label}
                            </span>
                            {situacao.tipo === 'em_atraso' && situacao.diasAtraso ? (
                              <div className="text-[10px] text-rose-600 font-bold flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                <span>{situacao.diasAtraso === 1 ? '1 dia em atraso' : `${situacao.diasAtraso} dias em atraso`}</span>
                              </div>
                            ) : null}
                          </div>
                        );
                      })()}
                    </td>

                    {/* PAGAMENTO */}
                    <td className="py-3 px-4">
                      {m.status === 'pago' ? (
                        <div className="space-y-1">
                          <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{formatDataBR(m.dataPagamento)}</span> &bull;{' '}
                            <span>{m.formaPagamento || 'PIX'}</span>
                          </div>

                          {/* Se for PIX e tiver EndToEndId */}
                          {m.endToEndId && (
                            <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 max-w-[200px]">
                              <span className="truncate select-all" title={m.endToEndId}>
                                {m.endToEndId}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(m.endToEndId!);
                                  toast.success('EndToEndId copiado!');
                                }}
                                title="Copiar EndToEndId"
                                className="text-slate-400 hover:text-slate-800 shrink-0"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          )}

                          {/* Se teve desconto, isenção ou ajuste aplicado */}
                          {m.isencao && (
                            <span className="inline-block text-[9px] font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded px-1 py-0.2">
                              Isento ({m.justificativa || 'Autorizado'})
                            </span>
                          )}
                          {m.descontoAplicado ? (
                            <span className="inline-block text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded px-1 py-0.2">
                              Desc. R$ {m.descontoAplicado.toFixed(2)}
                            </span>
                          ) : null}
                          {m.diferencaOrigem && (
                            <span
                              className="block text-[9px] text-sky-700 font-medium truncate max-w-[180px]"
                              title={m.diferencaOrigem}
                            >
                              {m.diferencaOrigem}
                            </span>
                          )}

                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const cli = clientes.find((c) => c.id === m.clienteId);
                                setReciboModalDados(criarReciboDeMensalidade(m, cli));
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold border border-emerald-200 transition-colors cursor-pointer"
                              title="Visualizar, imprimir ou enviar recibo por WhatsApp"
                            >
                              <Receipt className="w-3 h-3" />
                              Recibo
                            </button>

                            <button
                              type="button"
                              onClick={() => setModalDesfazerBaixa(m)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold border border-rose-200 transition-colors cursor-pointer"
                              title="Desfazer baixa desta mensalidade (estornar)"
                            >
                              <RotateCcw className="w-3 h-3" />
                              Desfazer baixa
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setModalBaixaOpen(m)}
                            className="px-3 py-1 rounded-lg bg-[#0B132B] hover:bg-slate-900 text-white font-semibold text-[11px] shadow-2xs transition-colors"
                          >
                            Dar baixa
                          </button>

                          <button
                            onClick={() => handleEnviarWhatsApp(m)}
                            title="Cobrar via WhatsApp"
                            className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Confirmar Baixa de Pagamento */}
      <ModalDarBaixa
        mensalidade={modalBaixaOpen}
        cliente={clientes.find((c) => c.id === modalBaixaOpen?.clienteId)}
        onClose={() => setModalBaixaOpen(null)}
        onAbrirHistorico={() => setModalHistoricoOpen(true)}
      />

      {/* Modal: Histórico & Auditoria de Pagamentos Pix */}
      <ModalHistoricoPagamentos
        isOpen={modalHistoricoOpen}
        onClose={() => setModalHistoricoOpen(false)}
      />

      {/* Modal: Desfazer Baixa de Mensalidade */}
      <ModalDesfazerBaixa
        mensalidade={modalDesfazerBaixa}
        cliente={clientes.find((c) => c.id === modalDesfazerBaixa?.clienteId)}
        isOpen={Boolean(modalDesfazerBaixa)}
        onClose={() => setModalDesfazerBaixa(null)}
      />

      {/* Dialog de Notificação e Edição de Mensagem via WhatsApp */}
      {clienteWhatsApp && (
        <WhatsAppDialog
          cliente={clienteWhatsApp}
          mensalidade={mensalidadeWhatsApp || undefined}
          isOpen={modalWhatsAppOpen}
          onClose={() => {
            setModalWhatsAppOpen(false);
            setClienteWhatsApp(null);
            setMensalidadeWhatsApp(null);
          }}
        />
      )}

      {/* Modal de Recibo de Pagamento */}
      <ModalReciboPagamento
        isOpen={Boolean(reciboModalDados)}
        dados={reciboModalDados}
        onClose={() => setReciboModalDados(null)}
      />
    </div>
  );
}
