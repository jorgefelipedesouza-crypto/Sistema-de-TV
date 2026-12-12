import { Cliente, Mensalidade } from '@/types';

export interface ReciboPagamentoDados {
  id?: string;
  numeroContrato?: string;
  clienteNome: string;
  clienteTelefone?: string;
  documento?: string;
  enderecoCompleto: string;
  referencia: string;
  dataPagamento: string;
  dataVencimento: string;
  diaVencimentoCliente?: number;
  valorPago: number;
  formaPagamento?: string;
  endToEndId?: string;
  planoTV?: string;
  observacao?: string;
}

export function formatarDataReciboBR(dataStr?: string): string {
  if (!dataStr) return '—';
  const limpa = dataStr.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(limpa)) {
    const [ano, mes, dia] = limpa.slice(0, 10).split('-');
    return `${dia}/${mes}/${ano}`;
  }
  return limpa;
}

export function formatarBRLRecibo(val: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(val) || 0);
}

export function formatarEnderecoCompletoCliente(cliente?: Cliente): string {
  if (!cliente) return 'Endereço de instalação não informado';

  const partes: string[] = [];

  if (cliente.logradouro?.trim()) {
    let rua = cliente.logradouro.trim();
    if (cliente.numero?.trim()) {
      rua += `, nº ${cliente.numero.trim()}`;
    }
    partes.push(rua);
  } else if (cliente.endereco?.trim()) {
    partes.push(cliente.endereco.trim());
  }

  const baseLower = partes.join(' ').toLowerCase();

  if (cliente.bloco?.trim()) {
    const blocoTxt = cliente.bloco.trim();
    if (!baseLower.includes(blocoTxt.toLowerCase())) {
      partes.push(blocoTxt.toLowerCase().includes('bloco') ? blocoTxt : `Bloco ${blocoTxt}`);
    }
  }

  if (cliente.complemento?.trim()) {
    const comp = cliente.complemento.trim();
    if (!partes.join(' ').toLowerCase().includes(comp.toLowerCase())) {
      partes.push(comp);
    }
  }

  if (cliente.bairro?.trim()) {
    const bairro = cliente.bairro.trim();
    if (!partes.join(' ').toLowerCase().includes(bairro.toLowerCase())) {
      partes.push(bairro);
    }
  }

  if (cliente.cidade?.trim() || cliente.estado?.trim()) {
    const cidade = cliente.cidade?.trim() || '';
    const estado = cliente.estado?.trim() || '';
    const cidadeUf = cidade && estado ? `${cidade} - ${estado}` : cidade || estado;
    if (cidadeUf && (!cidade || !partes.join(' ').toLowerCase().includes(cidade.toLowerCase()))) {
      partes.push(cidadeUf);
    }
  }

  if (cliente.cep?.trim()) {
    const cep = cliente.cep.trim();
    if (!partes.join(' ').toLowerCase().includes(cep.toLowerCase())) {
      partes.push(`CEP: ${cep}`);
    }
  }

  const resultado = partes.filter(Boolean).join(', ');
  return resultado || 'Endereço de instalação não informado';
}

export function criarReciboDeMensalidade(
  mensalidade: Mensalidade,
  cliente?: Cliente,
  override?: Partial<ReciboPagamentoDados>
): ReciboPagamentoDados {
  const hojeIso = new Date().toISOString().split('T')[0];

  return {
    id: mensalidade.pagamentoId || mensalidade.id,
    numeroContrato: cliente?.numeroContrato || mensalidade.numeroContrato,
    clienteNome: cliente?.nome || mensalidade.clienteNome,
    clienteTelefone: cliente?.telefone || '',
    documento: cliente?.documento,
    enderecoCompleto: formatarEnderecoCompletoCliente(cliente),
    referencia: mensalidade.referencia,
    dataPagamento: override?.dataPagamento || mensalidade.dataPagamento || hojeIso,
    dataVencimento: mensalidade.vencimento,
    diaVencimentoCliente: cliente?.diaVencimento,
    valorPago: override?.valorPago ?? mensalidade.valorFinal,
    formaPagamento: override?.formaPagamento || mensalidade.formaPagamento || 'PIX',
    endToEndId: override?.endToEndId ?? mensalidade.endToEndId,
    planoTV: mensalidade.planoTV || cliente?.planoTV,
    observacao: override?.observacao ?? mensalidade.justificativa,
    ...override,
  };
}

export function gerarTextoReciboWhatsApp(dados: ReciboPagamentoDados): string {
  const vencimentoFormatado = formatarDataReciboBR(dados.dataVencimento);
  const diaVencTxt = dados.diaVencimentoCliente
    ? ` (Vencimento do cliente: dia ${String(dados.diaVencimentoCliente).padStart(2, '0')})`
    : '';

  const linhas = [
    '*RECIBO DE PAGAMENTO*',
    '--------------------------------',
    `👤 *Cliente:* ${dados.clienteNome}`,
    dados.numeroContrato ? `📄 *Contrato:* ${dados.numeroContrato}` : '',
    `🗓️ *Mês de Referência:* ${dados.referencia}`,
    `📅 *Vencimento:* ${vencimentoFormatado}${diaVencTxt}`,
    `✅ *Data do Pagamento:* ${formatarDataReciboBR(dados.dataPagamento)}`,
    `💰 *Valor Pago:* ${formatarBRLRecibo(dados.valorPago)}`,
    `💳 *Forma de Pagamento:* ${dados.formaPagamento || 'PIX'}`,
    dados.endToEndId ? `🔑 *ID Pix (EndToEnd):* ${dados.endToEndId}` : '',
    `📍 *Endereço da Instalação:* ${dados.enderecoCompleto}`,
    dados.observacao ? `📝 *Obs.:* ${dados.observacao}` : '',
    '--------------------------------',
    'Pagamento confirmado com sucesso! Obrigado pela preferência.',
  ];

  return linhas.filter(Boolean).join('\n');
}

export function normalizarTelefoneWhatsApp(telefone: string): string {
  const digits = telefone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  return `55${digits}`;
}
