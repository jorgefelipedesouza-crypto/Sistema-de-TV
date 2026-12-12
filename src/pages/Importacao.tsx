import React, { useMemo, useState } from 'react';
import { useData } from '@/context/DataContext';
import {
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Tv,
  Calendar,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { gerarMesesPagamentoCSV, gerarModeloCSVClientes } from '@/utils/csvImport';

export default function Importacao() {
  const { importarClientesCSV, importarMensalidadesCSV } = useData();

  const [tipoImportacao, setTipoImportacao] = useState<'clientes' | 'mensalidades'>('clientes');
  const [csvContent, setCsvContent] = useState('');
  const [resultado, setResultado] = useState<{
    importados: number;
    mensalidadesCriadas?: number;
    pagamentosRegistrados?: number;
    erros: string[];
  } | null>(null);

  const mesesPagamento = useMemo(() => gerarMesesPagamentoCSV(), []);
  const modeloAssinantes = useMemo(() => gerarModeloCSVClientes(), []);

  const modeloFaturas = `Contrato;Referencia;Valor;Vencimento;FormaPagamento
011001;11/2026;189.90;2026-11-10;PIX
011002;11/2026;159.90;2026-11-15;Boleto
011003;11/2026;299.00;2026-11-20;PIX`;

  const handleCarregarArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = (event.target?.result as string) || '';
      if (text.includes('\uFFFD')) {
        const fallbackReader = new FileReader();
        fallbackReader.onload = (ev) => {
          setCsvContent((ev.target?.result as string) || '');
          toast.info('Arquivo CSV carregado');
        };
        fallbackReader.readAsText(file, 'ISO-8859-1');
      } else {
        setCsvContent(text);
        toast.info('Arquivo CSV carregado');
      }
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handlePreencherExemplo = () => {
    if (tipoImportacao === 'clientes') {
      setCsvContent(modeloAssinantes);
    } else {
      setCsvContent(modeloFaturas);
    }
    setResultado(null);
    toast.info('Exemplo preenchido. Clique em "Processar Importação" para testar!');
  };

  const handleProcessar = () => {
    if (!csvContent.trim()) {
      toast.error('Cole o conteúdo CSV ou carregue um arquivo primeiro.');
      return;
    }

    if (tipoImportacao === 'clientes') {
      const res = importarClientesCSV(csvContent);
      setResultado(res);
    } else {
      const res = importarMensalidadesCSV(csvContent);
      setResultado(res);
    }
  };

  const handleBaixarModelo = () => {
    const text = tipoImportacao === 'clientes' ? modeloAssinantes : modeloFaturas;
    const blob = new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      tipoImportacao === 'clientes' ? 'modelo_importacao_clientes_tv.csv' : 'modelo_tv_mensalidades.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Modelo CSV baixado com sucesso!');
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
          <FileSpreadsheet className="w-6 h-6 text-blue-600" />
          Importação em Lote de Assinantes &amp; Faturas de TV
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Migre sua base de assinantes com endereço completo, plano, data da instalação e datas de pagamentos a partir de Março/2026.
        </p>
      </div>

      {/* Tipo Selector */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setTipoImportacao('clientes');
            setResultado(null);
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tipoImportacao === 'clientes'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
          }`}
        >
          <Tv className="w-4 h-4" />
          Importar Contratos &amp; Assinantes de TV
        </button>

        <button
          type="button"
          onClick={() => {
            setTipoImportacao('mensalidades');
            setResultado(null);
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tipoImportacao === 'mensalidades'
              ? 'bg-blue-600 text-white shadow-2xs'
              : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          Importar Mensalidades / Faturas Avulsas
        </button>
      </div>

      {/* Main Import Workarea (Light Theme) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm">
                Conteúdo CSV ({tipoImportacao === 'clientes' ? 'Assinantes & Pagamentos desde 03/2026' : 'Faturas Avulsas'})
              </h3>
              <p className="text-xs text-slate-500">Separador ponto e vírgula (;), vírgula (,) ou colagem direta do Excel</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePreencherExemplo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold border border-blue-200 transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Preencher Exemplo
              </button>
              <button
                type="button"
                onClick={handleBaixarModelo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar Modelo .CSV
              </button>
            </div>
          </div>

          <div>
            <textarea
              rows={11}
              value={csvContent}
              onChange={(e) => setCsvContent(e.target.value)}
              placeholder="Cole o conteúdo CSV aqui ou clique em 'Baixar Modelo .CSV' / 'Preencher Exemplo'..."
              className="w-full bg-slate-50 font-mono text-xs text-slate-800 border border-slate-300 rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 font-medium whitespace-pre overflow-x-auto"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-600 hover:text-slate-900">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>Carregar arquivo do computador (.csv / .txt)</span>
              <input type="file" accept=".csv,.txt" onChange={handleCarregarArquivo} className="hidden" />
            </label>

            <button
              type="button"
              onClick={handleProcessar}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm shadow-blue-500/25 transition-all cursor-pointer"
            >
              Processar Importação de TV
            </button>
          </div>

          {/* Feedback & Result Box */}
          {resultado && (
            <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-emerald-700 font-bold">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {resultado.importados}{' '}
                  {tipoImportacao === 'clientes' ? 'assinante(s) importado(s)' : 'fatura(s) importada(s)'} com sucesso!
                </span>
                {typeof resultado.mensalidadesCriadas === 'number' && resultado.mensalidadesCriadas > 0 && (
                  <span className="text-[11px] font-semibold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md border border-emerald-200">
                    {resultado.mensalidadesCriadas} mensalidade(s) gerada(s) ({resultado.pagamentosRegistrados || 0} paga(s))
                  </span>
                )}
              </div>
              {resultado.erros.length > 0 && (
                <div className="text-rose-600 space-y-1 pt-2 border-t border-slate-200">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertCircle className="w-4 h-4" />
                    <span>Avisos / Inconsistências na importação:</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-slate-600 max-h-40 overflow-y-auto custom-scrollbar">
                    {resultado.erros.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Guia Lateral de Formato */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-xs shadow-xs">
          <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            Colunas do Modelo CSV
          </h3>
          <p className="text-slate-500 leading-relaxed">
            {tipoImportacao === 'clientes'
              ? 'O modelo inclui os dados cadastrais completos e uma coluna para a data de pagamento de cada mês a partir de Março/2026.'
              : 'Importe faturas avulsas vinculadas ao número do contrato ou nome do assinante.'}
          </p>

          {tipoImportacao === 'clientes' ? (
            <>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-[11px]">
                <span className="text-blue-700 font-bold block">Dados do Assinante e Plano:</span>
                <ul className="space-y-1 text-slate-700 font-mono">
                  <li>1. Nome</li>
                  <li>2. Telefone</li>
                  <li>3. Endereço</li>
                  <li>4. Número</li>
                  <li>5. Complemento</li>
                  <li>6. Bairro</li>
                  <li>7. Bloco</li>
                  <li>8. Vencimento (dia, ex: 10)</li>
                  <li>9. Plano (ex: Mensal)</li>
                  <li>10. Valor da Mensalidade (ex: 120,00)</li>
                  <li>11. Data da Instalação</li>
                </ul>
              </div>

              <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 space-y-1.5 text-[11px]">
                <span className="text-blue-800 font-bold flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Pagamentos a partir de Março/2026 ({mesesPagamento.length} meses):
                </span>
                <p className="text-slate-700 font-mono leading-relaxed break-words">
                  {mesesPagamento.map((m) => m.tituloColuna).join(' ; ')}
                </p>
              </div>

              <div className="pt-1 space-y-1.5 text-slate-500 text-[11px]">
                <p>&bull; Preencha a data de pagamento no formato <strong>DD/MM/AAAA</strong> (ex: 10/03/2026).</p>
                <p>&bull; Meses <strong>em branco</strong> após a data de instalação entram automaticamente como em aberto/atraso.</p>
                <p>&bull; Meses anteriores à data de instalação podem ficar em branco sem gerar cobrança.</p>
                <p>&bull; Informe o valor mensal na coluna <strong>Valor da Mensalidade</strong> (ex: <em>120,00</em>).</p>
              </div>
            </>
          ) : (
            <>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1 font-mono text-[11px]">
                <span className="text-blue-700 font-bold block">Colunas para Faturas:</span>
                <p className="text-slate-700">Contrato ; Referencia ; Valor ; Vencimento ; FormaPagamento</p>
              </div>
              <div className="pt-2 space-y-2 text-slate-500 text-[11px]">
                <p>&bull; O número do contrato identifica o assinante (ex: 014829).</p>
                <p>&bull; Valores monetários aceitam R$, vírgulas ou pontos.</p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
