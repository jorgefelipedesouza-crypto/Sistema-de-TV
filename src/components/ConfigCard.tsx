import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, Download, Landmark, FileSpreadsheet, Mail } from 'lucide-react';
import { useData } from '@/context/DataContext';
import { baixarPlanilhaExcelBackup } from '@/utils/excelBackup';

interface ConfigCardProps {
  onAbrirMinhaSenha?: () => void;
}

export default function ConfigCard({ onAbrirMinhaSenha }: ConfigCardProps) {
  const navigate = useNavigate();
  const { exportarBackupJSON, clientes, mensalidades } = useData();

  return (
    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2.5">
      <div className="flex items-center justify-between font-semibold text-slate-800">
        <span className="flex items-center gap-1.5 font-bold">
          <Database className="w-3.5 h-3.5 text-blue-600" />
          Banco de Dados Local
        </span>
        <span className="text-[10px] text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded font-bold">
          Ativo
        </span>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-500">
        Assinantes, contratos e faturas de TV armazenados com segurança local no navegador.
      </p>

      <div className="space-y-1.5 pt-0.5">
        <button
          type="button"
          onClick={exportarBackupJSON}
          title="Baixar backup completo de assinantes em JSON"
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold transition-colors shadow-2xs"
        >
          <Download className="w-3.5 h-3.5 text-blue-600" />
          Fazer Backup JSON
        </button>

        <button
          type="button"
          onClick={() => baixarPlanilhaExcelBackup(clientes, mensalidades)}
          title="Baixar planilha Excel com dados dos clientes e pagamentos dos últimos 6 meses"
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-semibold transition-colors shadow-2xs"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
          Baixar Planilha Excel (.xlsx)
        </button>

        <button
          type="button"
          onClick={() => navigate('/relatorios?aba=backup_email')}
          title="Configurar envio automático por e-mail aos sábados às 23:59 e cópia diária"
          className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-bold transition-colors shadow-2xs"
        >
          <Mail className="w-3.5 h-3.5 text-blue-600" />
          Cópia Diária & Envio Semanal
        </button>
      </div>
    </div>
  );
}
