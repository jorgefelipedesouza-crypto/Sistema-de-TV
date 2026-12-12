import React, { useState } from 'react';
import { Mensalidade, Cliente } from '@/types';
import { useData } from '@/context/DataContext';
import {
  X,
  RotateCcw,
  AlertTriangle,
  Receipt,
  Calendar,
  CheckCircle2,
  DollarSign,
  ShieldAlert,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';

interface ModalDesfazerBaixaProps {
  mensalidade: Mensalidade | null;
  cliente?: Cliente;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function ModalDesfazerBaixa({
  mensalidade,
  cliente,
  isOpen,
  onClose,
  onSuccess,
}: ModalDesfazerBaixaProps) {
  useScrollLock(Boolean(isOpen && mensalidade));
  const { desfazerBaixaMensalidade } = useData();
  const [motivo, setMotivo] = useState('');
  const [salvando, setSalvando] = useState(false);

  if (!isOpen || !mensalidade) return null;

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

  const handleConfirmar = (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    try {
      const res = desfazerBaixaMensalidade(mensalidade.id, motivo.trim() || undefined);
      if (res.sucesso) {
        onClose();
        if (onSuccess) onSuccess();
      }
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 my-auto max-h-[92vh] flex flex-col">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-rose-100 bg-rose-50/70 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-xs">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block">
                Estorno &amp; Correção Financeira
              </span>
              <h3 className="text-base font-extrabold text-slate-900">
                Desfazer Baixa de Mensalidade
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConfirmar} className="flex-1 min-h-0 flex flex-col overflow-hidden text-xs">
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
          {/* Card de Aviso */}
          <div className="bg-rose-50/80 border border-rose-200 rounded-2xl p-3.5 text-rose-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed text-[11px]">
              <strong className="block text-rose-950 font-bold mb-0.5">
                Atenção ao reverter o pagamento:
              </strong>
              <span>
                Esta ação cancelará o recebimento registrado, removerá o pagamento do caixa/extrato e fará com que a fatura volte imediatamente para o status <strong>em aberto</strong>.
              </span>
            </div>
          </div>

          {/* Dados da Fatura a ser Desfeita */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Competência</span>
                <span className="font-mono font-extrabold text-slate-900 text-sm">
                  {mensalidade.referencia}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Valor Liquidado</span>
                <span className="font-mono font-black text-rose-600 text-sm">
                  {formatBRL(mensalidade.valorFinal)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
              <div>
                <span className="text-slate-500 block">Assinante:</span>
                <strong className="text-slate-800">{mensalidade.clienteNome}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Contrato:</span>
                <strong className="font-mono text-slate-800">{mensalidade.numeroContrato}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Data da Baixa:</span>
                <strong className="text-slate-800">{formatDataBR(mensalidade.dataPagamento)}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Forma Utilizada:</span>
                <strong className="text-slate-800">{mensalidade.formaPagamento || 'PIX'}</strong>
              </div>
            </div>

            {mensalidade.endToEndId && (
              <div className="pt-2 border-t border-slate-200 text-[10px] font-mono text-slate-600 break-all">
                <span className="text-slate-400 block font-sans font-bold">EndToEndId Pix Liberado:</span>
                {mensalidade.endToEndId}
              </div>
            )}

            {mensalidade.isencao && (
              <div className="pt-1 text-[10px] text-rose-700 font-bold">
                * Esta fatura havia sido baixada com Isenção Total.
              </div>
            )}

            {mensalidade.descontoAplicado ? (
              <div className="pt-1 text-[10px] text-amber-800 font-medium">
                * Desconto aplicado de {formatBRL(mensalidade.descontoAplicado)} será cancelado.
              </div>
            ) : null}
          </div>

          {/* Campo de Motivo do Estorno */}
          <div>
            <label className="block text-slate-700 font-bold mb-1">
              Motivo do Estorno / Reversão da Baixa:
            </label>
            <textarea
              rows={2}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex: Baixa lançada na mensalidade errada pelo operador, comprovante Pix incorreto, cliente pagou com atraso e cancelou..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-rose-500 text-slate-900 text-xs resize-none placeholder:text-slate-400"
            />
          </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex items-center justify-end gap-2 p-4 border-t border-slate-100 bg-slate-50/50 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={salvando}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors cursor-pointer text-xs shadow-xs disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {salvando ? 'Desfazendo...' : 'Confirmar e Desfazer Baixa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
