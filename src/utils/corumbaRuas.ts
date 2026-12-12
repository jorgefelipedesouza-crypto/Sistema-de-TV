import { removerAcentos } from './clienteValidation';

export const BLOCOS_CORUMBA = [
  'CORUMBA 1',
  'CORUMBA 2',
  'CORUMBA 3',
  'CORUMBA 4',
  'CORUMBA 5',
  'CORUMBA 6',
  'CORUMBA 7',
] as const;

export type BlocoCorumba = (typeof BLOCOS_CORUMBA)[number];

export interface RuaCorumbaItem {
  id: string;
  rua: string;
  bloco: BlocoCorumba;
  custom?: boolean;
}

const RAW_RUAS_CORUMBA: Array<{ bloco: BlocoCorumba; ruas: string[] }> = [
  {
    bloco: 'CORUMBA 1',
    ruas: [
      'Rua Irmã Brandina',
      'Rua Primeiro de Setembro',
      'Rua Miguel Pereira Lima',
      'Rua Felisbela da Silveira',
      'Rua Wladmir Vila França da Silveira',
      'Rua Luciene Vila França da Silveira',
      'Rua Silveira',
      'Rua Estrela',
      'Rua Jose Roberto Vila França da Silveira',
      'Rua 30 de Maio',
      'Rua Galaxie',
      'Rua 12 de Dezembro',
      'Rua 7 de Junho',
      'Rua 15 de Setembro',
      'Rua Zuleide',
      'Rua Domingos Cunha',
      'Rua Vander',
      'Rua Clarice Cunha',
      'Rua Lamedo',
      'Rua Cunha',
      'Rua Rogerio Cunha',
      'Rua Antonio Cunha',
      'Rua Marcos Carvalho Duarte',
      'Rua Domingos Cunha Filho',
      'Rua Espanha',
      'Rua França',
    ],
  },
  {
    bloco: 'CORUMBA 2',
    ruas: [
      'Rua Santa Rita',
      'Avenida Eduardo Pacheco Vilena',
      'Rua Ernesto Regatiere',
    ],
  },
  {
    bloco: 'CORUMBA 3',
    ruas: [
      'Rua Fuscão',
      'Rua Chevette',
      'Rua Camaro',
      'Rua Opala',
      'Rua Corcel',
      'Rua Rural',
      'Rua Kombi',
      'Rua Um',
      'Rua Dois',
      'Rua Três',
      'Rua Quatro',
      'Rua Cinco',
      'Rua Seis',
      'Rua Walter Santos',
      'Rua Carlos Alberto dos Santos',
      'Rua Selma Santos',
      'Rua Caminho Existente',
    ],
  },
  {
    bloco: 'CORUMBA 4',
    ruas: [
      'Rua Armando Ribeiro',
      'Rua Emilia Diniz',
      'Rua Emilia Martins',
      'Rua Jorge Ribeiro',
      'Rua Clarice Martins',
      'Estrada São José',
      'Rua das Camélias',
      'Rua das Rosas',
      'Rua Margaridas',
      'Rua Tulipas',
      'Rua dos Lírios',
      'Rua Orquídeas',
      'Rua das Açucenas',
      'Rua Belmiro Pacifico',
      'Travessa Nazaré',
      'Rua Zuleica Candida',
      'Rua União Pacifico',
      'Rua Marcelo Pacifico',
      'Rua Naegele Alves',
      'Rua Nakaifa Alves',
      'Rua Gilson Filho',
      'Rua Judite Corrêa',
    ],
  },
  {
    bloco: 'CORUMBA 5',
    ruas: [
      'Rua Gimenes',
      'Rua Édna Medeiros',
      'Rua Terezinha Lima',
      'Rua Agostinho',
      'Rua Thomas Schwertner',
      'Rua Frederico César Schwertner',
      'Rua Maria Lucia Schwertner',
      'Rua Antonio Loss',
      'Rua Anunciata Guidone',
      'Rua Érick Regis',
      'Rua Agenor Régis',
    ],
  },
  {
    bloco: 'CORUMBA 6',
    ruas: [
      'Rua Luiz Rodolfo Vilena',
      'Rua João Dalas Bernardi',
      'Rua Eliane Azevedo',
      'Rua Gilberto Regis',
      'Rua Rafael Trocoli',
    ],
  },
  {
    bloco: 'CORUMBA 7',
    ruas: [
      'Rua Atilio Vago',
      'Rua Maria Quitéria',
      'Rua Fagundes Varela',
      'Rua Dom Jorge Scarso',
      'Rua Jacomelote',
      'Rua Jose Regatiere Filho',
      'Rua Jose Regatiere',
      'Rua Manuel Batista',
      'Rua Adelina Pandine',
      'Travessa Cotagipe',
      'Rua Valdemar Vago',
      'Rua Belina',
      'Rua Ana Pacifica',
      'Rua Brasilia',
      'Rua Josemar Batista',
      'Rua Mato Grosso',
    ],
  },
];

export const RUAS_CORUMBA_PADRAO: RuaCorumbaItem[] = RAW_RUAS_CORUMBA.flatMap((grupo) =>
  grupo.ruas.map((rua, idx) => ({
    id: `padrao_${grupo.bloco.replace(/\s+/g, '_').toLowerCase()}_${idx + 1}`,
    rua,
    bloco: grupo.bloco,
    custom: false,
  }))
);

export function isBlocoCorumba(bloco?: string): boolean {
  if (!bloco) return false;
  return removerAcentos(bloco).toLowerCase().trim().startsWith('corumba');
}

export function normalizarNomeRua(texto?: string): string {
  if (!texto) return '';
  let s = removerAcentos(texto).toLowerCase().trim();
  s = s.replace(/[.,;]+/g, ' ').replace(/\s+/g, ' ').trim();
  s = s
    .replace(/^r\s+/i, 'rua ')
    .replace(/^av\s+/i, 'avenida ')
    .replace(/^tv\s+/i, 'travessa ')
    .replace(/^trav\s+/i, 'travessa ')
    .replace(/^est\s+/i, 'estrada ')
    .replace(/^estr\s+/i, 'estrada ');
  return s.replace(/\s+/g, ' ').trim();
}

export function extrairNomeBaseRua(normRua: string): string {
  return normRua
    .replace(/^(rua|avenida|travessa|estrada|alameda|praca|beco|largo|rodovia|caminho)\s+/, '')
    .trim();
}

function extrairSomenteLogradouroDeEndereco(texto: string): string {
  const antesVirgula = texto.split(',')[0] || texto;
  const antesTraco = antesVirgula.split(' - ')[0] || antesVirgula;
  // Remove sufixos como "nº 120", "num 45" no final se houver
  return antesTraco.replace(/\s+(?:n[º°o]?|num|numero)\s*\d+[a-z]?$/i, '').trim();
}

/**
 * Busca a rua exata na base do Corumbá (padrão + cadastradas pelo usuário).
 * Aceita com ou sem tipo de via (Rua/Av/Travessa/Estrada), sem acentos e ignora maiúsculas/minúsculas.
 */
export function buscarRuaCorumba(
  textoLogradouro: string,
  todasRuas: RuaCorumbaItem[]
): RuaCorumbaItem | null {
  if (!textoLogradouro || !textoLogradouro.trim()) return null;

  const candidatos = [textoLogradouro.trim()];
  const soLogradouro = extrairSomenteLogradouroDeEndereco(textoLogradouro);
  if (soLogradouro && soLogradouro !== candidatos[0]) {
    candidatos.push(soLogradouro);
  }

  for (const cand of candidatos) {
    const normInput = normalizarNomeRua(cand);
    if (!normInput || normInput.length < 2) continue;

    // 1. Match completo exato (ex: "rua santa rita" === "rua santa rita")
    const exataCompleta = todasRuas.find((item) => normalizarNomeRua(item.rua) === normInput);
    if (exataCompleta) return exataCompleta;

    // 2. Match exato pelo nome base sem o prefixo de tipo de via (ex: "santa rita" === "santa rita")
    const baseInput = extrairNomeBaseRua(normInput);
    if (baseInput.length >= 2) {
      const exataBase = todasRuas.find(
        (item) => extrairNomeBaseRua(normalizarNomeRua(item.rua)) === baseInput
      );
      if (exataBase) return exataBase;
    }

    // 3. Compatibilidade com abreviações específicas das planilhas
    if (baseInput.startsWith('dom jorge scars')) {
      const domJorge = todasRuas.find((item) =>
        normalizarNomeRua(item.rua).includes('dom jorge scars')
      );
      if (domJorge) return domJorge;
    }
    if (baseInput.startsWith('joao dalas bernard')) {
      const joaoDalas = todasRuas.find((item) =>
        normalizarNomeRua(item.rua).includes('joao dalas bernard')
      );
      if (joaoDalas) return joaoDalas;
    }
  }

  return null;
}

/**
 * Sugere ruas do Corumbá conforme o usuário digita no campo de endereço/logradouro.
 */
export function sugerirRuasCorumba(
  texto: string,
  todasRuas: RuaCorumbaItem[],
  blocoPreferido?: string,
  limite: number = 10
): RuaCorumbaItem[] {
  const norm = normalizarNomeRua(texto);
  const base = extrairNomeBaseRua(norm);

  let pool = todasRuas;
  if (blocoPreferido && isBlocoCorumba(blocoPreferido)) {
    const doBloco = todasRuas.filter((r) => r.bloco === blocoPreferido);
    if (!norm) {
      return doBloco.slice(0, limite);
    }
    // Se já digitou, prioriza o bloco selecionado mas ainda permite encontrar em outros blocos do Corumbá
    const outras = todasRuas.filter((r) => r.bloco !== blocoPreferido);
    pool = [...doBloco, ...outras];
  }

  if (!norm || (norm === 'rua' || norm === 'avenida' || norm === 'travessa' || norm === 'estrada')) {
    return [];
  }

  const termoBusca = base.length >= 2 ? base : norm;
  if (termoBusca.length < 2) return [];

  const exatasOuPrefixo: RuaCorumbaItem[] = [];
  const contem: RuaCorumbaItem[] = [];

  for (const item of pool) {
    const itemNorm = normalizarNomeRua(item.rua);
    const itemBase = extrairNomeBaseRua(itemNorm);
    if (
      itemNorm.startsWith(norm) ||
      itemBase.startsWith(termoBusca)
    ) {
      exatasOuPrefixo.push(item);
    } else if (itemNorm.includes(termoBusca) || itemBase.includes(termoBusca)) {
      contem.push(item);
    }
  }

  return [...exatasOuPrefixo, ...contem].slice(0, limite);
}
