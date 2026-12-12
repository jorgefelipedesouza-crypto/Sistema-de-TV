import React, { useState } from 'react';
import { useData } from '@/context/DataContext';
import { RegistroPagamento } from '@/types';
import {
  X,
  Search,
  ShieldCheck,
  Copy,
  Check,
  Building2,
  Calendar,
  AlertTriangle,
  FileText,
  User,
  Clock,
  Filter,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';

interface ModalHistoricoPagamentosProps {
  isOpen: boolean;
  onClose: () => void;
  filtroInicial?: string;
}

export default function ModalHistoricoPagamentos({
  isOpen,
  onClose,
  filtroInicial = '',
}: ModalHistoricoPagamentosProps) {
  useScrollLock(isOpen);
  const { pagamentos, mensalidades } = useData();
  const [busca, setBusca] = useState(filtroInicial);
  const [formaFiltro, setFormaFiltro] = useState<string>('todos');
  const [copiadoId, setCopiadoId] = useState<string | null>(null);

  if (!isOpen) return null;

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const handleCopiarEndToEndId = (idPix: string) => {
    navigator.clipboard.writeText(idPix);
    setCopiadoId(idPix);
    toast.success('EndToEndId copiado para a área de transferência!');
    setTimeout(() => setCopiadoId(null), 2500);
  };

  // Combina pagamentos registrados com mensalidades antigas pagas (compatibilidade com registros antigos)
  const pagamentosCompletos: RegistroPagamento[] = [...pagamentos];

  // Adiciona mensalidades pagas que ainda não estavam na lista de novos pagamentos (migração compatível de registros antigos)
  mensalidades
    .filter((m) => m.status === 'pago')
    .forEach((m) => {
      const jaExiste = pagamentosCompletos.some((p) => p.mensalidadeId === m.id);
      if (!jaExiste) {
        pagamentosCompletos.push({
          id: m.pagamentoId || `pag_legado_${m.id}`,
          mensalidadeId: m.id,
          clienteId: m.clienteId,
          clienteNome: m.clienteNome,
          numeroContrato: m.numeroContrato,
          referencia: m.referencia,
          formaPagamento: m.formaPagamento || 'PIX',
          valorOriginal: m.valorOriginal,
          valorRecebido: m.valorFinal,
          dataPagamento: m.dataPagamento || '—',
          dataHoraRecebimento: m.dataHoraRecebimento || m.dataPagamento || '—',
          dataHoraRegistro: m.dataHoraRegistro || 'Registro antigo',
          descontoConcedido: m.descontoAplicado,
          isencaoConcedida: m.isencao,
          justificativa: m.justificativa,
          diferencaProximaMensalidade: m.diferencaAplicadaProxima,
          endToEndId: m.endToEndId,
          usuarioResponsavel: m.usuarioResponsavel || 'Operador',
        });
      }
    });

  const filtrados = pagamentosCompletos.filter((p) => {
    const termo = busca.toLowerCase();
    const matchBusca =
      p.clienteNome.toLowerCase().includes(termo) ||
      p.numeroContrato.toLowerCase().includes(termo) ||
      p.referencia.toLowerCase().includes(termo) ||
      (p.endToEndId && p.endToEndId.toLowerCase().includes(termo)) ||
      p.usuarioResponsavel.toLowerCase().includes(termo);

    if (!matchBusca) return false;
    if (formaFiltro === 'todos') return true;
    return p.formaPagamento === formaFiltro;
  });

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl my-auto p-5 sm:p-6 shadow-2xl space-y-4 text-xs text-slate-700 max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 pb-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                Histórico &amp; Auditoria de Pagamentos (Pix e Baixas)
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Identificadores de transação Pix únicos globalmente, registro e conferência de operador.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de Filtros */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por EndToEndId, assinante, contrato ou operador..."
              className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs font-medium"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {['todos', 'PIX', 'Dinheiro', 'Boleto', 'Cartao'].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormaFiltro(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  formaFiltro === f
                    ? 'bg-[#0B132B] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f === 'todos' ? 'Todas Formas' : f}
              </button>
            ))}
          </div>
        </div>

        {/* Tabela de Pagamentos */}
        <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase tracking-wider sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-3">Data / Registro</th>
                <th className="py-2.5 px-3">Assinante / Contrato</th>
                <th className="py-2.5 px-3">Ref</th>
                <th className="py-2.5 px-3">Valor / Forma</th>
                <th className="py-2.5 px-3">EndToEndId (Pix)</th>
                <th className="py-2.5 px-3">Operador</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                    Nenhum registro de pagamento encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filtrados.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                      <div>{p.dataPagamento}</div>
                      <div className="text-[10px] text-slate-400">{p.dataHoraRegistro}</div>
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">{p.clienteNome}</div>
                      <div className="font-mono text-[10px] text-slate-400">{p.numeroContrato}</div>
                    </td>

                    <td className="py-2.5 px-3 font-mono font-bold text-slate-700">
                      {p.referencia}
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-black text-slate-900">
                        {p.isencaoConcedida ? (
                          <span className="text-rose-600">ISENTO (R$ 0,00)</span>
                        ) : (
                          formatBRL(p.valorRecebido)
                        )}
                      </div>
                      <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                        {p.formaPagamento}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 max-w-[200px]">
                      {p.endToEndId ? (
                        <div className="flex items-center gap-1.5 bg-slate-100/90 border border-slate-200 rounded-md px-2 py-1">
                          <span
                            className="font-mono text-[11px] text-slate-800 truncate select-all"
                            title={p.endToEndId}
                          >
                            {p.endToEndId}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopiarEndToEndId(p.endToEndId!)}
                            title="Copiar EndToEndId"
                            className="text-slate-400 hover:text-slate-800 shrink-0"
                          >
                            {copiadoId === p.endToEndId ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-[11px] italic">
                          {p.formaPagamento === 'PIX' ? 'Pix anterior sem ID' : 'Não aplicável (Não-Pix)'}
                        </span>
                      )}
                    </td>

                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800">{p.usuarioResponsavel}</div>
                      {p.justificativa && (
                        <div
                          className="text-[10px] text-slate-500 italic mt-0.5 max-w-[150px] truncate"
                          title={p.justificativa}
                        >
                          Justif: {p.justificativa}
                        </div>
                      )}
                      {p.diferencaProximaMensalidade && (
                        <div className="text-[10px] text-amber-700 font-bold mt-0.5">
                          Dif: {formatBRL(p.diferencaProximaMensalidade)}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Rodapé com Total de Registros */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500 shrink-0">
          <span>
            Exibindo <strong>{filtrados.length}</strong> de{' '}
            <strong>{pagamentosCompletos.length}</strong> pagamentos registrados.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
