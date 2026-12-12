import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  FileText,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  Send,
  Tv,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';
import {
  formatarDataReciboBR,
  normalizarTelefoneWhatsApp,
} from '@/utils/reciboUtils';
import {
  OrdemServicoDados,
  gerarTextoOrdemServicoWhatsApp,
} from '@/utils/ordemServicoUtils';

interface ModalOrdemServicoProps {
  isOpen: boolean;
  dados: OrdemServicoDados | null;
  onClose: () => void;
}

export default function ModalOrdemServico({
  isOpen,
  dados,
  onClose,
}: ModalOrdemServicoProps) {
  useScrollLock(isOpen && Boolean(dados));

  const [telefoneTecnicoWhatsApp, setTelefoneTecnicoWhatsApp] = useState('');
  const [mensagemWhatsApp, setMensagemWhatsApp] = useState('');
  const [copiado, setCopiado] = useState(false);

  const textoPadrao = useMemo(() => {
    if (!dados) return '';
    return gerarTextoOrdemServicoWhatsApp(dados);
  }, [dados]);

  useEffect(() => {
    if (isOpen && dados) {
      setTelefoneTecnicoWhatsApp(dados.tecnicoTelefone || '');
      setMensagemWhatsApp(gerarTextoOrdemServicoWhatsApp(dados));
      setCopiado(false);
    }
  }, [isOpen, dados]);

  if (!isOpen || !dados) return null;

  const textoFinal = mensagemWhatsApp || textoPadrao;
  const telefoneNormalizado = normalizarTelefoneWhatsApp(telefoneTecnicoWhatsApp);
  const telefoneValido = telefoneNormalizado.length >= 12;
  const whatsappUrl = telefoneValido
    ? `https://wa.me/${telefoneNormalizado}?text=${encodeURIComponent(textoFinal)}`
    : `https://wa.me/?text=${encodeURIComponent(textoFinal)}`;

  const handleCopiar = async () => {
    try {
      await navigator.clipboard.writeText(textoFinal);
      setCopiado(true);
      toast.success('Ordem de Serviço copiada para encaminhar ao técnico!');
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      toast.error('Não foi possível copiar a Ordem de Serviço.');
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
            <div className="w-10 h-10 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300 block">
                Encaminhamento Técnico por Escrito
              </span>
              <h3 className="text-base font-extrabold tracking-tight">
                Ordem de Serviço ({dados.numeroOS})
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            title="Fechar Ordem de Serviço"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4 text-xs text-slate-700 print:overflow-visible print:p-0">
          {/* Documento Imprimível da Ordem de Serviço */}
          <div
            id="ordem-servico-imprimivel"
            className="bg-white border-2 border-slate-200 rounded-2xl p-5 space-y-4 shadow-2xs"
          >
            <div className="flex items-start justify-between gap-3 border-b border-dashed border-slate-300 pb-3.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Documento de Atendimento Externo
                </p>
                <h4 className="text-base font-black text-slate-900 mt-0.5">
                  ORDEM DE SERVIÇO — {dados.numeroOS}
                </h4>
                <p className="text-[11px] text-slate-600 mt-0.5 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-blue-600" />
                  <strong className="text-slate-900">{dados.tipoServicoDescricao}</strong>
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-extrabold">
                  <Calendar className="w-3.5 h-3.5 text-blue-600" />
                  {formatarDataReciboBR(dados.dataServico)}
                </span>
                <p className="text-[11px] text-slate-600 mt-1.5">
                  Técnico: <strong className="text-slate-900">{dados.tecnicoNome}</strong>
                </p>
              </div>
            </div>

            {/* Dados do Cliente e Instalação */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <User className="w-3 h-3 text-slate-500" />
                  Nome do Cliente
                </span>
                <strong className="text-sm font-extrabold text-slate-900 block mt-0.5">
                  {dados.clienteNome}
                </strong>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-[11px] text-slate-600">
                  {dados.numeroContrato && (
                    <span className="font-mono">
                      Contrato: <strong className="text-slate-900">{dados.numeroContrato}</strong>
                    </span>
                  )}
                  {dados.clienteTelefone && (
                    <span className="font-mono">
                      Telefone: <strong className="text-slate-900">{dados.clienteTelefone}</strong>
                    </span>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Wrench className="w-3 h-3 text-slate-500" />
                  Serviço Solicitado
                </span>
                <strong className="text-xs font-extrabold text-slate-900 block mt-0.5">
                  {dados.tipoServicoDescricao}
                </strong>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Tv className="w-3 h-3 text-slate-500" />
                  Plano / Pontos TV
                </span>
                <strong className="text-xs font-extrabold text-slate-900 block mt-0.5">
                  {dados.planoTV
                    ? `${dados.planoTV}${dados.pontosTV ? ` (${dados.pontosTV} ponto${dados.pontosTV > 1 ? 's' : ''})` : ''}`
                    : 'Conforme cadastro do assinante'}
                </strong>
              </div>

              <div className="sm:col-span-2 bg-blue-50/50 border border-blue-200 rounded-xl p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-blue-600" />
                  Endereço Completo para Atendimento
                </span>
                <p className="text-xs font-bold text-slate-900 mt-1 leading-relaxed">
                  {dados.enderecoCompleto}
                </p>
                {dados.bloco && (
                  <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-blue-100 text-blue-900 font-mono text-[10px] font-bold">
                    Bloco: {dados.bloco}
                  </span>
                )}
              </div>
            </div>

            {/* Observações / O que executar */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">
                Descrição / Observações para o Técnico:
              </span>
              <p className="text-xs font-medium text-slate-900 whitespace-pre-line leading-relaxed">
                {dados.observacoes?.trim() || 'Seguir procedimento padrão para o serviço solicitado.'}
              </p>
            </div>

            {/* Rodapé do documento impresso */}
            <div className="border-t border-dashed border-slate-300 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-slate-500">
              <span>
                OS emitida em {new Date().toLocaleString('pt-BR')}
                {dados.emitidoPor ? ` por ${dados.emitidoPor}` : ''}
              </span>
              <span className="font-semibold text-slate-700">
                Assinatura / Conferência: __________________________
              </span>
            </div>
          </div>

          {/* Encaminhamento por escrito via WhatsApp ao Técnico (oculto na impressão) */}
          <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4 space-y-3 print:hidden">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-emerald-950 flex items-center gap-1.5 text-xs">
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                Encaminhar Ordem de Serviço para o Técnico
              </span>
              {!telefoneValido && (
                <span className="text-[10px] font-semibold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                  Sem nº do técnico — abrirá lista de contatos
                </span>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Phone className="w-3 h-3 text-emerald-600" />
                WhatsApp do Técnico ({dados.tecnicoNome}):
              </label>
              <input
                type="text"
                value={telefoneTecnicoWhatsApp}
                onChange={(e) => setTelefoneTecnicoWhatsApp(e.target.value)}
                placeholder="(21) 99999-9999 (opcional — ou escolha no WhatsApp)"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">
                  Ordem de Serviço por Escrito (para copiar ou enviar):
                </label>
                <span className="text-[10px] text-slate-400">Editável antes de encaminhar</span>
              </div>
              <textarea
                rows={8}
                value={mensagemWhatsApp}
                onChange={(e) => setMensagemWhatsApp(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-[11px] text-slate-900 leading-relaxed focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Rodapé Fixo com Botões */}
        <div className="p-4 sm:px-6 border-t border-slate-100 bg-slate-50/80 shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleImprimir}
            className="py-2.5 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-slate-700" />
            Imprimir OS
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
            {copiado ? 'Copiado!' : 'Copiar Texto'}
          </button>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              toast.success(
                telefoneValido
                  ? `Encaminhando OS para o técnico ${dados.tecnicoNome} no WhatsApp...`
                  : 'Abrindo WhatsApp para escolher o técnico e encaminhar a OS...'
              );
            }}
            className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/30 transition-all cursor-pointer text-center"
          >
            <Send className="w-4 h-4" />
            Encaminhar p/ Técnico (WhatsApp)
          </a>
        </div>
      </div>
    </div>
  );
}
