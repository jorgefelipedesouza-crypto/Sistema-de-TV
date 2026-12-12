import { Cliente, Mensalidade } from '@/types';

/**
 * Remove acentos e caracteres diacríticos de qualquer texto
 * Ex: "Nova Iguaçu" -> "Nova Iguacu", "João" -> "Joao"
 */
export function removerAcentos(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C');
}

/**
 * Formata um texto no padrão Title Case (Primeira letra maiúscula e o resto minúsculo em cada palavra)
 * e sem nenhum acento, atendendo à regra do sistema.
 * Ex: "joao silva" -> "Joao Silva", "rua das flores" -> "Rua Das Flores"
 */
export function formatarTitleCase(texto: string): string {
  if (!texto) return '';
  const semAcentos = removerAcentos(texto.trim());
  return semAcentos
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((palavra) => palavra.charAt(0).toUpperCase() + palavra.slice(1))
    .join(' ');
}

/**
 * Valida se o nome possui no mínimo nome e sobrenome
 */
export function validarNomeSobrenome(nome: string): boolean {
  if (!nome) return false;
  const partes = nome
    .trim()
    .split(/\s+/)
    .filter((p) => p.length >= 2);
  return partes.length >= 2;
}

/**
 * Formata telefone no padrão estrito (xx) xxxxx-xxxx ou (xx) xxxx-xxxx
 */
export function formatarMascaraTelefone(valor: string): string {
  if (!valor) return '';
  const digitos = valor.replace(/\D/g, '').slice(0, 11);
  if (digitos.length === 0) return '';
  if (digitos.length <= 2) return `(${digitos}`;
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7, 11)}`;
}

/**
 * Valida se o telefone possui DDD e no mínimo 10 dígitos
 */
export function validarTelefoneCompleto(telefone: string): boolean {
  const digitos = telefone.replace(/\D/g, '');
  return digitos.length >= 10 && digitos.length <= 11;
}

/**
 * Valida formato de e-mail básico
 */
export function validarEmail(email: string): boolean {
  if (!email) return false;
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.trim());
}

/**
 * Representação de um mês retroativo a ser preenchido
 */
export interface MesRetroativoItem {
  referencia: string; // MM/YYYY
  nomeMes: string;
  ano: number;
  mes: number;
  dataVencimento: string; // YYYY-MM-DD
  status: 'pago' | 'pendente';
  dataPagamento: string; // YYYY-MM-DD
}

/**
 * Verifica se a data de instalação é de um mês anterior à data atual
 * e gera a lista de meses desde a data de instalação até o mês atual
 */
export function calcularMesesRetroativos(
  dataInstalacaoStr: string,
  diaVencimentoNum: number = 10,
  dataReferencia: Date = new Date()
): MesRetroativoItem[] {
  if (!dataInstalacaoStr) return [];

  const [anoInst, mesInst, diaInst] = dataInstalacaoStr.split('-').map(Number);
  if (!anoInst || !mesInst) return [];

  const anoAtual = dataReferencia.getFullYear();
  const mesAtual = dataReferencia.getMonth() + 1; // 1-12

  // Se a instalação for no mesmo mês/ano ou posterior, não há meses retroativos anteriores
  const dataInstObj = new Date(anoInst, mesInst - 1, diaInst || 1);
  const dataHojePrimeiroDia = new Date(anoAtual, mesAtual - 1, 1);

  if (dataInstObj >= dataHojePrimeiroDia) {
    return [];
  }

  const lista: MesRetroativoItem[] = [];
  let curAno = anoInst;
  let curMes = mesInst;

  // Itera de mês de instalação até o mês anterior ao atual
  while (curAno < anoAtual || (curAno === anoAtual && curMes < mesAtual)) {
    const refStr = `${String(curMes).padStart(2, '0')}/${curAno}`;
    const dTemp = new Date(curAno, curMes - 1, 1);
    const nomeMes = dTemp.toLocaleDateString('pt-BR', { month: 'long' });

    // Calcula dia de vencimento com garantia do último dia do mês
    const ultimoDiaDoMes = new Date(curAno, curMes, 0).getDate();
    const diaVencReal = Math.min(diaVencimentoNum, ultimoDiaDoMes);
    const dataVencStr = `${curAno}-${String(curMes).padStart(2, '0')}-${String(diaVencReal).padStart(2, '0')}`;

    lista.push({
      referencia: refStr,
      nomeMes: formatarTitleCase(nomeMes),
      ano: curAno,
      mes: curMes,
      dataVencimento: dataVencStr,
      status: 'pago', // Por padrão, instalações antigas assumem pagas com data informada
      dataPagamento: dataVencStr, // Pré-preenchido com a data do vencimento para facilidade da atendente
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
 * Compara dois nomes ignorando acentos, maiúsculas/minúsculas e espaços extras
 */
export function nomesIguais(nomeA: string, nomeB: string): boolean {
  const cleanA = removerAcentos(nomeA).toLowerCase().replace(/\s+/g, ' ').trim();
  const cleanB = removerAcentos(nomeB).toLowerCase().replace(/\s+/g, ' ').trim();
  return cleanA.length > 0 && cleanA === cleanB;
}

/**
 * Compara endereços (logradouro e número) ignorando acentos e maiúsculas
 */
export function enderecosIguais(
  logradouroA: string,
  numeroA: string,
  logradouroB: string,
  numeroB: string
): boolean {
  const cleanLogA = removerAcentos(logradouroA).toLowerCase().replace(/\s+/g, ' ').trim();
  const cleanLogB = removerAcentos(logradouroB).toLowerCase().replace(/\s+/g, ' ').trim();
  const cleanNumA = numeroA.toLowerCase().replace(/\s+/g, ' ').trim();
  const cleanNumB = numeroB.toLowerCase().replace(/\s+/g, ' ').trim();

  return cleanLogA.length > 0 && cleanLogA === cleanLogB && cleanNumA === cleanNumB;
}

/**
 * Compara telefones apenas pelos dígitos numéricos
 */
export function telefonesIguais(telA: string, telB: string): boolean {
  const digA = telA.replace(/\D/g, '');
  const digB = telB.replace(/\D/g, '');
  return digA.length >= 10 && digA === digB;
}

/**
 * Compara e-mails ignorando maiúsculas e espaços
 */
export function emailsIguais(emailA: string, emailB: string): boolean {
  const cleanA = (emailA || '').trim().toLowerCase();
  const cleanB = (emailB || '').trim().toLowerCase();
  return cleanA.length > 0 && cleanA === cleanB;
}

/**
 * Gera um número de contrato aleatório seguindo o padrão numérico que inicia em 01
 * Exemplo: 014829, 019283 (padrão numérico iniciado em 01)
 */
export function gerarNumeroContrato(clientesExistentes: { numeroContrato?: string }[] = []): string {
  let contrato = '';
  let tentativas = 0;
  do {
    // 01 seguido de 4 dígitos aleatórios (1000 a 9999) gerando padrão numérico de 6 dígitos iniciado em 01
    const aleatorio = Math.floor(1000 + Math.random() * 9000);
    contrato = `01${aleatorio}`;
    tentativas++;
    if (tentativas >= 100) {
      contrato = `01${Math.floor(10000 + Math.random() * 90000)}`;
      break;
    }
  } while (
    tentativas < 100 &&
    clientesExistentes.some((c) => c && c.numeroContrato === contrato)
  );

  return contrato;
}

export interface InfoPrimeiraMensalidade {
  dataInicioFormatada: string;
  dataVencimentoFormatada: string;
  dataVencimentoIso: string;
  diasProporcionais: number;
  valorProporcional: number;
  referencia: string;
}

/**
 * Calcula o período e valor da primeira mensalidade proporcional:
 * Contado do dia da instalação até a data do vencimento escolhido pelo cliente.
 * Se o vencimento cair no mesmo dia da instalação (ou se o dia escolhido for igual),
 * o período é de 30 dias até o mesmo dia do mês seguinte.
 */
export function calcularPrimeiraMensalidadeProporcional(
  dataInstalacaoStr: string,
  diaVencimento: number,
  valorMensalidadePlano: number
): InfoPrimeiraMensalidade {
  const partes = (dataInstalacaoStr || new Date().toISOString().split('T')[0]).split('-');
  const anoInst = parseInt(partes[0], 10);
  const mesInst = parseInt(partes[1], 10); // 1 a 12
  const diaInst = parseInt(partes[2], 10);

  // Data da instalação
  const dataInst = new Date(anoInst, mesInst - 1, diaInst);

  // REGRA: O proporcional de dias é cobrado SEMPRE na mensalidade do mês seguinte na data de vencimento escolhida
  let anoVenc = anoInst;
  let mesVenc = mesInst; // No Date do JS, mesInst (1..12) representa exatamente o mês seguinte pois 0 é Janeiro!
  if (mesVenc > 11) {
    mesVenc = 0;
    anoVenc += 1;
  }

  const ultimoDiaMes = new Date(anoVenc, mesVenc + 1, 0).getDate();
  const diaRealVenc = Math.min(diaVencimento, ultimoDiaMes);
  const dataVenc = new Date(anoVenc, mesVenc, diaRealVenc);

  const diffTime = dataVenc.getTime() - dataInst.getTime();
  let diffDays = Math.max(1, Math.round(diffTime / (1000 * 60 * 60 * 24)));

  let valorProp = Math.round(((valorMensalidadePlano / 30) * diffDays) * 100) / 100;

  const pad = (n: number) => String(n).padStart(2, '0');
  const dataInicioFormatada = `${pad(diaInst)}/${pad(mesInst)}/${anoInst}`;
  const dataVencimentoFormatada = `${pad(diaRealVenc)}/${pad(mesVenc + 1)}/${anoVenc}`;
  const dataVencimentoIso = `${anoVenc}-${pad(mesVenc + 1)}-${pad(diaRealVenc)}`;
  const referencia = `${pad(mesVenc + 1)}/${anoVenc}`;

  return {
    dataInicioFormatada,
    dataVencimentoFormatada,
    dataVencimentoIso,
    diasProporcionais: diffDays,
    valorProporcional: valorProp,
    referencia,
  };
}
