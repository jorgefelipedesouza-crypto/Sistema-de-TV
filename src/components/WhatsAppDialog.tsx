import React, { useState, useEffect, useRef } from 'react';
import {
  MessageCircle,
  X,
  Copy,
  Send,
  Check,
  Bell,
  FileText,
  Receipt,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Settings,
  RotateCcw,
  Save,
  HelpCircle,
  Phone,
} from 'lucide-react';
import { Cliente, Mensalidade } from '@/types';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';
import { useData } from '@/context/DataContext';

export interface WhatsAppTemplateItem {
  id: string;
  nome: string;
  descricao: string;
  texto: string;
}

export const TEMPLATES_PADRAO_WHATSAPP: Record<string, WhatsAppTemplateItem> = {
  cobranca: {
    id: 'cobranca',
    nome: 'Cobrança',
    descricao: 'Aviso de mensalidade aberta com dados para pagamento',
    texto: `Olá *{nome}*! 👋\n\nSua mensalidade de TV (Contrato: *{contrato}*) no valor de *{valor}* referente a *{referencia}* tem vencimento em *{vencimento}*.\n\nCaso já tenha efetuado o pagamento, por favor desconsidere este aviso. Agradecemos a parceria!`,
  },
  lembrete: {
    id: 'lembrete',
    nome: 'Lembrete Venc.',
    descricao: 'Lembrete amigável antes ou no dia do vencimento',
    texto: `🔔 *LEMBRETE DE VENCIMENTO*\n\nPrezado(a) *{nome}* (Contrato: *{contrato}*),\nLembramos que sua mensalidade de TV no valor de *{valor}* vence em *{vencimento}*.\n\nAgradecemos pela sua pontualidade!`,
  },
  confirmacao: {
    id: 'confirmacao',
    nome: 'Confirmado',
    descricao: 'Confirmação e agradecimento pelo pagamento recebido',
    texto: `✅ *PAGAMENTO CONFIRMADO*\n\nOlá *{nome}*! Confirmamos o recebimento da sua mensalidade no valor de *{valor}* referente ao contrato *{contrato}* ({referencia}).\n\nSua assinatura está em dia. Agradecemos pela preferência! ✨`,
  },
  segunda_via: {
    id: 'segunda_via',
    nome: 'Segunda Via',
    descricao: 'Segunda via da fatura solicitada pelo cliente',
    texto: `📄 *SEGUNDA VIA DE FATURA*\n\nOlá *{nome}* (Contrato: *{contrato}*),\nSegue a 2ª via da sua fatura de TV (Ref: {referencia}) no valor de *{valor}* com vencimento em *{vencimento}*.\n\nQualquer dúvida, estamos à disposição!`,
  },
  aviso_corte: {
    id: 'aviso_corte',
    nome: 'Aviso de Corte',
    descricao: 'Aviso de pendência para evitar suspensão do sinal de TV',
    texto: `⚠️ *AVISO IMPORTANTE - SINAL DE TV*\n\nPrezado(a) *{nome}* (Contrato: *{contrato}*),\nConstatamos pendência financeira na sua mensalidade de TV no valor de *{valor}* (Vencimento: *{vencimento}*).\n\nPara evitar a interrupção do sinal de TV, por favor regularize o pagamento ou entre em contato com nosso atendimento.`,
  },
  reativacao: {
    id: 'reativacao',
    nome: 'Reativação',
    descricao: 'Aviso de sinal liberado e restabelecido',
    texto: `🎉 *SINAL DE TV LIBERADO*\n\nOlá *{nome}*! O sinal de TV do seu contrato *{contrato}* foi reativado com sucesso.\n\nDesejamos uma ótima programação! Qualquer dúvida estamos à disposição.`,
  },
};

const STORAGE_KEY_TEMPLATES = 'gestao_tv_whatsapp_templates_v2';

interface WhatsAppDialogProps {
  cliente: Cliente;
  mensalidade?: Mensalidade;
  isOpen: boolean;
  onClose: () => void;
}

export default function WhatsAppDialog({
  cliente,
  mensalidade,
  isOpen,
  onClose,
}: WhatsAppDialogProps) {
  const { registrarAuditoria } = useData();

  // Modelos salvos pelo usuário (ou padrões)
  const [modelosSalvos, setModelosSalvos] = useState<Record<string, WhatsAppTemplateItem>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TEMPLATES);
      if (saved) {
        return { ...TEMPLATES_PADRAO_WHATSAPP, ...JSON.parse(saved) };
      }
    } catch {
      // fallback
    }
    return TEMPLATES_PADRAO_WHATSAPP;
  });

  const [tipoModelo, setTipoModelo] = useState<string>('cobranca');
  const [mensagem, setMensagem] = useState('');
  const [telefoneDestino, setTelefoneDestino] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [modoEdicaoModelos, setModoEdicaoModelos] = useState(false);

  useScrollLock(isOpen);
  const [modeloSelecionadoParaEditar, setModeloSelecionadoParaEditar] = useState<string>('cobranca');
  const [textoModeloEmEdicao, setTextoModeloEmEdicao] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const formatDataBR = (dataStr?: string) => {
    if (!dataStr) return 'a vencer';
    if (dataStr.includes('-')) {
      const parts = dataStr.split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dataStr;
  };

  const valorFatura = mensalidade ? mensalidade.valorFinal : cliente.valorMensalidadePlano;
  const vencimentoFatura = mensalidade ? mensalidade.vencimento : 'a vencer';
  const referenciaFatura = mensalidade ? mensalidade.referencia : 'mensalidade atual';

  // Preenche as tags dinâmicas no texto do modelo
  const aplicarTagsNoTexto = (templateStr: string) => {
    return templateStr
      .replace(/{nome}/g, cliente.nome || 'Cliente')
      .replace(/{contrato}/g, cliente.numeroContrato || '')
      .replace(/{valor}/g, formatBRL(valorFatura))
      .replace(/{vencimento}/g, formatDataBR(vencimentoFatura))
      .replace(/{referencia}/g, referenciaFatura)
      .replace(/{telefone}/g, cliente.telefone || '')
      .replace(/{plano}/g, cliente.planoTV || 'Plano de TV')
      .replace(/{pontos}/g, String(cliente.pontosTV || 1))
      .replace(/{endereco}/g, `${cliente.endereco || ''}${cliente.bloco ? ` - Bloco ${cliente.bloco}` : ''}`);
  };

  // Inicializa a mensagem sempre que o modal abre ou troca de modelo / cliente / mensalidade
  useEffect(() => {
    if (isOpen) {
      setTelefoneDestino(cliente.telefone || '');
      const tpl = modelosSalvos[tipoModelo] || TEMPLATES_PADRAO_WHATSAPP[tipoModelo] || TEMPLATES_PADRAO_WHATSAPP.cobranca;
      setMensagem(aplicarTagsNoTexto(tpl.texto));
    }
  }, [isOpen, tipoModelo, cliente.id, cliente.nome, mensalidade?.id, modelosSalvos]);

  // Atualiza o texto do modelo em edição quando seleciona outro modelo para gerenciar
  useEffect(() => {
    if (modoEdicaoModelos) {
      const item = modelosSalvos[modeloSelecionadoParaEditar] || TEMPLATES_PADRAO_WHATSAPP[modeloSelecionadoParaEditar];
      setTextoModeloEmEdicao(item?.texto || '');
    }
  }, [modoEdicaoModelos, modeloSelecionadoParaEditar, modelosSalvos]);

  if (!isOpen) return null;

  const phoneDigits = telefoneDestino.replace(/\D/g, '');

  const handleTrocarModelo = (idModelo: string) => {
    setTipoModelo(idModelo);
    const tpl = modelosSalvos[idModelo] || TEMPLATES_PADRAO_WHATSAPP[idModelo];
    if (tpl) {
      setMensagem(aplicarTagsNoTexto(tpl.texto));
    }
  };

  const handleInserirTagNoCursor = (tag: string) => {
    if (!textareaRef.current) {
      setMensagem((prev) => prev + tag);
      return;
    }
    const start = textareaRef.current.selectionStart || 0;
    const end = textareaRef.current.selectionEnd || 0;
    const novoTexto = mensagem.substring(0, start) + tag + mensagem.substring(end);
    setMensagem(novoTexto);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.selectionStart = start + tag.length;
        textareaRef.current.selectionEnd = start + tag.length;
        textareaRef.current.focus();
      }
    }, 50);
  };

  // Salva o texto digitado atualmente como novo padrão deste modelo
  const handleSalvarComoModeloPadrao = () => {
    if (!mensagem.trim()) {
      toast.error('A mensagem não pode estar vazia para ser salva como modelo.');
      return;
    }

    const novosModelos = {
      ...modelosSalvos,
      [tipoModelo]: {
        ...(modelosSalvos[tipoModelo] || TEMPLATES_PADRAO_WHATSAPP[tipoModelo]),
        texto: mensagem,
      },
    };

    setModelosSalvos(novosModelos);
    localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(novosModelos));
    toast.success(`Mensagem salva como modelo padrão de "${modelosSalvos[tipoModelo]?.nome || tipoModelo}"!`);
  };

  // Recarrega o modelo salvo original
  const handleRecarregarModelo = () => {
    const tpl = modelosSalvos[tipoModelo] || TEMPLATES_PADRAO_WHATSAPP[tipoModelo];
    if (tpl) {
      setMensagem(aplicarTagsNoTexto(tpl.texto));
      toast.info('Texto do modelo recarregado.');
    }
  };

  // Salva alterações na tela de Gerenciador de Modelos
  const handleSalvarModeloEmEdicao = () => {
    if (!textoModeloEmEdicao.trim()) {
      toast.error('O texto do modelo não pode estar vazio.');
      return;
    }

    const novosModelos = {
      ...modelosSalvos,
      [modeloSelecionadoParaEditar]: {
        ...(modelosSalvos[modeloSelecionadoParaEditar] || TEMPLATES_PADRAO_WHATSAPP[modeloSelecionadoParaEditar]),
        texto: textoModeloEmEdicao,
      },
    };

    setModelosSalvos(novosModelos);
    localStorage.setItem(STORAGE_KEY_TEMPLATES, JSON.stringify(novosModelos));
    toast.success(`Modelo "${modelosSalvos[modeloSelecionadoParaEditar]?.nome}" atualizado com sucesso!`);
  };

  // Restaura todos os modelos originais
  const handleRestaurarPadroesDeFabrica = () => {
    if (window.confirm('Deseja realmente restaurar todos os modelos de WhatsApp para o padrão original do sistema?')) {
      setModelosSalvos(TEMPLATES_PADRAO_WHATSAPP);
      localStorage.removeItem(STORAGE_KEY_TEMPLATES);
      const tpl = TEMPLATES_PADRAO_WHATSAPP[tipoModelo] || TEMPLATES_PADRAO_WHATSAPP.cobranca;
      setMensagem(aplicarTagsNoTexto(tpl.texto));
      setTextoModeloEmEdicao(TEMPLATES_PADRAO_WHATSAPP[modeloSelecionadoParaEditar]?.texto || '');
      toast.success('Modelos restaurados para o padrão original!');
    }
  };

  const handleCopiar = () => {
    navigator.clipboard.writeText(mensagem);
    setCopiado(true);
    toast.success('Mensagem copiada para a área de transferência!');
    setTimeout(() => setCopiado(false), 2000);
  };

  const handleEnviarWhatsApp = () => {
    if (!phoneDigits) {
      toast.error('Informe um número de telefone com DDD válido para envio.');
      return;
    }

    if (!mensagem.trim()) {
      toast.error('A mensagem não pode estar vazia.');
      return;
    }

    registrarAuditoria(
      'Notificação WhatsApp Enviada',
      'Clientes',
      `Mensagem (${tipoModelo}) enviada via WhatsApp para ${cliente.nome} (${telefoneDestino}).`
    );

    const url = `https://wa.me/55${phoneDigits}?text=${encodeURIComponent(mensagem)}`;
    window.open(url, '_blank');
    onClose();
  };

  const modelosArray = [
    { id: 'cobranca', icon: Receipt, cor: 'text-blue-600', bg: 'bg-blue-50' },
    { id: 'lembrete', icon: Bell, cor: 'text-amber-600', bg: 'bg-amber-50' },
    { id: 'confirmacao', icon: CheckCircle, cor: 'text-emerald-600', bg: 'bg-emerald-50' },
    { id: 'segunda_via', icon: FileText, cor: 'text-indigo-600', bg: 'bg-indigo-50' },
    { id: 'aviso_corte', icon: AlertTriangle, cor: 'text-rose-600', bg: 'bg-rose-50' },
    { id: 'reativacao', icon: Sparkles, cor: 'text-purple-600', bg: 'bg-purple-50' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl my-auto p-5 sm:p-6 shadow-2xl space-y-4 text-xs max-h-[92vh] flex flex-col">
        {/* Header com alternância entre Envio e Gerenciador de Modelos */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                {modoEdicaoModelos ? 'Gerenciador de Modelos de Mensagens' : 'Mensagem de WhatsApp'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {cliente.nome} &bull; Contrato:{' '}
                <span className="font-mono font-bold text-slate-700">{cliente.numeroContrato}</span>
                {mensalidade && (
                  <>
                    {' '}&bull; Fatura:{' '}
                    <span className="font-mono font-bold text-slate-700">{mensalidade.referencia}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setModoEdicaoModelos(!modoEdicaoModelos)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                modoEdicaoModelos
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
              }`}
              title="Gerenciar e personalizar os modelos de mensagens padrão"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{modoEdicaoModelos ? 'Voltar ao Envio' : 'Editar Modelos'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* MODO 1: TELA DE ENVIO E EDIÇÃO DA MENSAGEM               */}
        {/* ========================================================= */}
        {!modoEdicaoModelos && (
          <div className="space-y-4 overflow-y-auto flex-1 pr-1">
            {/* Seletor de Modelos de Mensagem */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-slate-800 font-bold text-xs">
                  Selecione o Modelo de Mensagem:
                </label>
                <span className="text-[10px] text-slate-400">
                  Clique para carregar o modelo pré-formatado
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {modelosArray.map((m) => {
                  const Icon = m.icon;
                  const item = modelosSalvos[m.id] || TEMPLATES_PADRAO_WHATSAPP[m.id];
                  const isSelected = tipoModelo === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleTrocarModelo(m.id)}
                      className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-extrabold ring-2 ring-emerald-500/20 shadow-2xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-emerald-700' : m.cor}`} />
                      <span className="text-[11px] text-center leading-tight truncate w-full">
                        {item?.nome || m.id}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Número do Destinatário */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-600 font-bold text-xs">Telefone / WhatsApp:</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-mono text-xs">+55</span>
                <input
                  type="text"
                  value={telefoneDestino}
                  onChange={(e) => setTelefoneDestino(e.target.value)}
                  placeholder="(00) 00000-0000"
                  className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-mono font-bold text-slate-900 w-36 focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Caixa de Edição da Mensagem */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5">
                  <label className="text-slate-800 font-bold text-xs">
                    Editar Texto da Mensagem:
                  </label>
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded-md font-bold">
                    Editável
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRecarregarModelo}
                    className="text-[11px] text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors cursor-pointer"
                    title="Recarregar o texto original deste modelo"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Recarregar Modelo
                  </button>
                  <button
                    type="button"
                    onClick={handleSalvarComoModeloPadrao}
                    className="text-[11px] text-blue-700 hover:text-blue-900 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                    title="Salvar o texto atual como o novo modelo padrão para esta categoria"
                  >
                    <Save className="w-3 h-3" />
                    Salvar como Padrão
                  </button>
                </div>
              </div>

              {/* Inserção Rápida de Tags */}
              <div className="flex items-center gap-1.5 flex-wrap mb-2">
                <span className="text-[10px] text-slate-400 font-medium">Inserir dado:</span>
                {[
                  { tag: `{nome}`, label: '+ Nome' },
                  { tag: `{valor}`, label: '+ Valor' },
                  { tag: `{vencimento}`, label: '+ Vencimento' },
                  { tag: `{referencia}`, label: '+ Referência' },
                  { tag: `{contrato}`, label: '+ Contrato' },
                  { tag: `{plano}`, label: '+ Plano' },
                ].map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => handleInserirTagNoCursor(aplicarTagsNoTexto(item.tag))}
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-mono font-semibold transition-colors cursor-pointer border border-slate-200/80"
                    title={`Inserir ${item.tag}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <textarea
                ref={textareaRef}
                rows={6}
                value={mensagem}
                onChange={(e) => setMensagem(e.target.value)}
                placeholder="Digite ou edite a mensagem que será enviada pelo WhatsApp..."
                className="w-full bg-slate-50/60 border border-slate-300 rounded-xl p-3 text-xs text-slate-900 font-sans leading-relaxed focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 shadow-2xs"
              />

              <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400">
                <span>Dica: Use *texto* para <strong>negrito</strong> no WhatsApp.</span>
                <span className="font-mono">{mensagem.length} caracteres</span>
              </div>
            </div>

            {/* Pré-visualização com estilo WhatsApp */}
            <div className="bg-[#EFEAE2] rounded-2xl p-3.5 border border-slate-200 shadow-inner">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Como o assinante visualizará no WhatsApp:
                </span>
                <button
                  type="button"
                  onClick={handleCopiar}
                  className="flex items-center gap-1 text-[10px] font-bold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 px-2 py-0.5 rounded-md shadow-2xs transition-colors cursor-pointer"
                >
                  {copiado ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copiado ? 'Copiado!' : 'Copiar Texto'}
                </button>
              </div>

              <div className="bg-white rounded-xl rounded-tr-xs p-3 shadow-sm border border-slate-200/80 max-w-md ml-auto text-xs text-slate-900 whitespace-pre-wrap leading-relaxed font-sans relative">
                {mensagem || <span className="text-slate-400 italic">Mensagem em branco...</span>}
                <div className="text-[9px] text-slate-400 text-right mt-1.5 font-mono">
                  {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} ✓✓
                </div>
              </div>
            </div>

            {/* Rodapé e Ações de Envio */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 font-bold hover:bg-slate-200 transition-colors text-center cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleEnviarWhatsApp}
                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 active:scale-98 transition-all cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Abrir e Enviar no WhatsApp
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODO 2: GERENCIADOR E CONFIGURAÇÃO DE MODELOS PADRÃO     */}
        {/* ========================================================= */}
        {modoEdicaoModelos && (
          <div className="space-y-4 overflow-y-auto flex-1 pr-1">
            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-blue-900 text-xs">
                <HelpCircle className="w-4 h-4 text-blue-600" />
                <span>Personalize os Modelos Permanentes da Sua Empresa</span>
              </div>
              <p className="text-[11px] text-blue-800 leading-relaxed">
                Aqui você pode editar os textos padrão de cada categoria. Você pode incluir tags automáticas que serão substituídas pelos dados reais do cliente no momento do envio:
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  { tag: '{nome}', desc: 'Nome do Assinante' },
                  { tag: '{contrato}', desc: 'Número do Contrato' },
                  { tag: '{valor}', desc: 'Valor da Fatura/Plano' },
                  { tag: '{vencimento}', desc: 'Data de Vencimento' },
                  { tag: '{referencia}', desc: 'Mês de Referência' },
                  { tag: '{plano}', desc: 'Plano de TV' },
                  { tag: '{telefone}', desc: 'Telefone' },
                ].map((item) => (
                  <span
                    key={item.tag}
                    className="inline-flex items-center gap-1 bg-white border border-blue-200 px-2 py-0.5 rounded-md text-[10px] text-blue-950 font-mono shadow-2xs"
                  >
                    <strong>{item.tag}</strong>
                    <span className="text-slate-500 font-sans">({item.desc})</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Abas para escolher qual modelo editar */}
            <div>
              <label className="block text-slate-800 font-bold mb-1.5 text-xs">
                Selecione o Modelo para Editar:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                {modelosArray.map((m) => {
                  const Icon = m.icon;
                  const item = modelosSalvos[m.id] || TEMPLATES_PADRAO_WHATSAPP[m.id];
                  const isSelected = modeloSelecionadoParaEditar === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setModeloSelecionadoParaEditar(m.id)}
                      className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : m.cor}`} />
                      <span className="text-[11px] leading-tight truncate w-full text-center">
                        {item?.nome || m.id}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editor do Modelo Selecionado */}
            <div className="space-y-2 bg-slate-50 border border-slate-200 rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-slate-900 text-xs">
                    {modelosSalvos[modeloSelecionadoParaEditar]?.nome}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    {modelosSalvos[modeloSelecionadoParaEditar]?.descricao}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const padrao = TEMPLATES_PADRAO_WHATSAPP[modeloSelecionadoParaEditar]?.texto || '';
                      setTextoModeloEmEdicao(padrao);
                      toast.info('Texto padrão de fábrica carregado no editor.');
                    }}
                    className="text-[10px] text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Padrão Original
                  </button>
                </div>
              </div>

              <textarea
                rows={7}
                value={textoModeloEmEdicao}
                onChange={(e) => setTextoModeloEmEdicao(e.target.value)}
                placeholder="Insira o texto do modelo utilizando as tags {nome}, {valor}, {vencimento}, {contrato}, etc..."
                className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs text-slate-900 font-sans leading-relaxed focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 shadow-2xs"
              />

              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-slate-400">
                  Alterações serão salvas para todas as mensagens deste modelo.
                </span>
                <button
                  type="button"
                  onClick={handleSalvarModeloEmEdicao}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs transition-all cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Salvar este Modelo
                </button>
              </div>
            </div>

            {/* Rodapé do Modo Gerenciador */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleRestaurarPadroesDeFabrica}
                className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar Todos os Modelos de Fábrica
              </button>

              <button
                type="button"
                onClick={() => setModoEdicaoModelos(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold transition-colors cursor-pointer text-xs"
              >
                Concluir e Voltar ao Envio
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
