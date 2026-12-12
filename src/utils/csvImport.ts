import { formatarTitleCase, removerAcentos } from './clienteValidation';

export interface MesColunaCSV {
  mes: number;
  ano: number;
  referencia: string; // MM/YYYY
  nomeMesCurto: string; // Mar, Abr, Mai...
  nomeMesLongo: string; // Março, Abril, Maio...
  tituloColuna: string; // Ex: Pagamento 03/2026 (Mar)
}

const NOMES_MESES_CURTOS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const NOMES_MESES_LONGOS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const MAPA_MESES_PT: Record<string, number> = {
  jan: 1,
  janeiro: 1,
  fev: 2,
  fevereiro: 2,
  mar: 3,
  marco: 3,
  abr: 4,
  abril: 4,
  mai: 5,
  maio: 5,
  jun: 6,
  junho: 6,
  jul: 7,
  julho: 7,
  ago: 8,
  agosto: 8,
  set: 9,
  setembro: 9,
  out: 10,
  outubro: 10,
  nov: 11,
  novembro: 11,
  dez: 12,
  dezembro: 12,
};

/**
 * Gera a lista de meses a partir de Março de 2026 até o mês atual.
 */
export function gerarMesesPagamentoCSV(dataReferencia: Date = new Date()): MesColunaCSV[] {
  const anoAtual = dataReferencia.getFullYear();
  const mesAtual = dataReferencia.getMonth() + 1; // 1..12

  // Garante que comece em Março/2026 e vá pelo menos até o mês atual (ou 03/2026 se relógio for anterior)
  const fimAno = anoAtual > 2026 || (anoAtual === 2026 && mesAtual >= 3) ? anoAtual : 2026;
  const fimMes = anoAtual > 2026 || (anoAtual === 2026 && mesAtual >= 3) ? mesAtual : 3;

  const lista: MesColunaCSV[] = [];
  let curAno = 2026;
  let curMes = 3;

  while (curAno < fimAno || (curAno === fimAno && curMes <= fimMes)) {
    const mm = String(curMes).padStart(2, '0');
    const nomeMesCurto = NOMES_MESES_CURTOS[curMes - 1];
    const nomeMesLongo = NOMES_MESES_LONGOS[curMes - 1];
    const referencia = `${mm}/${curAno}`;

    lista.push({
      mes: curMes,
      ano: curAno,
      referencia,
      nomeMesCurto,
      nomeMesLongo,
      tituloColuna: `Pagamento ${referencia} (${nomeMesCurto})`,
    });

    curMes++;
    if (curMes > 12) {
      curMes = 1;
      curAno++;
    }
  }

  return lista;
}

/**
 * Gera o conteúdo do modelo CSV de importação de assinantes com:
 * Nome, Telefone, Endereço, Número, Complemento, Bairro, Bloco, Vencimento, Plano, Valor da Mensalidade,
 * Data da Instalação e datas de pagamento de cada mês a partir de Março de 2026.
 */
export function gerarModeloCSVClientes(dataReferencia: Date = new Date()): string {
  const meses = gerarMesesPagamentoCSV(dataReferencia);
  const cabecalhoFixo = [
    'Nome',
    'Telefone',
    'Endereço',
    'Número',
    'Complemento',
    'Bairro',
    'Bloco',
    'Vencimento',
    'Plano',
    'Valor da Mensalidade',
    'Data da Instalação',
  ];
  const cabecalhoCompleto = [...cabecalhoFixo, ...meses.map((m) => m.tituloColuna)].join(';');

  const pad = (n: number) => String(n).padStart(2, '0');
  const formatarDataMes = (ano: number, mes: number, dia: number) => {
    const ultimoDia = new Date(ano, mes, 0).getDate();
    const diaReal = Math.min(dia, ultimoDia);
    return `${pad(diaReal)}/${pad(mes)}/${ano}`;
  };

  // Exemplo 1: Instalado em 05/03/2026, vencimento dia 10, pagou todos até o penúltimo mês, último mês em aberto
  const pgtosLinha1 = meses.map((m, idx) => {
    if (idx === meses.length - 1 && meses.length > 1) return '';
    return formatarDataMes(m.ano, m.mes, 10);
  });
  const linha1 = [
    'Lucas Nogueira Albuquerque',
    '(21) 98711-2233',
    'Rua Das Flores',
    '145',
    'Casa 2',
    'Haiva',
    'HAIVA',
    '10',
    'Mensal',
    '120,00',
    '05/03/2026',
    ...pgtosLinha1,
  ].join(';');

  // Exemplo 2: Instalado em 04/05/2026 (Mar/Abr anteriores em branco), vencimento dia 15, com meses em aberto
  const pgtosLinha2 = meses.map((m, idx) => {
    if (m.ano === 2026 && m.mes < 5) return '';
    if (idx === meses.length - 1 || idx === meses.length - 3) return '';
    return formatarDataMes(m.ano, m.mes, 15);
  });
  const linha2 = [
    'Ana Paula Silveira',
    '(21) 99122-3344',
    'Estrada De Adrianopolis',
    '820',
    '',
    'Adrianopolis',
    'ADRIANOPOLIS',
    '15',
    'Mensal',
    '150,00',
    '04/05/2026',
    ...pgtosLinha2,
  ].join(';');

  // Exemplo 3: Instalado em 02/03/2026, vencimento dia 20, todos os meses pagos
  const pgtosLinha3 = meses.map((m) => formatarDataMes(m.ano, m.mes, 20));
  const linha3 = [
    'Rodrigo Menezes Barreto',
    '(21) 98844-5566',
    'Rua Jose Maria',
    '32',
    'Fundos',
    'Papelandia',
    'PAPELANDIA',
    '20',
    'Mensal',
    '120,00',
    '02/03/2026',
    ...pgtosLinha3,
  ].join(';');

  return [cabecalhoCompleto, linha1, linha2, linha3].join('\n');
}

/**
 * Faz o parse de uma linha CSV respeitando aspas duplas e separador escolhido.
 */
export function parseLinhaCSV(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Detecta o separador predominante da planilha (;, , ou tab).
 */
export function detectarSeparadorCSV(headerLine: string): string {
  const countSemi = (headerLine.match(/;/g) || []).length;
  const countComma = (headerLine.match(/,/g) || []).length;
  const countTab = (headerLine.match(/\t/g) || []).length;

  if (countSemi >= countComma && countSemi >= countTab && countSemi > 0) return ';';
  if (countTab > countSemi && countTab > countComma) return '\t';
  if (countComma > 0) return ',';
  return ';';
}

/**
 * Normaliza uma data vinda da planilha (DD/MM/AAAA, DD/MM/AA, AAAA-MM-DD, DD-MM-AAAA) para YYYY-MM-DD.
 * Retorna '' caso esteja vazia ou inválida.
 */
export function parseDataPlanilhaIso(valor?: string): string {
  if (!valor) return '';
  const limpa = valor.trim();
  if (!limpa) return '';

  // YYYY-MM-DD ou YYYY/MM/DD
  const matchIso = limpa.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (matchIso) {
    const ano = parseInt(matchIso[1], 10);
    const mes = parseInt(matchIso[2], 10);
    const dia = parseInt(matchIso[3], 10);
    if (isDataCalendarioValida(ano, mes, dia)) {
      return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    }
    return '';
  }

  // DD/MM/YYYY ou DD-MM-YYYY ou DD/MM/YY
  const matchBr = limpa.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (matchBr) {
    const dia = parseInt(matchBr[1], 10);
    const mes = parseInt(matchBr[2], 10);
    let ano = parseInt(matchBr[3], 10);
    if (ano < 100) {
      ano += 2000;
    }
    if (isDataCalendarioValida(ano, mes, dia)) {
      return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    }
    return '';
  }

  return '';
}

function isDataCalendarioValida(ano: number, mes: number, dia: number): boolean {
  if (ano < 1990 || ano > 2100 || mes < 1 || mes > 12 || dia < 1) return false;
  const ultimoDia = new Date(ano, mes, 0).getDate();
  return dia <= ultimoDia;
}

/**
 * Extrai o dia de vencimento (1..31) a partir de "10", "Dia 10", "10/03/2026" ou "2026-03-10".
 */
export function parseDiaVencimentoCSV(valor?: string): number {
  if (!valor) return 10;
  const limpa = valor.trim();
  if (!limpa) return 10;

  const iso = parseDataPlanilhaIso(limpa);
  if (iso) {
    const dia = parseInt(iso.split('-')[2], 10);
    if (dia >= 1 && dia <= 31) return dia;
  }

  const num = parseInt(limpa.replace(/\D/g, ''), 10);
  if (!isNaN(num) && num >= 1 && num <= 31) {
    return num;
  }
  return 10;
}

/**
 * Interpreta a coluna "Plano" (ex: "Mensal - R$ 120,00", "120,00", "Plano Familia - 159.90", "Mensal")
 * retornando o nome do plano e o valor mensal.
 */
export function parsePlanoCSV(
  rawPlano?: string,
  rawValorFallback?: string
): { planoTV: string; valorMensal: number } {
  const texto = (rawPlano || '').trim();

  const parseMoedaStr = (str?: string): number | null => {
    if (!str) return null;
    let s = str.replace(/R\$/gi, '').trim();
    if (!s) return null;
    if (s.includes(',') && s.includes('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (s.includes(',')) {
      s = s.replace(',', '.');
    }
    const n = parseFloat(s);
    return !isNaN(n) && n > 0 ? Number(n.toFixed(2)) : null;
  };

  const valorFallback = parseMoedaStr(rawValorFallback);

  if (!texto) {
    return {
      planoTV: 'Mensal',
      valorMensal: valorFallback ?? 120,
    };
  }

  // Procura valor explícito com R$, ou valor decimal (120,00 / 120.00), ou número final após separador
  let valorEncontrado: number | null = null;
  let trechoRemovido = '';

  const matchRS = texto.match(/R\$\s*(\d+(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:\.\d{1,2})?)/i);
  if (matchRS) {
    valorEncontrado = parseMoedaStr(matchRS[1]);
    trechoRemovido = matchRS[0];
  } else {
    const matchDec = texto.match(/(\d+(?:\.\d{3})*,\d{1,2}|\d+\.\d{1,2})(?!.*\d)/);
    if (matchDec) {
      valorEncontrado = parseMoedaStr(matchDec[1]);
      trechoRemovido = matchDec[0];
    } else {
      const matchFinal = texto.match(/(?:^|\s|[-:])(\d{2,5})\s*$/);
      if (matchFinal) {
        valorEncontrado = parseMoedaStr(matchFinal[1]);
        trechoRemovido = matchFinal[1];
      }
    }
  }

  let nomePlano = texto;
  if (trechoRemovido) {
    nomePlano = texto
      .replace(trechoRemovido, '')
      .replace(/[-:|/]+\s*$/g, '')
      .replace(/^\s*[-:|/]+/g, '')
      .trim();
  }

  const planoFinal = nomePlano ? formatarTitleCase(nomePlano) : 'Mensal';
  const valorFinal = valorFallback ?? valorEncontrado ?? 120;

  return {
    planoTV: planoFinal,
    valorMensal: valorFinal,
  };
}

/**
 * Identifica se um cabeçalho de coluna representa um mês/ano de pagamento a partir de Março/2026.
 * Suporta formatos como:
 * - "Pagamento 03/2026 (Mar)"
 * - "03/2026" ou "3/2026" ou "03-2026" ou "2026-03"
 * - "Março/2026", "Pgto Mar/2026", "Pagamento Abril 2026"
 */
export function extrairMesAnoCabecalhoCSV(
  header: string
): { mes: number; ano: number; referencia: string } | null {
  const norm = removerAcentos(header || '').toLowerCase().trim();
  if (!norm) return null;

  // Ignora colunas de cadastro que não são meses de pagamento
  if (
    norm.includes('instalacao') ||
    norm === 'vencimento' ||
    norm === 'dia vencimento' ||
    norm === 'data'
  ) {
    return null;
  }

  let mes: number | null = null;
  let ano: number | null = null;

  // 1. Padrão MM/YYYY ou MM-YYYY ou MM.YYYY
  const matchMesAno = norm.match(/(?:^|\D)(0?[1-9]|1[0-2])\s*[-/.]\s*(20\d{2})(?:\D|$)/);
  if (matchMesAno) {
    mes = parseInt(matchMesAno[1], 10);
    ano = parseInt(matchMesAno[2], 10);
  }

  // 2. Padrão YYYY-MM ou YYYY/MM
  if (!mes || !ano) {
    const matchAnoMes = norm.match(/(?:^|\D)(20\d{2})\s*[-/.]\s*(0?[1-9]|1[0-2])(?:\D|$)/);
    if (matchAnoMes) {
      ano = parseInt(matchAnoMes[1], 10);
      mes = parseInt(matchAnoMes[2], 10);
    }
  }

  // 3. Padrão nome do mês em português + ano 20XX (ex: "marco/2026", "pgto abr 2026")
  if (!mes || !ano) {
    const matchAno = norm.match(/(20\d{2})/);
    if (matchAno) {
      const anoNum = parseInt(matchAno[1], 10);
      const tokens = norm.split(/[^a-z]+/).filter(Boolean);
      for (const tok of tokens) {
        if (MAPA_MESES_PT[tok]) {
          mes = MAPA_MESES_PT[tok];
          ano = anoNum;
          break;
        }
      }
    }
  }

  if (!mes || !ano) return null;

  // Somente a partir de Março/2026
  if (ano < 2026 || (ano === 2026 && mes < 3)) {
    return null;
  }

  return {
    mes,
    ano,
    referencia: `${String(mes).padStart(2, '0')}/${ano}`,
  };
}
