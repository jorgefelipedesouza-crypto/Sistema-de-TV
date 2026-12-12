import React, { useState } from 'react';
import { X, Copy, Check, Wrench, Send, Tv, MapPin, Calendar, DollarSign, User } from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';

export interface DadosConfirmacaoInstalacao {
  taxaInstalacao: number;
  tecnicoNome: string;
}

export interface ClienteInstalacaoData {
  nome: string;
  documento?: string;
  tipoDocumento?: string;
  telefone?: string;
  endereco?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
  cep?: string;
  planoTV?: string;
  valorMensalidadePlano?: number;
  diaVencimento?: number;
  dataInstalacao?: string;
  observacoes?: string;
  numeroContrato?: string;
}

interface ModalConfirmarInstalacaoProps {
  isOpen: boolean;
  cliente: ClienteInstalacaoData;
  tecnicosSugeridos?: string[];
  onVoltar: () => void;
  onCancelar: () => void;
  onConfirmar: (dados: DadosConfirmacaoInstalacao) => void;
}

export default function ModalConfirmarInstalacao({
  isOpen,
  cliente,
  tecnicosSugeridos = [],
  onVoltar,
  onCancelar,
  onConfirmar,
}: ModalConfirmarInstalacaoProps) {
  const [taxaInstalacao, setTaxaInstalacao] = useState<number>(60);
  const [tecnicoNome, setTecnicoNome] = useState<string>('');
  const [copiado, setCopiado] = useState(false);

  useScrollLock(isOpen);

  if (!isOpen) return null;

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const formatDataBR = (dataStr?: string) => {
    if (!dataStr) return 'Hoje';
    if (dataStr.includes('-')) {
      const parts = dataStr.split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }
    return dataStr;
  };

  // Montagem do endereço legível
  const enderecoLinha1 = [
    cliente.logradouro || cliente.endereco || 'Endereço a confirmar',
    cliente.numero ? `Nº ${cliente.numero}` : 'S/N',
    cliente.complemento ? `(${cliente.complemento})` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const enderecoLinha2 = [
    cliente.bairro ? `Bairro: ${cliente.bairro}` : '',
    cliente.cidade ? `${cliente.cidade}${cliente.estado ? `/${cliente.estado}` : ''}` : '',
    cliente.cep ? `CEP: ${cliente.cep}` : '',
  ]
    .filter(Boolean)
    .join(' - ');

  const enderecoFormatado = `${enderecoLinha1}${enderecoLinha2 ? `\n📍 ${enderecoLinha2}` : ''}`;

  // Modelo de mensagem para o técnico
  const modeloTextoTecnico = `📡 *NOVA INSTALAÇÃO - TV TELECOM*

👤 *Assinante:* ${cliente.nome || 'Cliente'}
📱 *WhatsApp/Contato:* ${cliente.telefone || 'Não informado'}
📍 *Endereço:* ${enderecoLinha1}
${enderecoLinha2 ? `📍 *Bairro/Cidade:* ${enderecoLinha2}\n` : ''}
📺 *Plano:* ${cliente.planoTV || 'Plano de TV'} (1 Ponto)
💰 *Mensalidade:* ${formatBRL(cliente.valorMensalidadePlano || 0)} (Vencimento todo dia ${cliente.diaVencimento || 10})
💵 *Taxa a Cobrar no Ato:* ${formatBRL(taxaInstalacao)}

📅 *Data Agendada:* ${formatDataBR(cliente.dataInstalacao)}
👨‍🔧 *Técnico Responsável:* ${tecnicoNome.trim() || 'A definir'}
${cliente.observacoes ? `📝 *Observações:* ${cliente.observacoes}\n` : ''}`.trim();

  const handleCopiarModelo = () => {
    navigator.clipboard.writeText(modeloTextoTecnico);
    setCopiado(true);
    toast.success('Dados da instalação copiados para a área de transferência!', {
      description: 'Cole no WhatsApp do técnico responsável.',
    });
    setTimeout(() => setCopiado(false), 3000);
  };

  const handleAbrirWhatsApp = () => {
    const encoded = encodeURIComponent(modeloTextoTecnico);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  const handleConfirmar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tecnicoNome.trim()) {
      toast.error('Informe o nome do técnico responsável pela instalação.');
      return;
    }

    onConfirmar({
      taxaInstalacao,
      tecnicoNome: tecnicoNome.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg my-auto p-5 sm:p-6 shadow-2xl space-y-4 text-xs text-slate-700 max-h-[92vh] flex flex-col">
        {/* Header com X */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center">
              <Tv className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                Confirmar Instalação
              </h2>
              <p className="text-[11px] text-slate-500">
                Revise os dados da nova instalação para envio ao técnico
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onVoltar}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Conteúdo rolável */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-3.5 pr-1">
          {/* Card: Taxa de Instalação a cobrar no ato */}
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-2xs">
            <div>
              <span className="text-xs font-bold text-emerald-950 block">
                A cobrar no ato da instalação
              </span>
              <span className="text-[11px] text-emerald-700">
                Taxa de ativação / instalação do ponto
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-emerald-800">R$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={taxaInstalacao}
                onChange={(e) => setTaxaInstalacao(parseFloat(e.target.value) || 0)}
                className="w-24 bg-white border border-emerald-300 rounded-lg px-2.5 py-1 text-sm font-bold text-emerald-950 text-right focus:outline-none focus:ring-1 focus:ring-emerald-500 shadow-2xs font-mono"
              />
            </div>
          </div>

          {/* Card: Dados Resumidos da Instalação */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
            <h3 className="font-bold text-slate-900 text-xs flex items-center gap-1.5 text-blue-900">
              <User className="w-3.5 h-3.5 text-blue-600" />
              Dados do Assinante & Local
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold uppercase">Assinante</span>
                <span className="font-bold text-slate-800">{cliente.nome || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold uppercase">Telefone / WhatsApp</span>
                <span className="font-semibold text-slate-800 font-mono">{cliente.telefone || '—'}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-400 block text-[10px] font-semibold uppercase">Endereço de Instalação</span>
                <span className="font-semibold text-slate-800">{enderecoLinha1}</span>
                {enderecoLinha2 && <span className="text-slate-500 block text-[10px]">{enderecoLinha2}</span>}
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold uppercase">Plano Contratado</span>
                <span className="font-bold text-blue-900">{cliente.planoTV || '—'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold uppercase">Mensalidade</span>
                <span className="font-bold text-slate-800 font-mono">
                  {formatBRL(cliente.valorMensalidadePlano || 0)}
                  <span className="text-slate-500 font-normal text-[10px] ml-1">
                    (Venc. dia {cliente.diaVencimento || 10})
                  </span>
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px] font-semibold uppercase">Data Agendada</span>
                <span className="font-semibold text-slate-800 font-mono">{formatDataBR(cliente.dataInstalacao)}</span>
              </div>
              {cliente.observacoes && (
                <div className="sm:col-span-2">
                  <span className="text-slate-400 block text-[10px] font-semibold uppercase">Observações</span>
                  <span className="text-slate-700 italic">{cliente.observacoes}</span>
                </div>
              )}
            </div>
          </div>

          {/* Modelo Formatado para Enviar ao Técnico */}
          <div className="bg-[#eff6ff] border border-[#bfdbfe] rounded-xl p-3.5 space-y-2.5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-blue-950 flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-blue-600" />
                Modelo para Enviar ao Técnico
              </span>
              <button
                type="button"
                onClick={handleCopiarModelo}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-2xs cursor-pointer ${
                  copiado
                    ? 'bg-emerald-600 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                {copiado ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar Dados
                  </>
                )}
              </button>
            </div>

            {/* Caixa de Texto do Modelo (Monospace / WhatsApp Style) */}
            <pre className="w-full bg-white/90 border border-blue-200 rounded-lg p-3 text-[11px] font-mono text-slate-800 whitespace-pre-wrap leading-relaxed select-all">
              {modeloTextoTecnico}
            </pre>

            <p className="text-[10px] text-blue-800 leading-tight">
              💡 Clique em <strong>Copiar Dados</strong> para enviar todas as informações completas da instalação diretamente no WhatsApp do instalador.
            </p>
          </div>

          {/* Campo Técnico Responsável */}
          <form id="form-confirmar-instalacao" onSubmit={handleConfirmar} className="space-y-4 pt-1">
            <div>
              <label className="block text-slate-900 font-bold mb-1.5 text-xs">
                Técnico responsável pela instalação *
              </label>
              <input
                type="text"
                required
                autoFocus
                list="tecnicos-instaladores-list"
                value={tecnicoNome}
                onChange={(e) => setTecnicoNome(e.target.value)}
                placeholder="Digite ou selecione o técnico"
                className="w-full bg-white border border-slate-300 rounded-lg px-3.5 py-2.5 text-slate-900 font-semibold placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-xs shadow-2xs"
              />
              {tecnicosSugeridos.length > 0 && (
                <datalist id="tecnicos-instaladores-list">
                  {tecnicosSugeridos.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              )}
            </div>
          </form>
        </div>

        {/* Botões do Rodapé */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 shrink-0">
          <button
            type="button"
            onClick={onVoltar}
            className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors shadow-2xs cursor-pointer"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={onCancelar}
            className="px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors shadow-2xs cursor-pointer"
          >
            Cancelar pedido
          </button>
          <button
            type="submit"
            form="form-confirmar-instalacao"
            className="px-5 py-2 rounded-lg bg-[#0B132B] hover:bg-slate-900 text-white font-bold text-xs shadow-2xs transition-all cursor-pointer"
          >
            Confirmar instalação
          </button>
        </div>
      </div>
    </div>
  );
}
