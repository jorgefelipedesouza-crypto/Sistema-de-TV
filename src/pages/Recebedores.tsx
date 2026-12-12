import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { ServicoComissao, TipoServicoTecnico } from '@/types';
import ModalOrdemServico from '@/components/ModalOrdemServico';
import {
  OrdemServicoDados,
  criarOrdemServicoDeServico,
  obterDescricaoTipoServico,
} from '@/utils/ordemServicoUtils';
import {
  Calendar,
  Download,
  Wrench,
  UserCheck,
  Search,
  Phone,
  FileText,
  Printer,
  ExternalLink,
  MapPin,
  Users,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';

type CategoriaRelatorio =
  | 'instalacao'
  | 'reativacao'
  | 'ponto_adicional'
  | 'suporte_visita'
  | 'outro'
  | 'manutencao'
  | 'troca_endereco'
  | 'troca_titularidade';

interface ItemRelatorioServico {
  id: string;
  categoria: CategoriaRelatorio;
  tipoDescricao: string;
  responsavel: string;
  responsavelTelefone?: string;
  clienteId?: string;
  clienteNome: string;
  numeroContrato?: string;
  dataYYYYMMDD: string;
  timestamp: number;
  detalhes?: string;
  servicoOriginal?: ServicoComissao;
}

const getHojeLocalYYYYMMDD = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const normalizarParaYYYYMMDD = (valor?: string): string => {
  if (!valor) return '';
  const limpo = valor.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(limpo)) {
    return limpo;
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(limpo)) {
    const dt = new Date(limpo);
    if (!isNaN(dt.getTime())) {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    return limpo.slice(0, 10);
  }
  if (/^\d{2}\/\d{2}\/\d{4}/.test(limpo)) {
    const [dia, mes, ano] = limpo.slice(0, 10).split('/');
    return `${ano}-${mes}-${dia}`;
  }
  const dt = new Date(limpo);
  if (!isNaN(dt.getTime())) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
};

export default function Recebedores() {
  const navigate = useNavigate();
  const { servicosComissao, clientes } = useData();
  const { user } = useAuth();

  const hojeStr = getHojeLocalYYYYMMDD();
  const mesAtualStr = hojeStr.substring(0, 7); // YYYY-MM

  // Filtros de data para os cards
  const [dataDiaFiltro, setDataDiaFiltro] = useState(hojeStr);
  const [mesAnoFiltro, setMesAnoFiltro] = useState(mesAtualStr);

  // Filtros da tabela de relatório
  const [busca, setBusca] = useState('');
  const [filtroPeriodoTabela, setFiltroPeriodoTabela] = useState<'mes_selecionado' | 'todos'>('mes_selecionado');
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');
  const [filtroResponsavelTabela, setFiltroResponsavelTabela] = useState<string>('todos');

  // Visualização de OS por escrito (somente leitura)
  const [ordemServicoModalDados, setOrdemServicoModalDados] = useState<OrdemServicoDados | null>(null);
  useScrollLock(Boolean(ordemServicoModalDados));

  const formatDataBR = (dataStr?: string) => {
    if (!dataStr) return '—';
    if (dataStr.includes('-')) {
      const parts = dataStr.slice(0, 10).split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
    }
    return dataStr;
  };

  const getBadgeCor = (cat: CategoriaRelatorio) => {
    switch (cat) {
      case 'instalacao':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'reativacao':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'ponto_adicional':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'suporte_visita':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'manutencao':
        return 'bg-sky-50 text-sky-700 border-sky-200';
      case 'troca_endereco':
        return 'bg-orange-50 text-orange-800 border-orange-200';
      case 'troca_titularidade':
        return 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  // Consolida tudo o que foi feito nos cadastros dos clientes + serviços técnicos
  const todosRegistrosRelatorio = useMemo<ItemRelatorioServico[]>(() => {
    const lista: ItemRelatorioServico[] = [];
    const clientesComInstalacaoEmServicos = new Set<string>();

    // 1. Serviços lançados no cadastro do cliente (instalação, ponto adicional, visita/suporte, reativação, outros)
    servicosComissao.forEach((s) => {
      const tipoNorm: TipoServicoTecnico =
        (s.tipoServico as string) === 'suporte_tecnico'
          ? 'suporte_visita'
          : s.tipoServico || 'outro';

      if (tipoNorm === 'instalacao' && s.clienteId) {
        clientesComInstalacaoEmServicos.add(s.clienteId);
      }

      const dataNorm = normalizarParaYYYYMMDD(s.dataServico);
      const ts = dataNorm ? new Date(`${dataNorm}T12:00:00`).getTime() : 0;

      lista.push({
        id: `srv_${s.id}`,
        categoria: tipoNorm,
        tipoDescricao: s.tipoServicoDescricao || obterDescricaoTipoServico(tipoNorm),
        responsavel: s.tecnicoNome?.trim() || 'Não identificado',
        responsavelTelefone: s.tecnicoTelefone,
        clienteId: s.clienteId,
        clienteNome: s.clienteNome || 'Cliente não vinculado',
        numeroContrato: s.numeroContrato,
        dataYYYYMMDD: dataNorm,
        timestamp: ts,
        detalhes: s.observacoes,
        servicoOriginal: s,
      });
    });

    // 2. Eventos diretamente do cadastro dos clientes:
    // - Instalações novas (caso não tenham gerado registro em servicosComissao)
    // - Manutenções abertas
    // - Trocas de endereço
    // - Trocas de titularidade
    clientes.forEach((cli) => {
      // 2a. Instalação de cliente novo sem registro em servicosComissao
      if (!clientesComInstalacaoEmServicos.has(cli.id)) {
        const dataInst = normalizarParaYYYYMMDD(cli.dataInstalacao || cli.dataCadastro);
        if (dataInst) {
          const cliExtra = cli as typeof cli & { tecnicoInstalador?: string; taxaInstalacao?: number };
          lista.push({
            id: `inst_cli_${cli.id}`,
            categoria: 'instalacao',
            tipoDescricao: 'Instalação de Assinante (Cliente Novo)',
            responsavel: cliExtra.tecnicoInstalador?.trim() || 'Cadastro Direto',
            clienteId: cli.id,
            clienteNome: cli.nome,
            numeroContrato: cli.numeroContrato,
            dataYYYYMMDD: dataInst,
            timestamp: new Date(`${dataInst}T10:00:00`).getTime(),
            detalhes: [
              cli.planoTV ? `Plano: ${cli.planoTV}` : '',
              cli.bloco ? `Bloco: ${cli.bloco}` : '',
              cli.endereco ? `Endereço: ${cli.endereco}` : '',
            ]
              .filter(Boolean)
              .join(' • '),
          });
        }
      }

      // 2b. Manutenções abertas no cliente
      const manutencoesAdicionadasIds = new Set<string>();
      (cli.manutencoes || []).forEach((man) => {
        manutencoesAdicionadasIds.add(`hist_man_${man.id}`);
        const dataMan = normalizarParaYYYYMMDD(man.dataHoraAbertura);
        const tsMan = new Date(man.dataHoraAbertura).getTime() || (dataMan ? new Date(`${dataMan}T12:00:00`).getTime() : 0);
        lista.push({
          id: `man_${man.id}`,
          categoria: 'manutencao',
          tipoDescricao: 'Manutenção Aberta',
          responsavel: man.abertoPor || 'Atendente',
          clienteId: cli.id,
          clienteNome: cli.nome,
          numeroContrato: cli.numeroContrato,
          dataYYYYMMDD: dataMan,
          timestamp: tsMan,
          detalhes: `Motivo: ${man.motivo}${man.status ? ` • Situação: ${man.status.replace('_', ' ').toUpperCase()}` : ''}`,
        });
      });

      // 2c. Histórico do cliente (manutenções legadas, troca de endereço, troca de titularidade)
      (cli.historico || []).forEach((h) => {
        if (h.tipo === 'manutencao') {
          if (manutencoesAdicionadasIds.has(h.id)) return;
          const dataH = normalizarParaYYYYMMDD(h.dataHora);
          const tsH = new Date(h.dataHora).getTime() || (dataH ? new Date(`${dataH}T12:00:00`).getTime() : 0);
          lista.push({
            id: `hist_${h.id}`,
            categoria: 'manutencao',
            tipoDescricao: 'Manutenção Aberta',
            responsavel: h.usuarioNome || 'Atendente',
            clienteId: cli.id,
            clienteNome: cli.nome,
            numeroContrato: cli.numeroContrato,
            dataYYYYMMDD: dataH,
            timestamp: tsH,
            detalhes: h.motivo ? `Motivo: ${h.motivo}` : h.descricao,
          });
        } else if (h.tipo === 'troca_endereco') {
          const dataH = normalizarParaYYYYMMDD(h.dataHora);
          const tsH = new Date(h.dataHora).getTime() || (dataH ? new Date(`${dataH}T12:00:00`).getTime() : 0);
          const resumoEnd =
            h.enderecoAnterior && h.enderecoNovo
              ? `De "${h.enderecoAnterior}" para "${h.enderecoNovo}"${h.motivo ? ` • Motivo: ${h.motivo}` : ''}`
              : h.descricao;
          lista.push({
            id: `hist_${h.id}`,
            categoria: 'troca_endereco',
            tipoDescricao: 'Troca de Endereço',
            responsavel: h.usuarioNome || 'Atendente',
            clienteId: cli.id,
            clienteNome: cli.nome,
            numeroContrato: cli.numeroContrato,
            dataYYYYMMDD: dataH,
            timestamp: tsH,
            detalhes: resumoEnd,
          });
        } else if (h.tipo === 'troca_titularidade') {
          const dataH = normalizarParaYYYYMMDD(h.dataHora);
          const tsH = new Date(h.dataHora).getTime() || (dataH ? new Date(`${dataH}T12:00:00`).getTime() : 0);
          const resumoTit =
            h.titularAnterior && h.titularNovo
              ? `De "${h.titularAnterior}" para "${h.titularNovo}"${h.motivo ? ` • Motivo: ${h.motivo}` : ''}`
              : h.descricao;
          lista.push({
            id: `hist_${h.id}`,
            categoria: 'troca_titularidade',
            tipoDescricao: 'Troca de Titularidade',
            responsavel: h.usuarioNome || 'Atendente',
            clienteId: cli.id,
            clienteNome: cli.nome,
            numeroContrato: cli.numeroContrato,
            dataYYYYMMDD: dataH,
            timestamp: tsH,
            detalhes: resumoTit,
          });
        }
      });
    });

    return lista.sort((a, b) => b.timestamp - a.timestamp);
  }, [servicosComissao, clientes]);

  // 1. Atendimentos do Dia Selecionado
  const registrosDoDia = useMemo(() => {
    return todosRegistrosRelatorio.filter((r) => r.dataYYYYMMDD === dataDiaFiltro);
  }, [todosRegistrosRelatorio, dataDiaFiltro]);

  // 2. Atendimentos do Mês Selecionado
  const registrosDoMes = useMemo(() => {
    return todosRegistrosRelatorio.filter(
      (r) => r.dataYYYYMMDD && r.dataYYYYMMDD.startsWith(mesAnoFiltro)
    );
  }, [todosRegistrosRelatorio, mesAnoFiltro]);

  // Ranking / Agrupamento de Responsáveis / Técnicos por quantidade no mês
  const rankingResponsaveisMes = useMemo(() => {
    const map: { [nome: string]: number } = {};
    registrosDoMes.forEach((r) => {
      const nome = r.responsavel?.trim() || 'Não Identificado';
      map[nome] = (map[nome] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [registrosDoMes]);

  // Resumo por categoria no mês selecionado
  const resumoTiposMes = useMemo(() => {
    const counts = {
      instalacao: 0,
      manutencao: 0,
      servicosBase: 0,
      troca_endereco: 0,
      troca_titularidade: 0,
    };
    registrosDoMes.forEach((r) => {
      if (r.categoria === 'instalacao') counts.instalacao++;
      else if (r.categoria === 'manutencao') counts.manutencao++;
      else if (r.categoria === 'troca_endereco') counts.troca_endereco++;
      else if (r.categoria === 'troca_titularidade') counts.troca_titularidade++;
      else counts.servicosBase++;
    });
    return counts;
  }, [registrosDoMes]);

  // Lista única de responsáveis/técnicos para filtro
  const listaResponsaveisUnicos = useMemo(() => {
    return Array.from(
      new Set(todosRegistrosRelatorio.map((r) => r.responsavel?.trim()).filter(Boolean))
    ).sort();
  }, [todosRegistrosRelatorio]);

  // Filtragem da tabela de relatório
  const registrosFiltrados = useMemo(() => {
    return todosRegistrosRelatorio.filter((r) => {
      if (
        filtroPeriodoTabela === 'mes_selecionado' &&
        (!r.dataYYYYMMDD || !r.dataYYYYMMDD.startsWith(mesAnoFiltro))
      ) {
        return false;
      }
      if (filtroTipo !== 'todos' && r.categoria !== filtroTipo) {
        return false;
      }
      if (filtroResponsavelTabela !== 'todos' && r.responsavel !== filtroResponsavelTabela) {
        return false;
      }
      if (busca.trim()) {
        const q = busca.toLowerCase();
        const resp = (r.responsavel || '').toLowerCase();
        const cli = (r.clienteNome || '').toLowerCase();
        const cont = (r.numeroContrato || '').toLowerCase();
        const tipo = (r.tipoDescricao || '').toLowerCase();
        const det = (r.detalhes || '').toLowerCase();
        return (
          resp.includes(q) ||
          cli.includes(q) ||
          cont.includes(q) ||
          tipo.includes(q) ||
          det.includes(q)
        );
      }
      return true;
    });
  }, [
    todosRegistrosRelatorio,
    filtroPeriodoTabela,
    mesAnoFiltro,
    filtroTipo,
    filtroResponsavelTabela,
    busca,
  ]);

  const handleExportarCSV = () => {
    if (registrosFiltrados.length === 0) {
      toast.info('Nenhum registro encontrado para exportar neste relatório.');
      return;
    }

    const headers = 'Responsavel_Tecnico;Tipo_Ocorrencia;Cliente;Contrato;Data;Detalhes_Observacoes\n';
    const rows = registrosFiltrados
      .map((r) => {
        const detLimpo = (r.detalhes || '').replace(/"/g, '""');
        return `"${r.responsavel}";"${r.tipoDescricao}";"${r.clienteNome}";"${r.numeroContrato || ''}";"${formatDataBR(r.dataYYYYMMDD)}";"${detLimpo}"`;
      })
      .join('\n');

    const sufixoPeriodo =
      filtroPeriodoTabela === 'mes_selecionado' ? mesAnoFiltro : 'completo';
    const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_servicos_tecnicos_${sufixoPeriodo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Relatório mensal exportado em CSV!');
  };

  const handleImprimirRelatorio = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      <div
        id="relatorio-servicos-imprimivel"
        className={`space-y-4 ${ordemServicoModalDados ? 'print:hidden' : ''}`}
      >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <Wrench className="w-8 h-8 text-blue-600" />
            Serviços Técnicos
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Relatório diário e mensal consolidado de manutenções, serviços na base, novas instalações, trocas de endereço e trocas de titularidade feitos no cadastro dos clientes.
          </p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleImprimirRelatorio}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition-colors shadow-2xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir Relatório
          </button>

          <button
            type="button"
            onClick={handleExportarCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#0B132B] hover:bg-slate-900 text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Grid de 2 Cards Principais: Atendimentos do Dia e Atendimentos do Mês */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Card 1: Atendimentos do Dia */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-xs">
                  Atendimentos do dia
                </h3>
                <p className="text-xs text-slate-600 font-semibold">
                  <span className="font-bold text-emerald-700 text-sm">
                    {registrosDoDia.length}
                  </span>{' '}
                  ocorrência(s) no dia
                </p>
              </div>
            </div>

            <div>
              <input
                type="date"
                value={dataDiaFiltro}
                onChange={(e) => setDataDiaFiltro(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
              />
            </div>
          </div>

          <div className="pt-3 pb-1 border-t border-slate-100 min-h-[110px] max-h-[190px] overflow-y-auto custom-scrollbar">
            {registrosDoDia.length === 0 ? (
              <div className="py-6 text-center text-slate-400 text-xs">
                Nenhum atendimento ou alteração registrada nesta data.
              </div>
            ) : (
              <div className="space-y-1.5">
                {registrosDoDia.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50 text-xs border border-slate-100 gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className="font-bold text-slate-900">{r.responsavel}</span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded border ${getBadgeCor(
                            r.categoria
                          )}`}
                        >
                          {r.tipoDescricao}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {r.clienteNome} {r.numeroContrato ? `(${r.numeroContrato})` : ''}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {formatDataBR(r.dataYYYYMMDD)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Card 2: Atendimentos do Mês */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-2xs">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-xs">
                  Atendimentos do mês
                </h3>
                <p className="text-xs text-slate-600 font-semibold">
                  <span className="font-bold text-blue-700 text-sm">
                    {registrosDoMes.length}
                  </span>{' '}
                  registro(s) no período
                </p>
              </div>
            </div>

            <div>
              <input
                type="month"
                value={mesAnoFiltro}
                onChange={(e) => setMesAnoFiltro(e.target.value)}
                className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
              />
            </div>
          </div>

          {/* Mini resumo quantitativo do mês por tipo */}
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-bold">
              Instalações: {resumoTiposMes.instalacao}
            </span>
            <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-bold">
              Manutenções: {resumoTiposMes.manutencao}
            </span>
            <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 font-bold">
              Serviços Base: {resumoTiposMes.servicosBase}
            </span>
            <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200 font-bold">
              Troca End.: {resumoTiposMes.troca_endereco}
            </span>
            <span className="px-2 py-0.5 rounded bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200 font-bold">
              Troca Titul.: {resumoTiposMes.troca_titularidade}
            </span>
          </div>

          <div className="pt-2 pb-1 border-t border-slate-100 min-h-[85px] max-h-[155px] overflow-y-auto custom-scrollbar">
            {rankingResponsaveisMes.length === 0 ? (
              <div className="py-5 text-center text-slate-400 text-xs">
                Nenhum atendimento ou movimentação registrada neste mês.
              </div>
            ) : (
              <div className="space-y-1.5">
                {rankingResponsaveisMes.map(([resp, qtd]) => (
                  <div
                    key={resp}
                    className="flex items-center justify-between p-2 rounded-lg bg-slate-50 text-xs border border-slate-100"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold flex items-center justify-center">
                        ✓
                      </span>
                      <span className="font-bold text-slate-900">{resp}</span>
                    </div>
                    <span className="font-bold text-blue-700 font-mono text-[11px] bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">
                      {qtd} registro(s)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabela Consolidada de Relatórios */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        {/* Barra de Filtros e Busca */}
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-blue-600" />
            <h3 className="font-bold text-slate-900 text-sm">
              Histórico de Serviços e Atendimentos Técnicos
            </h3>
            <span className="text-xs text-slate-400">
              ({registrosFiltrados.length} registro(s))
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {/* Período: Mês Selecionado ou Todos */}
            <select
              value={filtroPeriodoTabela}
              onChange={(e) =>
                setFiltroPeriodoTabela(e.target.value as 'mes_selecionado' | 'todos')
              }
              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
            >
              <option value="mes_selecionado">
                Mês selecionado ({mesAnoFiltro.split('-').reverse().join('/')})
              </option>
              <option value="todos">Todos os meses</option>
            </select>

            {/* Campo de Busca */}
            <div className="relative min-w-[190px]">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar técnico, cliente, contrato..."
                className="w-full bg-white border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
              />
            </div>

            {/* Filtro por Técnico / Responsável */}
            <select
              value={filtroResponsavelTabela}
              onChange={(e) => setFiltroResponsavelTabela(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
            >
              <option value="todos">Todos os técnicos / atendentes</option>
              {listaResponsaveisUnicos.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            {/* Filtro por Tipo de Ocorrência */}
            <select
              value={filtroTipo}
              onChange={(e) => setFiltroTipo(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
            >
              <option value="todos">Todos os tipos de ocorrência</option>
              <option value="instalacao">Instalações (Cliente Novo)</option>
              <option value="manutencao">Manutenções</option>
              <option value="ponto_adicional">Pontos Adicionais</option>
              <option value="suporte_visita">Visita / Suporte</option>
              <option value="reativacao">Reativações / Religações</option>
              <option value="outro">Outros Serviços</option>
              <option value="troca_endereco">Troca de Endereço</option>
              <option value="troca_titularidade">Troca de Titularidade</option>
            </select>
          </div>
        </div>

        {/* Tabela */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50">
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  TÉCNICO / RESPONSÁVEL
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  SERVIÇO / OCORRÊNCIA
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  CLIENTE / CONTRATO
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  DATA DA EXECUÇÃO
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  DETALHES / OBSERVAÇÕES
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-500 uppercase tracking-wider text-right print:hidden">
                  AÇÕES
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {registrosFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    Nenhum serviço técnico, manutenção ou alteração encontrada para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                registrosFiltrados.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                    {/* TÉCNICO / RESPONSÁVEL */}
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{r.responsavel}</div>
                      {r.responsavelTelefone && (
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3 text-slate-300" />
                          {r.responsavelTelefone}
                        </div>
                      )}
                    </td>

                    {/* SERVIÇO / OCORRÊNCIA */}
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${getBadgeCor(
                          r.categoria
                        )}`}
                      >
                        {r.categoria === 'troca_endereco' && <MapPin className="w-3 h-3" />}
                        {r.categoria === 'troca_titularidade' && <Users className="w-3 h-3" />}
                        {r.tipoDescricao}
                      </span>
                    </td>

                    {/* CLIENTE / CONTRATO */}
                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium">{r.clienteNome}</div>
                      {r.numeroContrato && (
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                          Contrato: {r.numeroContrato}
                        </div>
                      )}
                    </td>

                    {/* DATA */}
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {formatDataBR(r.dataYYYYMMDD)}
                    </td>

                    {/* DETALHES / OBSERVAÇÕES */}
                    <td className="py-3 px-4 text-slate-600 max-w-sm">
                      {r.detalhes ? (
                        <span className="line-clamp-2 text-[11px] italic" title={r.detalhes}>
                          {r.detalhes}
                        </span>
                      ) : (
                        <span className="text-slate-300 text-[11px]">—</span>
                      )}
                    </td>

                    {/* AÇÕES (Somente leitura / navegação / OS) */}
                    <td className="py-3 px-4 text-right print:hidden">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {r.servicoOriginal && (
                          <button
                            type="button"
                            onClick={() => {
                              const cli = r.clienteId
                                ? clientes.find((c) => c.id === r.clienteId)
                                : undefined;
                              const atendenteNome =
                                user && typeof user === 'object' ? user.name : 'Atendente';
                              setOrdemServicoModalDados(
                                criarOrdemServicoDeServico(r.servicoOriginal!, cli, atendenteNome)
                              );
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-[11px] transition-colors cursor-pointer"
                            title="Visualizar / encaminhar Ordem de Serviço por escrito"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            OS
                          </button>
                        )}

                        {r.clienteId && (
                          <button
                            type="button"
                            onClick={() => navigate(`/clientes/${r.clienteId}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold text-[11px] transition-colors cursor-pointer"
                            title="Abrir cadastro completo do assinante"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Cliente
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>

      {/* Modal de Ordem de Serviço por Escrito (Visualização/Encaminhamento) */}
      <ModalOrdemServico
        isOpen={Boolean(ordemServicoModalDados)}
        dados={ordemServicoModalDados}
        onClose={() => setOrdemServicoModalDados(null)}
      />
    </div>
  );
}
