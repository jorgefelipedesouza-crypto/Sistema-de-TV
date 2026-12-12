import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  Receipt,
  Send,
  X,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';
import {
  ReciboPagamentoDados,
  formatarBRLRecibo,
  formatarDataReciboBR,
  gerarTextoReciboWhatsApp,
  normalizarTelefoneWhatsApp,
} from '@/utils/reciboUtils';

interface ModalReciboPagamentoProps {
  isOpen: boolean;
  dados: ReciboPagamentoDados | null;
  onClose: () => void;
}

export default function ModalReciboPagamento({
  isOpen,
  dados,
  onClose,
}: ModalReciboPagamentoProps) {
  useScrollLock(isOpen && Boolean(dados));

  const [telefoneWhatsApp, setTelefoneWhatsApp] = useState('');
  const [copiado, setCopiado] = useState(false);

  const textoWhatsAppPadrao = useMemo(() => {
    if (!dados) return '';
    return gerarTextoReciboWhatsApp(dados);
  }, [dados]);

  const [mensagemWhatsApp, setMensagemWhatsApp] = useState('');

  useEffect(() => {
    if (isOpen && dados) {
      setTelefoneWhatsApp(dados.clienteTelefone || '');
      setMensagemWhatsApp(gerarTextoReciboWhatsApp(dados));
      setCopiado(false);
    }
  }, [isOpen, dados]);

  if (!isOpen || !dados) return null;

  const textoFinal = mensagemWhatsApp || textoWhatsAppPadrao;
  const telefoneNormalizado = normalizarTelefoneWhatsApp(telefoneWhatsApp);
  const telefoneValido = telefoneNormalizado.length >= 12;
  const whatsappUrl = telefoneValido
    ? `https://wa.me/${telefoneNormalizado}?text=${encodeURIComponent(textoFinal)}`
    : `https://wa.me/?text=${encodeURIComponent(textoFinal)}`;

  const handleCopiar = async () => {
    try {
      await navigator.clipboard.writeText(textoFinal);
      setCopiado(true);
      toast.success('Recibo copiado para enviar no WhatsApp!');
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      toast.error('Não foi possível copiar o recibo.');
    }
  };

  const handleImprimir = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain print:bg-white print:p-0 print:static"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl my-auto max-h-[92vh] flex flex-col overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-150 print:max-h-none print:shadow-none print:border-0 print:rounded-none">
        {/* Cabeçalho do Modal */}
        <div className="bg-gradient-to-r from-[#0B132B] to-slate-800 px-5 py-4 text-white flex items-center justify-between shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                Pagamento Confirmado
              </span>
              <h3 className="text-base font-extrabold tracking-tight">
                Recibo de Pagamento
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="Fechar recibo"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo com rolagem interna */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4 text-xs text-slate-700 print:overflow-visible print:p-0">
          {/* Área Imprimível do Recibo */}
          <div
            id="recibo-pagamento-imprimivel"
            className="bg-white border-2 border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs"
          >
            <div className="flex items-start justify-between gap-3 border-b border-dashed border-slate-300 pb-3.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Comprovante de Quitação
                </p>
                <h4 className="text-base font-black text-slate-900 mt-0.5">
                  RECIBO DE PAGAMENTO
                </h4>
                {dados.numeroContrato && (
                  <p className="text-[11px] font-mono text-slate-600 mt-0.5">
                    Contrato: <strong className="text-slate-900">{dados.numeroContrato}</strong>
                  </p>
                )}
              </div>

              <div className="text-right shrink-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  PAGO
                </span>
                <p className="text-lg font-black text-emerald-700 mt-1.5">
                  {formatarBRLRecibo(dados.valorPago)}
                </p>
              </div>
            </div>

            {/* Grade de Informações Obrigatórias do Recibo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Nome do Cliente
                </span>
                <strong className="text-sm font-extrabold text-slate-900 block mt-0.5">
                  {dados.clienteNome}
                </strong>
                {dados.documento && (
                  <span className="text-[11px] text-slate-500 font-mono">
                    Documento: {dados.documento}
                  </span>
                )}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Mês de Referência
                </span>
                <strong className="text-sm font-extrabold text-slate-900 block mt-0.5">
                  {dados.referencia}
                </strong>
              </div>

              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                  Data do Pagamento
                </span>
                <strong className="text-sm font-extrabold text-emerald-950 block mt-0.5">
                  {formatarDataReciboBR(dados.dataPagamento)}
                </strong>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Vencimento do Cliente
                </span>
                <strong className="text-sm font-extrabold text-slate-900 block mt-0.5">
                  {formatarDataReciboBR(dados.dataVencimento)}
                </strong>
                {dados.diaVencimentoCliente && (
                  <span className="text-[10px] text-slate-500">
                    Vencimento fixo: todo dia {String(dados.diaVencimentoCliente).padStart(2, '0')}
                  </span>
                )}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Forma de Pagamento
                </span>
                <strong className="text-sm font-extrabold text-slate-900 block mt-0.5">
                  {dados.formaPagamento || 'PIX'}
                </strong>
                {dados.planoTV && (
                  <span className="text-[10px] text-slate-500 block truncate" title={dados.planoTV}>
                    Plano: {dados.planoTV}
                  </span>
                )}
              </div>

              <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-slate-500" />
                  Endereço Completo da Instalação
                </span>
                <p className="text-xs font-bold text-slate-900 mt-1 leading-relaxed">
                  {dados.enderecoCompleto}
                </p>
              </div>
            </div>

            {dados.endToEndId && (
              <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-2.5 text-[11px]">
                <span className="font-bold text-blue-900 block">Identificador Pix (EndToEndId):</span>
                <span className="font-mono text-blue-800 break-all">{dados.endToEndId}</span>
              </div>
            )}

            {dados.observacao && (
              <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 text-[11px] text-amber-900">
                <span className="font-bold">Observação:</span> {dados.observacao}
              </div>
            )}

            <div className="border-t border-dashed border-slate-300 pt-3 flex items-center justify-between text-[10px] text-slate-500">
              <span>Recibo emitido em {new Date().toLocaleString('pt-BR')}</span>
              <span className="font-semibold text-slate-700">Autenticação Eletrônica</span>
            </div>
          </div>

          {/* Configuração e prévia para envio por WhatsApp (oculta na impressão) */}
          <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4 space-y-3 print:hidden">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-emerald-950 flex items-center gap-1.5 text-xs">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                Envio por WhatsApp
              </span>
              {!telefoneValido && (
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                  Sem DDD/número — abrirá seleção de contato
                </span>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Phone className="w-3 h-3 text-emerald-600" />
                Telefone WhatsApp do Cliente:
              </label>
              <input
                type="text"
                value={telefoneWhatsApp}
                onChange={(e) => setTelefoneWhatsApp(e.target.value)}
                placeholder="(00) 00000-0000"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Texto do Recibo para WhatsApp:
                </label>
                <span className="text-[10px] text-slate-400">Editável antes de enviar</span>
              </div>
              <textarea
                rows={6}
                value={mensagemWhatsApp}
                onChange={(e) => setMensagemWhatsApp(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-[11px] text-slate-900 leading-relaxed focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Rodapé Fixo com Botões: Imprimir, Copiar e Encaminhar no WhatsApp */}
        <div className="p-4 sm:px-6 border-t border-slate-100 bg-slate-50/80 shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleImprimir}
            className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-700" />
            Imprimir
          </button>

          <button
            type="button"
            onClick={handleCopiar}
            className={`py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
              copiado
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
            }`}
          >
            {copiado ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4 text-slate-600" />
            )}
            {copiado ? 'Copiado!' : 'Copiar p/ WhatsApp'}
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              toast.success(
                telefoneValido
                  ? 'Encaminhando recibo no WhatsApp do cliente...'
                  : 'Abrindo WhatsApp para escolher o contato e encaminhar o recibo...'
              );
            }}
            className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/30 transition-all cursor-pointer text-center"
          >
            <Send className="w-4 h-4" />
            Encaminhar no WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
