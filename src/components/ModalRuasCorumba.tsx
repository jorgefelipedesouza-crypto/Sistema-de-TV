import React, { useMemo, useState } from 'react';
import { X, MapPin, Plus, Search, Trash2, CheckCircle2 } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { BLOCOS_CORUMBA, BlocoCorumba, normalizarNomeRua } from '@/utils/corumbaRuas';
import { useScrollLock } from '@/utils/scrollLock';
import { toast } from '@/components/ui/sonner';

interface ModalRuasCorumbaProps {
  isOpen: boolean;
  onClose: () => void;
  ruaInicial?: string;
  blocoInicial?: BlocoCorumba;
  onRuaCadastrada?: (rua: string, bloco: BlocoCorumba) => void;
}

export default function ModalRuasCorumba({
  isOpen,
  onClose,
  ruaInicial = '',
  blocoInicial = 'CORUMBA 1',
  onRuaCadastrada,
}: ModalRuasCorumbaProps) {
  const { ruasCorumba, cadastrarRuaCorumba, removerRuaCorumba } = useData();
  useScrollLock(isOpen);

  const [novaRua, setNovaRua] = useState(ruaInicial);
  const [novoBloco, setNovoBloco] = useState<BlocoCorumba>(blocoInicial);
  const [filtroBloco, setFiltroBloco] = useState<string>('todos');
  const [busca, setBusca] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setNovaRua(ruaInicial);
      setNovoBloco(blocoInicial);
    }
  }, [isOpen, ruaInicial, blocoInicial]);

  const ruasFiltradas = useMemo(() => {
    const termo = normalizarNomeRua(busca);
    return ruasCorumba
      .filter((r) => {
        if (filtroBloco !== 'todos' && r.bloco !== filtroBloco) return false;
        if (!termo) return true;
        return normalizarNomeRua(r.rua).includes(termo) || r.bloco.toLowerCase().includes(termo);
      })
      .sort((a, b) => a.bloco.localeCompare(b.bloco) || a.rua.localeCompare(b.rua));
  }, [ruasCorumba, filtroBloco, busca]);

  if (!isOpen) return null;

  const handleCadastrar = (e: React.FormEvent) => {
    e.preventDefault();
    const res = cadastrarRuaCorumba(novaRua, novoBloco);
    if (!res.success) {
      toast.error(res.message);
      if (res.item && onRuaCadastrada) {
        onRuaCadastrada(res.item.rua, res.item.bloco);
      }
      return;
    }
    if (res.item && onRuaCadastrada) {
      onRuaCadastrada(res.item.rua, res.item.bloco);
    }
    setNovaRua('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden my-auto shadow-2xl text-xs animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Catálogo de Ruas — Blocos do Corumbá (1 a 7)
              </h3>
              <p className="text-[11px] text-slate-500">
                Ao digitar uma rua do Corumbá no endereço, o bloco é preenchido automaticamente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form cadastrar nova rua */}
        <form onSubmit={handleCadastrar} className="px-6 py-4 bg-blue-50/60 border-b border-blue-100 shrink-0 space-y-3">
          <span className="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5 text-blue-600" />
            Cadastrar Nova Rua em um Bloco do Corumbá
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6">
              <input
                type="text"
                required
                value={novaRua}
                onChange={(e) => setNovaRua(e.target.value)}
                placeholder="Ex: Rua Das Palmeiras"
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>
            <div className="sm:col-span-3">
              <select
                value={novoBloco}
                onChange={(e) => setNovoBloco(e.target.value as BlocoCorumba)}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 cursor-pointer"
              >
                {BLOCOS_CORUMBA.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full h-full px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Salvar Rua
              </button>
            </div>
          </div>
          <p className="text-[10px] text-slate-500">
            Válido exclusivamente para os blocos <strong>CORUMBA 1 a CORUMBA 7</strong>. Demais bairros/blocos permanecem com preenchimento manual.
          </p>
        </form>

        {/* Busca e Filtros por Bloco */}
        <div className="px-6 py-3 border-b border-slate-100 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar rua cadastrada..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-500"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFiltroBloco('todos')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                filtroBloco === 'todos'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              Todos ({ruasCorumba.length})
            </button>
            {BLOCOS_CORUMBA.map((b) => {
              const qtd = ruasCorumba.filter((r) => r.bloco === b).length;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setFiltroBloco(b)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    filtroBloco === b
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {b} ({qtd})
                </button>
              );
            })}
          </div>
        </div>

        {/* Lista de Ruas */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-slate-100 px-6 py-2">
          {ruasFiltradas.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              Nenhuma rua encontrada para o filtro informado.
            </div>
          ) : (
            ruasFiltradas.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-semibold text-slate-800 truncate">{item.rua}</span>
                  {item.custom && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                      Cadastrada
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-mono text-[10px] font-bold">
                    {item.bloco}
                  </span>
                  {item.custom && (
                    <button
                      type="button"
                      onClick={() => removerRuaCorumba(item.id)}
                      title="Remover rua personalizada"
                      className="p-1 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
