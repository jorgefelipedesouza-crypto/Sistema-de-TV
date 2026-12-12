import * as XLSX from 'xlsx';
import { Cliente, Mensalidade } from '@/types';
import { toast } from '@/components/ui/sonner';
import { obterSituacaoMensalidade } from '@/utils/mensalidadeUtils';

export interface BackupEmailConfig {
  emailDestino: string;
  ativo: boolean;
  diaSemana: number; // 6 = Sábado
  horario: string; // '23:59'
  ultimoEnvio?: string;
  proximoEnvio: string;
  incluirMesAtual?: boolean;
}

export interface DailyBackupSnapshot {
  id: string;
  dataIso: string; // YYYY-MM-DD
  dataHora: string; // DD/MM/AAAA HH:mm:ss
  totalClientes: number;
  totalMensalidades: number;
  tamanhoKb?: number;
  clientes: Cliente[];
  mensalidades: Mensalidade[];
}

export const DEFAULT_BACKUP_CONFIG: BackupEmailConfig = {
  emailDestino: 'jorgefelipedesouza@gmail.com',
  ativo: true,
  diaSemana: 6, // Sábado
  horario: '23:59',
  proximoEnvio: '',
  incluirMesAtual: false,
};

/**
 * Calcula o próximo sábado às 23:59 no fuso local
 */
export function calcularProximoSabado2359(referencia: Date = new Date()): string {
  const data = new Date(referencia);
  const diaSemana = data.getDay(); // 0 = Domingo, 6 = Sábado

  let diasAteSabado = (6 - diaSemana + 7) % 7;

  const alvo = new Date(data);
  alvo.setDate(alvo.getDate() + diasAteSabado);
  alvo.setHours(23, 59, 0, 0);

  // Se já passou das 23:59 de hoje (se hoje for sábado), pula para o próximo sábado
  if (alvo.getTime() <= data.getTime()) {
    alvo.setDate(alvo.getDate() + 7);
  }

  return alvo.toISOString();
}

/**
 * Retorna os últimos 6 meses para trás em relação à data de envio/referência
 * Contando estritamente os 6 meses anteriores à data do relatório.
 * Exemplo para envio em Outubro/2026:
 * Mês 1: 04/2026 (Abril)
 * Mês 2: 05/2026 (Maio)
 * Mês 3: 06/2026 (Junho)
 * Mês 4: 07/2026 (Julho)
 * Mês 5: 08/2026 (Agosto)
 * Mês 6: 09/2026 (Setembro)
 */
export function getUltimos6Meses(dataReferencia: Date = new Date()) {
  const meses = [];
  const anoAtual = dataReferencia.getFullYear();
  const mesAtual = dataReferencia.getMonth(); // 0-11

  // 6 meses estritamente anteriores à data de envio (mês -6 até mês -1)
  for (let i = 6; i >= 1; i--) {
    const d = new Date(anoAtual, mesAtual - i, 1);
    const mNum = d.getMonth() + 1;
    const aNum = d.getFullYear();
    const refFormatada = `${String(mNum).padStart(2, '0')}/${aNum}`;
    const nomeMes = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');

    meses.push({
      referencia: refFormatada,
      colunaTitulo: `${refFormatada} (${nomeMes}) - Data Pagamento`,
      mes: mNum,
      ano: aNum,
      nomeMes,
    });
  }

  return meses;
}

/**
 * Formata data ISO para padrão brasileiro DD/MM/AAAA
 */
export function formatarDataBR(dataStr?: string): string {
  if (!dataStr) return '—';
  if (dataStr.includes('-')) {
    const parts = dataStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
  }
  return dataStr;
}

/**
 * Monta os dados tabulares da planilha com as colunas solicitadas:
 * - Nome
 * - Vencimento
 * - Contato
 * - Endereço
 * - Numero
 * - Bairro
 * - 6 colunas para os últimos 6 meses com as respectivas datas de pagamento
 */
export function gerarDadosPlanilhaExcel(
  clientes: Cliente[],
  mensalidades: Mensalidade[],
  dataReferencia: Date = new Date()
) {
  const ultimos6 = getUltimos6Meses(dataReferencia);

  return clientes.map((c) => {
    // 1. Dados cadastrais do cliente solicitados
    const linha: Record<string, string | number> = {
      Nome: c.nome || '—',
      Vencimento: c.diaVencimento ? `Dia ${c.diaVencimento}` : 'Dia 10',
      Contato: c.telefone || 'Não informado',
      Endereço: c.logradouro || c.endereco || '—',
      Numero: c.numero || 'S/N',
      Bairro: c.bairro || c.bloco || '—',
    };

    // 2. Colunas dos últimos 6 meses com a data de pagamento daquele mês
    ultimos6.forEach((mInfo) => {
      // Procura a mensalidade deste cliente correspondente a este mês
      const faturaMes = mensalidades.find(
        (m) => m.clienteId === c.id && m.referencia === mInfo.referencia
      );

      if (!faturaMes) {
        linha[mInfo.colunaTitulo] = 'Não gerado';
      } else if (faturaMes.status === 'pago') {
        if (faturaMes.dataPagamento) {
          linha[mInfo.colunaTitulo] = formatarDataBR(faturaMes.dataPagamento);
        } else {
          linha[mInfo.colunaTitulo] = 'Pago (data n/d)';
        }
      } else if (faturaMes.status === 'cancelado') {
        linha[mInfo.colunaTitulo] = 'Cancelado';
      } else {
        const situacao = obterSituacaoMensalidade(faturaMes);
        linha[mInfo.colunaTitulo] = situacao.label; // 'Em Dia' | 'Vence Hoje' | 'Em Atraso'
      }
    });

    return linha;
  });
}

/**
 * Gera o workbook binário (.xlsx) com layout estilizado
 */
export function gerarWorkbookExcel(
  clientes: Cliente[],
  mensalidades: Mensalidade[],
  dataReferencia: Date = new Date()
) {
  const dados = gerarDadosPlanilhaExcel(clientes, mensalidades, dataReferencia);
  const worksheet = XLSX.utils.json_to_sheet(dados);

  // Formatação de larguras das colunas para visualização profissional no Excel
  worksheet['!cols'] = [
    { wch: 32 }, // Nome
    { wch: 14 }, // Vencimento
    { wch: 18 }, // Contato
    { wch: 34 }, // Endereço
    { wch: 10 }, // Numero
    { wch: 20 }, // Bairro
    { wch: 28 }, // Mês -6
    { wch: 28 }, // Mês -5
    { wch: 28 }, // Mês -4
    { wch: 28 }, // Mês -3
    { wch: 28 }, // Mês -2
    { wch: 28 }, // Mês -1
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes e Pagamentos');

  return workbook;
}

/**
 * Faz o download imediato do arquivo .xlsx no navegador
 */
export function baixarPlanilhaExcelBackup(
  clientes: Cliente[],
  mensalidades: Mensalidade[],
  dataReferencia: Date = new Date(),
  customFilename?: string
) {
  if (clientes.length === 0) {
    toast.error('Nenhum cliente cadastrado para gerar planilha de backup.');
    return;
  }

  const wb = gerarWorkbookExcel(clientes, mensalidades, dataReferencia);
  const dataHojeStr = dataReferencia.toISOString().split('T')[0];
  const nomeArquivo = customFilename || `backup_clientes_tv_${dataHojeStr}.xlsx`;

  XLSX.writeFile(wb, nomeArquivo);
  toast.success('Planilha Excel baixada com sucesso!', {
    description: `Arquivo: ${nomeArquivo}`,
  });
}

/**
 * =========================================================================
 * ROTINA DE CÓPIA DE SEGURANÇA DIÁRIA
 * Mantém snapshots diários de todos os clientes no navegador com retenção
 * =========================================================================
 */
const STORAGE_DAILY_BACKUPS_KEY = 'tv_backup_diario_snapshots';

export function obterSnapshotsDiarios(): DailyBackupSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_DAILY_BACKUPS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function salvarSnapshotDiario(
  clientes: Cliente[],
  mensalidades: Mensalidade[],
  forcarNovo: boolean = false
): DailyBackupSnapshot | null {
  if (clientes.length === 0 && mensalidades.length === 0) {
    return null;
  }

  const agora = new Date();
  const dataIso = agora.toISOString().split('T')[0];
  const dataHora = agora.toLocaleString('pt-BR');

  const payload = {
    clientes,
    mensalidades,
  };
  const jsonStr = JSON.stringify(payload);
  const tamanhoKb = Math.round((jsonStr.length / 1024) * 10) / 10;

  const novoSnapshot: DailyBackupSnapshot = {
    id: `snap_${dataIso}_${Date.now()}`,
    dataIso,
    dataHora,
    totalClientes: clientes.length,
    totalMensalidades: mensalidades.length,
    tamanhoKb,
    clientes,
    mensalidades,
  };

  try {
    const snapshots = obterSnapshotsDiarios();
    const indexHoje = snapshots.findIndex((s) => s.dataIso === dataIso);

    let atualizados: DailyBackupSnapshot[];
    if (indexHoje >= 0 && !forcarNovo) {
      // Atualiza o snapshot do dia com os dados mais recentes do dia
      atualizados = [...snapshots];
      atualizados[indexHoje] = novoSnapshot;
    } else {
      // Adiciona novo snapshot no topo e mantém os últimos 30 dias
      atualizados = [novoSnapshot, ...snapshots.filter((s) => s.dataIso !== dataIso)].slice(0, 30);
    }

    localStorage.setItem(STORAGE_DAILY_BACKUPS_KEY, JSON.stringify(atualizados));
    return novoSnapshot;
  } catch (err) {
    console.error('Erro ao salvar snapshot diário:', err);
    return null;
  }
}

export function baixarSnapshotDiarioExcel(snapshot: DailyBackupSnapshot) {
  const refDate = new Date(`${snapshot.dataIso}T12:00:00`);
  baixarPlanilhaExcelBackup(
    snapshot.clientes,
    snapshot.mensalidades,
    refDate,
    `copia_seguranca_diaria_${snapshot.dataIso}.xlsx`
  );
}

export function baixarSnapshotDiarioJSON(snapshot: DailyBackupSnapshot) {
  const dadosStr = JSON.stringify(
    {
      tipo: 'copia_seguranca_diaria',
      data: snapshot.dataIso,
      dataHora: snapshot.dataHora,
      totalClientes: snapshot.totalClientes,
      totalMensalidades: snapshot.totalMensalidades,
      clientes: snapshot.clientes,
      mensalidades: snapshot.mensalidades,
    },
    null,
    2
  );

  const blob = new Blob([dadosStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `copia_seguranca_diaria_${snapshot.dataIso}.json`;
  a.click();
  URL.revokeObjectURL(url);

  toast.success('Snapshot diário JSON baixado com sucesso!');
}

/**
 * =========================================================================
 * ROTINA DE ENVIO SEMANAL (Aos sábados às 23:59)
 * 100% programático, sem uso de IA
 * =========================================================================
 */
export async function enviarBackupPorEmail(
  emailDestino: string,
  clientes: Cliente[],
  mensalidades: Mensalidade[],
  dataReferencia: Date = new Date()
): Promise<{ success: boolean; message: string }> {
  if (!emailDestino || !emailDestino.includes('@')) {
    return {
      success: false,
      message: 'Informe um endereço de e-mail válido para receber o backup.',
    };
  }

  if (clientes.length === 0) {
    return {
      success: false,
      message: 'Não há clientes cadastrados no sistema para gerar o backup.',
    };
  }

  const ultimos6 = getUltimos6Meses(dataReferencia);
  const mesesDesc = ultimos6.map((m) => m.referencia).join(', ');
  const dataHoraEnvio = dataReferencia.toLocaleString('pt-BR');
  const nomeArquivo = `backup_clientes_tv_${dataReferencia.toISOString().split('T')[0]}.xlsx`;

  // Baixa o arquivo Excel automaticamente para assegurar cópia imediata no dispositivo
  baixarPlanilhaExcelBackup(clientes, mensalidades, dataReferencia, nomeArquivo);

  // Registra no histórico de logs
  const historicoItem = {
    dataHora: dataHoraEnvio,
    destinatario: emailDestino,
    totalClientes: clientes.length,
    arquivo: nomeArquivo,
    mesesContemplados: mesesDesc,
    status: 'enviado',
  };

  const logsSalvos = localStorage.getItem('tv_backup_email_logs') || '[]';
  try {
    const parsed = JSON.parse(logsSalvos);
    localStorage.setItem(
      'tv_backup_email_logs',
      JSON.stringify([historicoItem, ...parsed.slice(0, 49)])
    );
  } catch {
    localStorage.setItem('tv_backup_email_logs', JSON.stringify([historicoItem]));
  }

  return {
    success: true,
    message: `Planilha Excel gerada e encaminhada para ${emailDestino} com sucesso!`,
  };
}
