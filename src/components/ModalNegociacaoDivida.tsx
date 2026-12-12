import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgePercent,
  Calendar,
  Calculator,
  CheckCircle2,
  ClipboardPaste,
  CreditCard,
  DollarSign,
  Handshake,
  Info,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import { Cliente, Mensalidade } from '@/types';
import { useData } from '@/context/DataContext';
import { normalizarDataIso, obterHojeIso, obterSituacaoMensalidade } from '@/utils/mensalidadeUtils';
import { ReciboPagamentoDados } from '@/utils/reciboUtils';
import { useScrollLock } from '@/utils/scrollLock';
import { toast } from '@/components/ui/sonner';

interface ModalNegociacaoDividaProps {
  isOpen: boolean;
  cliente: Cliente;
  faturasEmAberto: Mensalidade[];
  valorTotalCard: number;
  onClose: () => void;
  onNegociacaoConcluida: (recibo?: ReciboPagamentoDados) => void;
}

export default function ModalNegociacaoDivida({
  isOpen,
  cliente,
  faturasEmAberto,
  valorTotalCard,
  onClose,
  onNegociacaoConcluida,
}: ModalNegociacaoDividaProps) {
  useScrollLock(isOpen);

  const { negociarDividaCliente, verificarPixDuplicado } = useData();
  const hojeIso = obterHojeIso();

  // Separa faturas em aberto entre vencidas/hoje vs futuras (a vencer)
  const { faturasVencidasOuHoje, faturasAVencer, somaVencidasOuHoje, somaTodasFaturas, saldoExtraSemFatura } =
    useMemo(() => {
      const ordenadas = [...faturasEmAberto].sort((a, b) =>
        normalizarDataIso(a.vencimento).localeCompare(normalizarDataIso(b.vencimento))
      );

      const vencidas = ordenadas.filter((m) => {
        const sit = obterSituacaoMensalidade(m);
        return sit.tipo === 'em_atraso' || sit.tipo === 'vence_hoje';
      });
      const futuras = ordenadas.filter((m) => {
        const sit = obterSituacaoMensalidade(m);
        return sit.tipo === 'em_dia';
      });

      const somaTodas = Number(
        ordenadas.reduce((acc, m) => acc + Number(m.valorFinal || 0), 0).toFixed(2)
      );
      const somaVenc = Number(
        vencidas.reduce((acc, m) => acc + Number(m.valorFinal || 0), 0).toFixed(2)
      );
      const extra = Math.max(0, Number((valorTotalCard - somaTodas).toFixed(2)));

      return {
        faturasVencidasOuHoje: vencidas,
        faturasAVencer: futuras,
        somaVencidasOuHoje: somaVenc,
        somaTodasFaturas: somaTodas,
        saldoExtraSemFatura: extra,
      };
    }, [faturasEmAberto, valorTotalCard]);

  const possuiAmbosTipos = faturasVencidasOuHoje.length > 0 && faturasAVencer.length > 0;
  const totalGeralEmAberto = Number((somaTodasFaturas + saldoExtraSemFatura).toFixed(2));

  const [escopo, setEscopo] = useState<'todas_abertas' | 'somente_vencidas'>('todas_abertas');
  const [modo, setModo] = useState<'parcelamento' | 'quitacao_desconto'>('parcelamento');

  // Valores do escopo selecionado
  const faturasSelecionadas = useMemo(() => {
    if (escopo === 'somente_vencidas' && possuiAmbosTipos) {
      return faturasVencidasOuHoje;
    }
    return [...faturasEmAberto].sort((a, b) =>
      normalizarDataIso(a.vencimento).localeCompare(normalizarDataIso(b.vencimento))
    );
  }, [escopo, possuiAmbosTipos, faturasVencidasOuHoje, faturasEmAberto]);

  const totalSelecionado = useMemo(() => {
    if (escopo === 'somente_vencidas' && possuiAmbosTipos) {
      return somaVencidasOuHoje;
    }
    return totalGeralEmAberto;
  }, [escopo, possuiAmbosTipos, somaVencidasOuHoje, totalGeralEmAberto]);

  // Estados de Parcelamento
  const [valorEntrada, setValorEntrada] = useState<string>('');
  const [quantidadeParcelas, setQuantidadeParcelas] = useState<number>(3);
  const [acrescentarMensalidadeMesSemFatura, setAcrescentarMensalidadeMesSemFatura] = useState<boolean>(true);

  // Estados de Quitação com Desconto
  const [valorDesconto, setValorDesconto] = useState<string>('0.00');
  const [percentualDesconto, setPercentualDesconto] = useState<string>('0');
  const [justificativaDesconto, setJustificativaDesconto] = useState<string>(
    'Desconto comercial negociado para quitação total da dívida em aberto'
  );

  // Estados de Pagamento no Ato
  const [formaPagamento, setFormaPagamento] = useState<Mensalidade['formaPagamento']>('PIX');
  const [dataPagamento, setDataPagamento] = useState<string>(hojeIso);
  const [endToEndId, setEndToEndId] = useState<string>('');
  const [observacao, setObservacao] = useState<string>('');
  const [reativarSinalCortado, setReativarSinalCortado] = useState<boolean>(true);
  const [erroValidacao, setErroValidacao] = useState<string | null>(null);

  // Inicializa sugestão padrão quando abre ou muda o total
  useEffect(() => {
    if (!isOpen) return;
    setEscopo(possuiAmbosTipos && somaVencidasOuHoje > 121 ? 'somente_vencidas' : 'todas_abertas');
    setModo('parcelamento');
    setFormaPagamento('PIX');
    setDataPagamento(obterHojeIso());
    setEndToEndId('');
    setObservacao('');
    setErroValidacao(null);
    setReativarSinalCortado(true);
    setAcrescentarMensalidadeMesSemFatura(true);
  }, [isOpen, cliente.id, possuiAmbosTipos, somaVencidasOuHoje]);

  useEffect(() => {
    if (!isOpen) return;
    const sugestaoEntrada =
      totalSelecionado > 0
        ? Math.min(
            Number((totalSelecionado * 0.25).toFixed(2)),
            Number(Math.max(10, totalSelecionado - 1).toFixed(2))
          )
        : 0;
    setValorEntrada(sugestaoEntrada > 0 ? sugestaoEntrada.toFixed(2) : '');
    setQuantidadeParcelas(3);
    setValorDesconto('0.00');
    setPercentualDesconto('0');
    setErroValidacao(null);
  }, [isOpen, totalSelecionado]);

  if (!isOpen) return null;

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const formatDataBR = (iso?: string) => {
    if (!iso) return '—';
    const clean = normalizarDataIso(iso);
    const parts = clean.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return iso;
  };

  // Cálculos ao vivo — Parcelamento
  const entradaNum = Math.max(0, Number(String(valorEntrada).replace(',', '.')) || 0);
  const qtdNum = Math.max(1, Math.min(24, Math.floor(Number(quantidadeParcelas) || 1)));
  const saldoAParcelar = Math.max(0, Number((totalSelecionado - entradaNum).toFixed(2)));
  const baseParcela = Math.floor((saldoAParcelar / qtdNum) * 100) / 100;
  const diffCents = Math.round((saldoAParcelar - baseParcela * qtdNum) * 100);

  // Prévia das mensalidades a vencer com as parcelas somadas
  const previaParcelas = (() => {
    const lista: Array<{
      numero: number;
      referencia: string;
      vencimento: string;
      valorOriginalMes: number;
      valorParcela: number;
      valorTotalMes: number;
      tipo: 'soma_existente' | 'nova_fatura';
    }> = [];

    const aVencerAlvo = escopo === 'somente_vencidas' && possuiAmbosTipos ? faturasAVencer : [];
    const diaVenc = cliente.diaVencimento || 10;
    const pad = (n: number) => String(n).padStart(2, '0');
    const agora = new Date();
    let cursorMes = agora.getMonth() + 1;
    let cursorAno = agora.getFullYear();

    const ultimaExistente = aVencerAlvo[aVencerAlvo.length - 1];
    if (ultimaExistente && ultimaExistente.referencia.includes('/')) {
      const [uM, uA] = ultimaExistente.referencia.split('/').map(Number);
      if (!isNaN(uM) && !isNaN(uA)) {
        cursorMes = uM;
        cursorAno = uA;
      }
    }

    for (let i = 0; i < qtdNum; i++) {
      const valParcela = Number((baseParcela + (i < diffCents ? 0.01 : 0)).toFixed(2));
      const existente = aVencerAlvo[i];

      if (existente) {
        lista.push({
          numero: i + 1,
          referencia: existente.referencia,
          vencimento: normalizarDataIso(existente.vencimento),
          valorOriginalMes: Number(existente.valorFinal || 0),
          valorParcela: valParcela,
          valorTotalMes: Number((Number(existente.valorFinal || 0) + valParcela).toFixed(2)),
          tipo: 'soma_existente',
        });
      } else {
        cursorMes += 1;
        if (cursorMes > 12) {
          cursorMes = 1;
          cursorAno += 1;
        }
        const ultimoDia = new Date(cursorAno, cursorMes, 0).getDate();
        const diaReal = Math.min(diaVenc, ultimoDia);
        const refNova = `${pad(cursorMes)}/${cursorAno}`;
        const vencNova = `${cursorAno}-${pad(cursorMes)}-${pad(diaReal)}`;
        const baseMensal = acrescentarMensalidadeMesSemFatura
          ? Number(cliente.valorMensalidadePlano || 0)
          : 0;

        lista.push({
          numero: i + 1,
          referencia: refNova,
          vencimento: vencNova,
          valorOriginalMes: baseMensal,
          valorParcela: valParcela,
          valorTotalMes: Number((baseMensal + valParcela).toFixed(2)),
          tipo: 'nova_fatura',
        });
      }
    }

    return lista;
  })();

  // Cálculos ao vivo — Quitação com Desconto
  const descontoNum = Math.max(0, Math.min(totalSelecionado, Number(String(valorDesconto).replace(',', '.')) || 0));
  const valorFinalQuitacao = Math.max(0, Number((totalSelecionado - descontoNum).toFixed(2)));

  const handleAlterarDescontoReais = (raw: string) => {
    setValorDesconto(raw);
    const val = Math.max(0, Math.min(totalSelecionado, Number(raw.replace(',', '.')) || 0));
    const pct = totalSelecionado > 0 ? (val / totalSelecionado) * 100 : 0;
    setPercentualDesconto(pct.toFixed(1));
  };

  const handleAlterarPercentual = (raw: string) => {
    setPercentualDesconto(raw);
    const pct = Math.max(0, Math.min(100, Number(raw.replace(',', '.')) || 0));
    const desc = (totalSelecionado * pct) / 100;
    setValorDesconto(desc.toFixed(2));
  };

  const handleAlterarValorFinalQuitacao = (raw: string) => {
    const valFinal = Math.max(0, Math.min(totalSelecionado, Number(raw.replace(',', '.')) || 0));
    const desc = Math.max(0, totalSelecionado - valFinal);
    setValorDesconto(desc.toFixed(2));
    const pct = totalSelecionado > 0 ? (desc / totalSelecionado) * 100 : 0;
    setPercentualDesconto(pct.toFixed(1));
  };

  const handleColarPix = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setEndToEndId(text.trim());
        setErroValidacao(null);
        toast.info('Identificador Pix colado.');
      }
    } catch {
      toast.error('Não foi possível acessar a área de transferência.');
    }
  };

  const valorPagoNoAto = modo === 'quitacao_desconto' ? valorFinalQuitacao : entradaNum;
  const pixCheck =
    formaPagamento === 'PIX' && endToEndId.trim().length > 0 && valorPagoNoAto > 0
      ? verificarPixDuplicado(endToEndId)
      : null;

  const handleConfirmar = (e: React.FormEvent) => {
    e.preventDefault();
    setErroValidacao(null);

    if (totalSelecionado <= 0) {
      setErroValidacao('Não há saldo em aberto válido para negociar.');
      return;
    }

    if (modo === 'parcelamento') {
      if (isNaN(entradaNum) || entradaNum <= 0) {
        setErroValidacao('Informe um valor de entrada maior que R$ 0,00 para pagamento no ato da negociação.');
        return;
      }
      if (entradaNum >= totalSelecionado) {
        setErroValidacao(
          'O valor da entrada já quita toda a dívida selecionada. Use a aba "Quitação Total com Desconto" para finalizar à vista.'
        );
        return;
      }
      if (qtdNum < 1 || qtdNum > 24) {
        setErroValidacao('Informe entre 1 e 24 parcelas.');
        return;
      }
    } else {
      if (descontoNum > totalSelecionado) {
        setErroValidacao('O desconto não pode ultrapassar o valor total da dívida.');
        return;
      }
      if (descontoNum > 0 && !justificativaDesconto.trim()) {
        setErroValidacao('Informe a justificativa do desconto para quitação total.');
        return;
      }
    }

    if (formaPagamento === 'PIX' && valorPagoNoAto > 0) {
      const check = verificarPixDuplicado(endToEndId);
      if (!check.valido) {
        setErroValidacao(check.mensagemErro || 'Identificador Pix inválido ou já utilizado.');
        return;
      }
    }

    const res = negociarDividaCliente({
      clienteId: cliente.id,
      modo,
      escopo: possuiAmbosTipos ? escopo : 'todas_abertas',
      faturaIds: faturasSelecionadas.map((f) => f.id),
      valorTotalSelecionado: totalSelecionado,
      formaPagamento,
      dataPagamento,
      endToEndId: formaPagamento === 'PIX' ? endToEndId : undefined,
      observacao: observacao.trim() || undefined,
      reativarSinalCortado,
      valorEntrada: modo === 'parcelamento' ? entradaNum : undefined,
      quantidadeParcelas: modo === 'parcelamento' ? qtdNum : undefined,
      acrescentarMensalidadeMesSemFatura:
        modo === 'parcelamento' ? acrescentarMensalidadeMesSemFatura : undefined,
      valorDesconto: modo === 'quitacao_desconto' ? descontoNum : undefined,
      justificativaDesconto:
        modo === 'quitacao_desconto' ? justificativaDesconto.trim() : undefined,
    });

    if (!res.sucesso) {
      setErroValidacao(res.mensagem || 'Não foi possível concluir a negociação.');
      return;
    }

    onNegociacaoConcluida(res.recibo);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl my-auto max-h-[92vh] flex flex-col overflow-hidden text-xs shadow-2xl animate-in fade-in zoom-in-95 duration-150">
        {/* Cabeçalho Fixo */}
        <div className="bg-gradient-to-r from-[#0B132B] to-slate-800 px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Handshake className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">
                Negociação de Dívida em Aberto
              </span>
              <h3 className="text-base font-extrabold tracking-tight truncate">
                {cliente.nome} <span className="text-slate-300 font-mono text-xs">({cliente.numeroContrato})</span>
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
            title="Fechar janela de negociação"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário com Corpo Rolável + Rodapé Fixo */}
        <form onSubmit={handleConfirmar} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4">
            {/* Resumo Total em Aberto */}
            <div className="bg-rose-50/70 border border-rose-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700 block">
                    Soma Total em Aberto
                  </span>
                  <p className="text-2xl font-black font-mono tabular-nums text-rose-800 leading-tight mt-0.5">
                    {formatBRL(totalGeralEmAberto)}
                  </p>
                  <span className="text-[11px] text-rose-700/80">
                    {faturasEmAberto.length} fatura(s) em aberto
                    {saldoExtraSemFatura > 0 && ` + ${formatBRL(saldoExtraSemFatura)} de saldo avulso`}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <div className="bg-white border border-rose-200 rounded-xl px-3 py-1.5">
                    <span className="text-slate-500 block text-[10px]">Vencidas / Hoje</span>
                    <strong className="font-mono text-rose-700">
                      {faturasVencidasOuHoje.length} ({formatBRL(somaVencidasOuHoje)})
                    </strong>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl px-3 py-1.5">
                    <span className="text-slate-500 block text-[10px]">A Vencer</span>
                    <strong className="font-mono text-slate-800">
                      {faturasAVencer.length} ({formatBRL(Math.max(0, somaTodasFaturas - somaVencidasOuHoje))})
                    </strong>
                  </div>
                </div>
              </div>

              {/* Seletor de escopo quando existem tanto faturas vencidas quanto futuras a vencer */}
              {possuiAmbosTipos && (
                <div className="pt-2 border-t border-rose-200/70 flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => setEscopo('todas_abertas')}
                    className={`flex-1 py-2 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                      escopo === 'todas_abertas'
                        ? 'bg-[#0B132B] text-white border-[#0B132B] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-bold block text-xs">
                      Todas as faturas em aberto ({formatBRL(totalGeralEmAberto)})
                    </span>
                    <span className={`text-[10px] ${escopo === 'todas_abertas' ? 'text-slate-300' : 'text-slate-500'}`}>
                      Soma toda a dívida em aberto ({faturasEmAberto.length} faturas)
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEscopo('somente_vencidas')}
                    className={`flex-1 py-2 px-3 rounded-xl border text-left transition-all cursor-pointer ${
                      escopo === 'somente_vencidas'
                        ? 'bg-[#0B132B] text-white border-[#0B132B] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span className="font-bold block text-xs">
                      Somente vencidas ({formatBRL(somaVencidasOuHoje)})
                    </span>
                    <span className={`text-[10px] ${escopo === 'somente_vencidas' ? 'text-slate-300' : 'text-slate-500'}`}>
                      Mantém as {faturasAVencer.length} a vencer e soma as parcelas nelas
                    </span>
                  </button>
                </div>
              )}

              {/* Lista resumida das faturas incluídas */}
              {faturasSelecionadas.length > 0 && (
                <div className="bg-white/80 border border-rose-200/80 rounded-xl p-2.5 max-h-28 overflow-y-auto custom-scrollbar">
                  <div className="flex flex-wrap gap-1.5">
                    {faturasSelecionadas.map((f) => {
                      const sit = obterSituacaoMensalidade(f);
                      return (
                        <span
                          key={f.id}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-semibold border ${
                            sit.tipo === 'em_atraso'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          <span className="font-mono font-bold">{f.referencia}</span>
                          <span>&bull;</span>
                          <span className="font-mono">{formatBRL(f.valorFinal)}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Escolha do Tipo de Negociação */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setModo('parcelamento');
                  setErroValidacao(null);
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  modo === 'parcelamento'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calculator className="w-4 h-4 text-amber-600" />
                Parcelar com Entrada
              </button>

              <button
                type="button"
                onClick={() => {
                  setModo('quitacao_desconto');
                  setErroValidacao(null);
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  modo === 'quitacao_desconto'
                    ? 'bg-white text-emerald-800 shadow-xs border border-emerald-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BadgePercent className="w-4 h-4 text-emerald-600" />
                Quitação Total com Desconto
              </button>
            </div>

            {/* MODO 1: PARCELAMENTO COM ENTRADA */}
            {modo === 'parcelamento' && (
              <div className="space-y-4">
                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">
                        Valor da Entrada (pago no ato) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-bold">
                          R$
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          max={Math.max(0.01, totalSelecionado - 0.01)}
                          required
                          value={valorEntrada}
                          onChange={(e) => {
                            setValorEntrada(e.target.value);
                            setErroValidacao(null);
                          }}
                          placeholder="0.00"
                          className="w-full bg-white border border-amber-300 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-900 font-mono font-extrabold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-600"
                        />
                      </div>
                      <span className="text-[10px] text-amber-800 mt-1 block">
                        A entrada será baixada como paga hoje.
                      </span>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-bold mb-1">
                        Quantidade de Parcelas (meses a vencer) *
                      </label>
                      <select
                        value={quantidadeParcelas}
                        onChange={(e) => setQuantidadeParcelas(Number(e.target.value))}
                        className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-sm text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-600"
                      >
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 18, 24].map((n) => (
                          <option key={n} value={n}>
                            {n}x {saldoAParcelar > 0 ? `de ${formatBRL(saldoAParcelar / n)}` : ''}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {[2, 3, 4, 6, 10, 12].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setQuantidadeParcelas(n)}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                              quantidadeParcelas === n
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-amber-100'
                            }`}
                          >
                            {n}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Resumo Matemático */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-amber-200/80 text-center">
                    <div className="bg-white rounded-xl p-2 border border-amber-200">
                      <span className="text-[10px] text-slate-500 block">Entrada Hoje</span>
                      <strong className="text-xs font-mono font-extrabold text-emerald-700">
                        {formatBRL(entradaNum)}
                      </strong>
                    </div>
                    <div className="bg-white rounded-xl p-2 border border-amber-200">
                      <span className="text-[10px] text-slate-500 block">Parcela do Acordo</span>
                      <strong className="text-xs font-mono font-extrabold text-amber-800">
                        {qtdNum}x {formatBRL(baseParcela)}
                      </strong>
                    </div>
                    <div className="bg-white rounded-xl p-2 border border-amber-200">
                      <span className="text-[10px] text-slate-500 block">Parcela + Mensalidade</span>
                      <strong className="text-xs font-mono font-extrabold text-slate-900">
                        {previaParcelas[0] ? formatBRL(previaParcelas[0].valorTotalMes) : formatBRL(baseParcela)}/mês
                      </strong>
                    </div>
                  </div>

                  {previaParcelas.some((p) => p.tipo === 'nova_fatura') &&
                    Number(cliente.valorMensalidadePlano || 0) > 0 && (
                      <label className="flex items-start gap-2 pt-2 text-[11px] text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={acrescentarMensalidadeMesSemFatura}
                          onChange={(e) => setAcrescentarMensalidadeMesSemFatura(e.target.checked)}
                          className="mt-0.5 rounded border-slate-300 text-amber-600"
                        />
                        <span>
                          <strong>Somar mensalidade do plano ({formatBRL(cliente.valorMensalidadePlano)}/mês)</strong> com a parcela do acordo nos meses a vencer (Parcela + Mensalidade).
                          {escopo === 'todas_abertas' && possuiAmbosTipos && (
                            <span className="block text-[10px] text-amber-800 mt-0.5">
                              Obs.: Você selecionou todas as faturas em aberto; desmarque esta opção se as mensalidades futuras já estiverem incluídas no valor total acima.
                            </span>
                          )}
                        </span>
                      </label>
                    )}
                </div>

                {/* Prévia das Parcelas nas Mensalidades a Vencer */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      Prévia das Mensalidades a Vencer (Parcela do Acordo + Mensalidade)
                    </span>
                    <span className="text-[10px] text-slate-500">{previaParcelas.length} mês(es)</span>
                  </div>
                  <div className="max-h-36 overflow-y-auto custom-scrollbar space-y-1.5 pr-1">
                    {previaParcelas.map((p) => (
                      <div
                        key={p.numero}
                        className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-[11px]"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono font-bold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
                            {p.numero}/{qtdNum}
                          </span>
                          <span className="font-bold text-slate-900">{p.referencia}</span>
                          <span className="text-slate-400">Venc. {formatDataBR(p.vencimento)}</span>
                        </div>
                        <div className="text-right font-mono shrink-0">
                          {p.valorOriginalMes > 0 ? (
                            <span className="text-[10px] text-slate-500 mr-1.5">
                              (Mens. {formatBRL(p.valorOriginalMes)} + Parc. {formatBRL(p.valorParcela)})
                            </span>
                          ) : null}
                          <strong className="text-slate-900 font-extrabold">
                            {formatBRL(p.valorTotalMes)}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* MODO 2: QUITAÇÃO TOTAL COM DESCONTO */}
            {modo === 'quitacao_desconto' && (
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-extrabold text-emerald-900 block">
                      Autonomia de Desconto para Pagamento Total
                    </span>
                    <span className="text-[10px] text-emerald-700">
                      Defina o desconto em R$ ou % para quitar todo o saldo selecionado hoje.
                    </span>
                  </div>
                </div>

                {/* Chips de desconto rápido */}
                <div className="flex flex-wrap gap-1.5">
                  {[0, 5, 10, 15, 20, 30, 50].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleAlterarPercentual(String(pct))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                        Math.round(Number(percentualDesconto || 0)) === pct
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {pct === 0 ? 'Sem desconto' : `${pct}% OFF`}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Desconto (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={totalSelecionado}
                      value={valorDesconto}
                      onChange={(e) => handleAlterarDescontoReais(e.target.value)}
                      className="w-full bg-white border border-emerald-300 rounded-xl px-3 py-2 text-sm text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Desconto (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={percentualDesconto}
                      onChange={(e) => handleAlterarPercentual(e.target.value)}
                      className="w-full bg-white border border-emerald-300 rounded-xl px-3 py-2 text-sm text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-emerald-900 font-extrabold mb-1">
                      Valor Final a Pagar (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={totalSelecionado}
                      value={valorFinalQuitacao.toFixed(2)}
                      onChange={(e) => handleAlterarValorFinalQuitacao(e.target.value)}
                      className="w-full bg-emerald-100/80 border border-emerald-400 rounded-xl px-3 py-2 text-sm text-emerald-950 font-mono font-black focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Justificativa do Desconto {descontoNum > 0 ? '*' : '(opcional)'}
                  </label>
                  <input
                    type="text"
                    required={descontoNum > 0}
                    value={justificativaDesconto}
                    onChange={(e) => setJustificativaDesconto(e.target.value)}
                    placeholder="Ex: Desconto autorizado pela atendente para quitação à vista"
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>
            )}

            {/* Dados do Pagamento no Ato (Entrada ou Quitação Total) */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                  {modo === 'parcelamento'
                    ? `Pagamento da Entrada no Ato (${formatBRL(entradaNum)})`
                    : `Pagamento da Quitação (${formatBRL(valorFinalQuitacao)})`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Forma de Pagamento *</label>
                  <select
                    value={formaPagamento}
                    onChange={(e) => {
                      setFormaPagamento(e.target.value as Mensalidade['formaPagamento']);
                      setErroValidacao(null);
                    }}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold"
                  >
                    <option value="PIX">PIX</option>
                    <option value="Dinheiro">Dinheiro / Espécie</option>
                    <option value="Cartao">Cartão de Crédito / Débito</option>
                    <option value="Boleto">Boleto Bancário</option>
                    <option value="Transferencia">Transferência (TED / DOC)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Data do Pagamento *</label>
                  <input
                    type="date"
                    required
                    value={dataPagamento}
                    onChange={(e) => setDataPagamento(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold"
                  />
                </div>
              </div>

              {formaPagamento === 'PIX' && valorPagoNoAto > 0 && (
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-extrabold text-blue-950 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                      ID da Transação Pix (EndToEndId) *
                    </label>
                    <button
                      type="button"
                      onClick={handleColarPix}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-blue-200 text-blue-700 text-[10px] font-bold hover:bg-blue-100 cursor-pointer"
                    >
                      <ClipboardPaste className="w-3 h-3" />
                      Colar
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={endToEndId}
                    onChange={(e) => {
                      setEndToEndId(e.target.value);
                      setErroValidacao(null);
                    }}
                    placeholder="Ex: E00038166202611261200ABCDEF12345"
                    className="w-full bg-white border border-blue-300 rounded-lg px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  {pixCheck && (
                    <p
                      className={`text-[10px] font-bold flex items-center gap-1 ${
                        pixCheck.valido ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {pixCheck.valido ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> EndToEndId válido e exclusivo.
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3 h-3" /> {pixCheck.mensagemErro}
                        </>
                      )}
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Observação da Negociação (opcional)
                </label>
                <input
                  type="text"
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  placeholder="Ex: Combinado com o assinante pelo WhatsApp..."
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>

              {cliente.statusSinal === 'bloqueado' && (
                <label className="flex items-center gap-2 pt-1 text-[11px] font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reativarSinalCortado}
                    onChange={(e) => setReativarSinalCortado(e.target.checked)}
                    className="rounded border-emerald-400 text-emerald-600"
                  />
                  <span>Reativar sinal cortado para &ldquo;Ativo&rdquo; automaticamente após confirmar</span>
                </label>
              )}
            </div>

            {erroValidacao && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{erroValidacao}</span>
              </div>
            )}

            <div className="flex items-start gap-2 text-[11px] text-slate-500 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
              <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Após confirmar, será gerado automaticamente o <strong>Recibo de Pagamento</strong> com opções de imprimir, copiar ou encaminhar no WhatsApp.
              </span>
            </div>
          </div>

          {/* Rodapé Fixo */}
          <div className="p-4 sm:px-6 border-t border-slate-100 bg-slate-50/90 shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              className={`px-5 py-2.5 rounded-xl text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all ${
                modo === 'quitacao_desconto'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25'
                  : 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/25'
              }`}
            >
              <Receipt className="w-4 h-4" />
              {modo === 'quitacao_desconto'
                ? `Confirmar Quitação (${formatBRL(valorFinalQuitacao)}) e Gerar Recibo`
                : `Confirmar Negociação (Entrada ${formatBRL(entradaNum)}) e Gerar Recibo`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
