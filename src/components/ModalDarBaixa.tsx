import React, { useState } from 'react';
import { Mensalidade, Cliente } from '@/types';
import { useData, OpcoesBaixaMensalidade } from '@/context/DataContext';
import {
  X,
  Check,
  AlertCircle,
  ClipboardPaste,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';
import ModalReciboPagamento from '@/components/ModalReciboPagamento';
import { ReciboPagamentoDados, criarReciboDeMensalidade } from '@/utils/reciboUtils';

interface ModalDarBaixaProps {
  mensalidade: Mensalidade | null;
  cliente?: Cliente;
  onClose: () => void;
  onAbrirHistorico?: () => void;
}

export default function ModalDarBaixa({
  mensalidade,
  cliente,
  onClose,
  onAbrirHistorico,
}: ModalDarBaixaProps) {
  const [reciboGerado, setReciboGerado] = useState<ReciboPagamentoDados | null>(null);

  useScrollLock(Boolean(mensalidade) || Boolean(reciboGerado));

  if (reciboGerado) {
    return (
      <ModalReciboPagamento
        isOpen={true}
        dados={reciboGerado}
        onClose={() => {
          setReciboGerado(null);
          onClose();
        }}
      />
    );
  }

  if (!mensalidade) return null;

  return (
    <ModalDarBaixaForm
      key={mensalidade.id}
      mensalidade={mensalidade}
      cliente={cliente}
      onClose={onClose}
      onAbrirHistorico={onAbrirHistorico}
      onPagamentoConcluido={(dadosRecibo) => setReciboGerado(dadosRecibo)}
    />
  );
}

interface ModalDarBaixaFormProps {
  mensalidade: Mensalidade;
  cliente?: Cliente;
  onClose: () => void;
  onAbrirHistorico?: () => void;
  onPagamentoConcluido: (dadosRecibo: ReciboPagamentoDados) => void;
}

function ModalDarBaixaForm({
  mensalidade,
  cliente,
  onClose,
  onAbrirHistorico,
  onPagamentoConcluido,
}: ModalDarBaixaFormProps) {
  const {
    baixarMensalidade,
    addServicoComissao,
    servicosComissao,
    usuarios,
    addHistoricoCliente,
    verificarPixDuplicado,
  } = useData();

  const isCortado = cliente?.statusSinal === 'bloqueado';
  const [cobrarTaxaReligacao, setCobrarTaxaReligacao] = useState(isCortado);
  const [tecnicoReligacao, setTecnicoReligacao] = useState('');
  const [justificativaIsencaoTaxa, setJustificativaIsencaoTaxa] = useState('');

  const listaTecnicos = React.useMemo(() => {
    const doServico = servicosComissao.map((s) => s.tecnicoNome).filter(Boolean);
    const dosUsuarios = usuarios
      .filter(
        (u) =>
          u.role === 'operador' ||
          (u.cargo && (u.cargo.toLowerCase().includes('técnico') || u.cargo.toLowerCase().includes('tecnico')))
      )
      .map((u) => u.name);
    const combinados = Array.from(new Set([...doServico, ...dosUsuarios]));
    return combinados.length > 0
      ? combinados
      : ['Carlos Silva (Técnico)', 'Roberto Santos (Técnico)', 'Marcos Oliveira (Técnico)'];
  }, [servicosComissao, usuarios]);

  React.useEffect(() => {
    if (!tecnicoReligacao && listaTecnicos.length > 0) {
      setTecnicoReligacao(listaTecnicos[0]);
    }
  }, [listaTecnicos, tecnicoReligacao]);

  // Estados do Formulário de Baixa
  const [tipoOperacao, setTipoOperacao] = useState<'normal' | 'desconto' | 'isencao'>('normal');
  const [formaPagamento, setFormaPagamento] = useState<Mensalidade['formaPagamento']>(
    mensalidade.formaPagamento || 'PIX'
  );
  const [endToEndId, setEndToEndId] = useState<string>('');
  const [valorPago, setValorPago] = useState<string>(
    (mensalidade.valorFinal + (isCortado ? 30 : 0)).toFixed(2)
  );
  const [valorDesconto, setValorDesconto] = useState<string>('0');
  const [justificativa, setJustificativa] = useState<string>('');
  const [dataPagamento, setDataPagamento] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const handleToggleTaxa = (cobrar: boolean) => {
    setCobrarTaxaReligacao(cobrar);
    const atual = parseFloat(valorPago) || 0;
    if (cobrar) {
      setValorPago((atual + 30).toFixed(2));
    } else {
      setValorPago(Math.max(0, atual - 30).toFixed(2));
    }
  };

  // Calcula próxima competência (mês seguinte)
  const calcularProximaRef = (ref: string) => {
    if (!ref || !ref.includes('/')) return 'próximo mês';
    const [m, a] = ref.split('/').map(Number);
    let proxM = m + 1;
    let proxA = a;
    if (proxM > 12) {
      proxM = 1;
      proxA += 1;
    }
    return `${String(proxM).padStart(2, '0')}/${proxA}`;
  };

  const proximaRef = calcularProximaRef(mensalidade.referencia);

  // Cálculo dinâmico do valor efetivo a pagar
  const valorOriginal = mensalidade.valorFinal;
  const numValorPago = parseFloat(valorPago) || 0;
  const numDesconto = parseFloat(valorDesconto) || 0;
  const taxaAdicional = isCortado && cobrarTaxaReligacao ? 30.0 : 0.0;

  let valorEfetivoPagar = numValorPago;
  if (tipoOperacao === 'isencao') {
    valorEfetivoPagar = taxaAdicional;
  } else if (tipoOperacao === 'desconto') {
    valorEfetivoPagar = Math.max(0, valorOriginal - numDesconto) + taxaAdicional;
  }

  // Diferença quando não for aplicado desconto nem isenção
  const baseComparacao = valorOriginal + taxaAdicional;
  const diferenca =
    tipoOperacao === 'normal'
      ? Number((baseComparacao - numValorPago).toFixed(2))
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (isCortado) {
      if (cobrarTaxaReligacao) {
        if (!tecnicoReligacao?.trim()) {
          toast.error('Selecione o técnico responsável pela religação.');
          return;
        }
      } else {
        if (!justificativaIsencaoTaxa?.trim()) {
          toast.error('A taxa de religação foi desmarcada para um cliente cortado. É obrigatório registrar a justificativa da isenção.');
          return;
        }
      }
    }

    // Validações de Justificativa para Desconto e Isenção
    if (tipoOperacao === 'desconto') {
      if (numDesconto <= 0) {
        toast.error('Informe um valor de desconto válido maior que zero.');
        return;
      }
      if (numDesconto > valorOriginal * 0.5) {
        toast.error(`O desconto máximo permitido é de até 50% da mensalidade (R$ ${(valorOriginal * 0.5).toFixed(2)}). A taxa de religação não recebe desconto.`);
        return;
      }
      if (!justificativa.trim()) {
        toast.error('A justificativa do desconto é obrigatória.');
        return;
      }
    }

    if (tipoOperacao === 'isencao') {
      if (!justificativa.trim()) {
        toast.error('A justificativa da isenção é obrigatória.');
        return;
      }
    }

    if (tipoOperacao === 'normal' && (isNaN(numValorPago) || numValorPago < 0)) {
      toast.error('Informe um valor de pagamento válido.');
      return;
    }

    if (tipoOperacao !== 'isencao' && formaPagamento === 'PIX') {
      if (!endToEndId.trim()) {
        toast.error('Informe o código EndToEndId do comprovante Pix para registrar a baixa.');
        return;
      }
      const validacaoPix = verificarPixDuplicado(endToEndId.trim(), mensalidade.id);
      if (!validacaoPix.valido) {
        toast.error(validacaoPix.mensagemErro || 'Este Pix já foi registrado no sistema.');
        return;
      }
    }

    // Executa baixa
    const payload: OpcoesBaixaMensalidade = {
      formaPagamento: tipoOperacao === 'isencao' ? 'Isento' : formaPagamento,
      valorPago: valorEfetivoPagar,
      dataPagamento,
      tipoAjuste: tipoOperacao,
      valorDesconto: tipoOperacao === 'desconto' ? numDesconto : undefined,
      endToEndId: tipoOperacao !== 'isencao' && formaPagamento === 'PIX' ? endToEndId.trim() : undefined,
      justificativa:
        tipoOperacao !== 'normal'
          ? justificativa.trim()
          : isCortado && !cobrarTaxaReligacao
          ? `Taxa religação isenta: ${justificativaIsencaoTaxa}`
          : undefined,
    };

    const res = baixarMensalidade(mensalidade.id, payload);
    if (res.sucesso) {
      if (isCortado) {
        if (cobrarTaxaReligacao) {
          addServicoComissao({
            clienteId: cliente?.id,
            clienteNome: cliente?.nome || mensalidade.clienteNome,
            numeroContrato: cliente?.numeroContrato || mensalidade.numeroContrato,
            tipoServico: 'reativacao',
            tipoServicoDescricao: 'Serviço de Religação de Sinal (Cliente Cortado)',
            valorComissao: 0,
            tecnicoNome: tecnicoReligacao.trim(),
            dataServico: dataPagamento,
            status: 'pago',
            observacoes: `Religação realizada pelo técnico ${tecnicoReligacao.trim()} na liquidação da mensalidade Ref ${mensalidade.referencia}.`,
          });
        } else if (cliente?.id && justificativaIsencaoTaxa.trim()) {
          addHistoricoCliente(cliente.id, {
            tipo: 'observacao',
            titulo: 'Isenção da Taxa de Religação Registrada',
            descricao: `Taxa de religação de R$ 30,00 isenta na liquidação da mensalidade ${mensalidade.referencia}. Motivo: ${justificativaIsencaoTaxa.trim()}`,
            usuarioNome: 'Atendente',
          });
        }
      }
      const dadosRecibo = criarReciboDeMensalidade(mensalidade, cliente, {
        dataPagamento,
        valorPago: valorEfetivoPagar,
        formaPagamento: payload.formaPagamento,
        endToEndId: payload.endToEndId,
        observacao: payload.justificativa,
      });
      onPagamentoConcluido(dadosRecibo);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl my-auto shadow-2xl text-xs text-slate-700 max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header do Modal */}
        <div className="flex items-start justify-between border-b border-slate-100 p-5 pb-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h3 className="font-extrabold text-slate-900 text-base tracking-tight">
                Dar Baixa na Mensalidade
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              <strong className="text-slate-800">{mensalidade.clienteNome}</strong> &bull; Contrato:{' '}
              <span className="font-mono font-bold text-slate-700">{mensalidade.numeroContrato}</span> &bull; Ref:{' '}
              <span className="font-mono font-bold text-slate-700">{mensalidade.referencia}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4">
          {/* Valor Definido pelo Sistema */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Valor Definido pelo Sistema
              </span>
              <span className="text-lg font-black text-slate-900">
                {formatBRL(mensalidade.valorFinal)}
              </span>
            </div>
            <div className="text-right text-[11px] text-slate-500 font-mono">
              Vencimento: <strong className="text-slate-800">{mensalidade.vencimento}</strong>
            </div>
          </div>

          {/* Seção Taxa de Religação (Obrigatória se cliente estiver com sinal cortado) */}
          {isCortado && (
            <div className="p-3.5 bg-amber-50/90 border border-amber-300 rounded-2xl space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  <span className="font-extrabold text-amber-950 text-xs">
                    Assinante com Sinal Cortado — Taxa de Religação
                  </span>
                </div>
                <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-full bg-amber-200/90 text-amber-950 border border-amber-300">
                  + R$ 30,00
                </span>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer bg-white/90 p-2.5 rounded-xl border border-amber-200 shadow-2xs">
                <input
                  type="checkbox"
                  checked={cobrarTaxaReligacao}
                  onChange={(e) => handleToggleTaxa(e.target.checked)}
                  className="mt-0.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                />
                <div className="text-[11px] leading-tight">
                  <strong className="text-slate-900 block font-bold">
                    Cobrar Taxa de Religação de R$ 30,00 (Padrão)
                  </strong>
                  <span className="text-slate-600">
                    O valor de R$ 30,00 é somado ao total a pagar referente à taxa de visita e religação de sinal.
                  </span>
                </div>
              </label>

              {cobrarTaxaReligacao ? (
                <div className="bg-white/90 p-2.5 rounded-xl border border-amber-200 space-y-1.5 shadow-2xs">
                  <label className="block text-[11px] font-bold text-slate-800">
                    Técnico Selecionado para a Religação *
                  </label>
                  <select
                    value={tecnicoReligacao}
                    onChange={(e) => setTecnicoReligacao(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 font-bold focus:outline-hidden focus:border-blue-500"
                  >
                    {listaTecnicos.map((tec) => (
                      <option key={tec} value={tec}>
                        {tec}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                    ✓ O técnico selecionado será registrado como responsável pela execução do serviço.
                  </p>
                </div>
              ) : (
                <div className="bg-rose-50/90 p-2.5 rounded-xl border border-rose-300 space-y-1.5">
                  <label className="block text-[11px] font-bold text-rose-900">
                    Justificativa da Isenção da Taxa de Religação * (Obrigatória se desmarcado)
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={justificativaIsencaoTaxa}
                    onChange={(e) => setJustificativaIsencaoTaxa(e.target.value)}
                    placeholder="Informe o motivo detalhado pelo qual a taxa de religação não será cobrada do assinante cortado..."
                    className="w-full bg-white border border-rose-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-rose-500 resize-none"
                  />
                  <p className="text-[10px] text-rose-700 font-medium">
                    ⚠️ Para clientes cortados, a isenção da taxa exige justificativa obrigatória registrada no histórico e auditoria.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Seletor do Tipo de Operação (Normal, Desconto, Isenção) */}
          <div>
            <label className="block text-slate-800 font-bold mb-1.5 text-xs">
              Tipo de Baixa / Negociação
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTipoOperacao('normal');
                  setValorPago(mensalidade.valorFinal.toString());
                  if (formaPagamento === 'Isento') setFormaPagamento('PIX');
                }}
                className={`py-2 px-2.5 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer ${
                  tipoOperacao === 'normal'
                    ? 'bg-[#0B132B] text-white border-[#0B132B] shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Pagamento Normal
              </button>

              <button
                type="button"
                onClick={() => {
                  setTipoOperacao('desconto');
                  if (numDesconto === 0) setValorDesconto('10.00');
                  if (formaPagamento === 'Isento') setFormaPagamento('PIX');
                }}
                className={`py-2 px-2.5 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer ${
                  tipoOperacao === 'desconto'
                    ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Dar Desconto
              </button>

              <button
                type="button"
                onClick={() => {
                  setTipoOperacao('isencao');
                  setValorPago('0');
                  setFormaPagamento('Isento');
                }}
                className={`py-2 px-2.5 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer ${
                  tipoOperacao === 'isencao'
                    ? 'bg-rose-600 text-white border-rose-600 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Isentar Mensalidade
              </button>
            </div>
          </div>

          {/* Campos específicos por Tipo de Operação */}
          {tipoOperacao === 'normal' && (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    Valor Pago (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400">
                      R$
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={valorPago}
                      onChange={(e) => setValorPago(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-slate-900 font-bold text-sm focus:ring-1 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-800 font-bold mb-1">
                    Data do Pagamento
                  </label>
                  <input
                    type="date"
                    required
                    value={dataPagamento}
                    onChange={(e) => setDataPagamento(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-800 font-medium text-xs focus:ring-1 focus:ring-blue-500 shadow-2xs"
                  />
                </div>
              </div>

              {/* Alerta de Aplicação Automática de Diferença na Próxima Mensalidade */}
              {Math.abs(diferenca) > 0.009 && (
                <div
                  className={`p-3 rounded-xl border flex items-start gap-2.5 text-[11px] ${
                    diferenca > 0
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-sky-50 border-sky-200 text-sky-900'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <span className="font-bold block">
                      {diferenca > 0
                        ? `Diferença de ${formatBRL(diferenca)} a menos (Pagamento Parcial)`
                        : `Diferença de ${formatBRL(Math.abs(diferenca))} a mais (Pagamento Excedente)`}
                    </span>
                    <p className="mt-0.5">
                      Como não foi aplicado desconto nem isenção, o saldo residual de{' '}
                      <strong>{formatBRL(Math.abs(diferenca))}</strong> será{' '}
                      <strong>
                        {diferenca > 0 ? 'acrescido à' : 'descontado da'} próxima mensalidade (
                        {proximaRef})
                      </strong>{' '}
                      automaticamente pelo sistema.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {tipoOperacao === 'desconto' && (
            <div className="space-y-3 bg-amber-50/60 border border-amber-200 rounded-xl p-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-amber-950 font-bold mb-1">
                    Valor do Desconto (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-amber-700">
                      R$
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      max={mensalidade.valorFinal}
                      required
                      value={valorDesconto}
                      onChange={(e) => setValorDesconto(e.target.value)}
                      className="w-full bg-white border border-amber-300 rounded-lg pl-9 pr-3 py-2 text-slate-900 font-bold text-sm focus:ring-1 focus:ring-amber-500 shadow-2xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-amber-950 font-bold mb-1">
                    Novo Valor a Pagar (R$)
                  </label>
                  <div className="px-3 py-2 bg-white border border-amber-300 rounded-lg font-black text-slate-900 text-sm">
                    {formatBRL(valorEfetivoPagar)}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-amber-950 font-bold mb-1">
                  Justificativa do Desconto <span className="text-rose-600">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Explique o motivo do desconto concedido (ex: problema técnico temporário, fidelização, negociação autorizada)..."
                  value={justificativa}
                  onChange={(e) => setJustificativa(e.target.value)}
                  className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-slate-900 font-medium placeholder-amber-400/80 focus:ring-1 focus:ring-amber-500 text-xs shadow-2xs"
                />
              </div>

              <div className="text-[11px] text-amber-800">
                &bull; Como o desconto foi formalizado com justificativa, nenhuma diferença será cobrada no mês seguinte.
              </div>
            </div>
          )}

          {tipoOperacao === 'isencao' && (
            <div className="space-y-3 bg-rose-50/70 border border-rose-200 rounded-xl p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-rose-950 block">Isenção Total da Fatura</span>
                  <p className="text-[11px] text-rose-800 mt-0.5">
                    O valor a ser pago será zerado (R$ 0,00) e a fatura será baixada como isenta.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full font-black text-xs bg-rose-600 text-white">
                  R$ 0,00
                </span>
              </div>

              <div>
                <label className="block text-rose-950 font-bold mb-1">
                  Justificativa da Isenção <span className="text-rose-600">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="Justifique obrigatoriamente a isenção desta mensalidade (ex: cortesia comercial autorizada pela diretoria, ressarcimento por interrupção de sinal)..."
                  value={justificativa}
                  onChange={(e) => setJustificativa(e.target.value)}
                  className="w-full bg-white border border-rose-300 rounded-lg px-3 py-2 text-slate-900 font-medium placeholder-rose-300 focus:ring-1 focus:ring-rose-500 text-xs shadow-2xs"
                />
              </div>
            </div>
          )}

          {/* Forma de Pagamento */}
          {tipoOperacao === 'isencao' ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                  Forma de Pagamento Automática
                </span>
                <span className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5 mt-0.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Isento (Isenção Total da Mensalidade)
                </span>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  Não gera cobrança financeira. A mensalidade será baixada com status isento no sistema.
                </p>
              </div>
              <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-600 text-white uppercase tracking-wider shadow-2xs">
                Isento
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-slate-800 font-bold mb-1">
                  Forma de Pagamento
                </label>
                <select
                  value={formaPagamento}
                  onChange={(e) => setFormaPagamento(e.target.value as any)}
                  className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-slate-900 font-semibold text-xs focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                >
                  <option value="PIX">PIX</option>
                  <option value="Dinheiro">Dinheiro em Espécie</option>
                  <option value="Boleto">Boleto Bancário</option>
                  <option value="Cartao">Cartão de Crédito / Débito</option>
                  <option value="Transferencia">Transferência TED / DOC</option>
                </select>
              </div>

              {/* Campo EndToEndId quando for PIX */}
              {formaPagamento === 'PIX' && (
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-blue-950 font-bold text-xs">
                      EndToEndId / Código da Transação Pix <span className="text-rose-600">*</span>
                    </label>
                    {onAbrirHistorico && (
                      <button
                        type="button"
                        onClick={onAbrirHistorico}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-800 underline cursor-pointer flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Consultar Histórico Pix
                      </button>
                    )}
                  </div>
                  <div className="relative flex items-center">
                    <input
                      type="text"
                      required
                      placeholder="Ex: E0003816620261016143000abcd1234ef..."
                      value={endToEndId}
                      onChange={(e) => setEndToEndId(e.target.value.trim().toUpperCase())}
                      className="w-full bg-white border border-blue-300 rounded-lg pl-3 pr-20 py-2 text-slate-900 font-mono text-xs focus:ring-1 focus:ring-blue-500 shadow-2xs uppercase placeholder:normal-case placeholder:text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const text = await navigator.clipboard.readText();
                          if (text) {
                            setEndToEndId(text.trim().toUpperCase());
                            toast.success('EndToEndId colado da área de transferência!');
                          }
                        } catch {
                          toast.error('Não foi possível ler da área de transferência.');
                        }
                      }}
                      className="absolute right-1.5 px-2.5 py-1 rounded bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold text-[11px] transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      Colar
                    </button>
                  </div>
                  <p className="text-[10px] text-blue-800 leading-tight">
                    💡 O identificador EndToEndId é fornecido pelo banco no comprovante de transferência Pix (iniciado tipicamente por "E"). O sistema valida a unicidade para impedir duplicidade de baixa do mesmo Pix.
                  </p>
                </div>
              )}
            </div>
          )}
          </div>

          {/* Rodapé e Ações */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 p-4 border-t border-slate-100 bg-slate-50/50 shrink-0 rounded-b-2xl">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors text-center cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl font-bold text-white shadow-2xs transition-all flex items-center justify-center gap-2 bg-[#0B132B] hover:bg-slate-900 active:scale-98 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {tipoOperacao === 'isencao'
                ? 'Confirmar Isenção da Mensalidade'
                : `Confirmar Baixa (${formatBRL(valorEfetivoPagar)})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
