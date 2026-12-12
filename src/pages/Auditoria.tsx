import React, { useState } from 'react';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import {
  ShieldCheck,
  Search,
  Clock,
  EyeOff,
  Crown,
  Shield,
  Filter,
} from 'lucide-react';

export default function Auditoria() {
  const { auditoriaLogs } = useData();
  const { isMaster } = useAuth();
  const [busca, setBusca] = useState('');
  const [moduloFiltro, setModuloFiltro] = useState<string>('todos');

  const logsFiltrados = auditoriaLogs.filter((log) => {
    const matchBusca =
      log.acao.toLowerCase().includes(busca.toLowerCase()) ||
      log.usuarioNome.toLowerCase().includes(busca.toLowerCase()) ||
      log.detalhes.toLowerCase().includes(busca.toLowerCase());

    if (moduloFiltro === 'todos') return matchBusca;
    return matchBusca && log.modulo === moduloFiltro;
  });

  const modulos = ['todos', 'Sinal_TV', 'Clientes', 'Mensalidades', 'Recebedores', 'Usuarios', 'Importacao', 'Sistema', 'Seguranca'];

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-blue-600" />
          Trilha de Auditoria &amp; Segurança
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Registro imutável de todas as ações executadas pelos colaboradores dos setores Administrativo e Financeiro.
        </p>
      </div>

      {/* Master Stealth Mode Card */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm flex items-start sm:items-center justify-between gap-3 border border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-yellow-400/10 border border-yellow-400/30 flex items-center justify-center text-yellow-400 shrink-0">
            <EyeOff className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm text-white">Privacidade Absoluta do Master</span>
              <span className="text-[9px] uppercase font-black px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950">
                Sem Rastro
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Qualquer movimentação, edição, baixa ou exclusão realizada pelo <strong>Master</strong> opera sem salvar logs na auditoria, garantindo discrição total e autonomia irrestrita.
            </p>
          </div>
        </div>

        {isMaster && (
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-yellow-400 font-bold bg-yellow-400/10 px-3 py-1.5 rounded-xl border border-yellow-400/20 whitespace-nowrap">
            <Crown className="w-3.5 h-3.5" />
            Você está invisível
          </span>
        )}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por colaborador, contrato ou ocorrência..."
            className="w-full bg-white border border-slate-300 rounded-xl pl-10 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium shadow-2xs"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {modulos.map((mod) => (
            <button
              key={mod}
              onClick={() => setModuloFiltro(mod)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                moduloFiltro === mod
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {mod === 'todos' ? 'Todos os Registros' : mod === 'Sinal_TV' ? 'Sinais de TV' : mod}
            </button>
          ))}
        </div>
      </div>

      {/* Audit Log Table (Light Theme) */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 font-bold">Data / Hora</th>
                <th className="py-3.5 px-4 font-bold">Colaborador / Operador</th>
                <th className="py-3.5 px-4 font-bold">Módulo</th>
                <th className="py-3.5 px-4 font-bold">Ação Realizada</th>
                <th className="py-3.5 px-4 font-bold">Detalhes da Ocorrência</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    Nenhum registro de auditoria gravado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                logsFiltrados.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono text-xs text-slate-500">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{log.dataHora}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 text-xs">{log.usuarioNome}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{log.usuarioEmail}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {log.modulo === 'Sinal_TV' ? 'Sinal de TV' : log.modulo}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-bold text-xs text-blue-700">{log.acao}</span>
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <p className="max-w-md">{log.detalhes}</p>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
