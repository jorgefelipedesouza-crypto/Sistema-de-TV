import { Cliente, ServicoTecnico, TipoServicoTecnico } from '@/types';
import {
  formatarDataReciboBR,
  formatarEnderecoCompletoCliente,
} from '@/utils/reciboUtils';

export interface OrdemServicoDados {
  numeroOS: string;
  servicoId: string;
  tipoServico: TipoServicoTecnico;
  tipoServicoDescricao: string;
  dataServico: string;
  tecnicoNome: string;
  tecnicoTelefone?: string;
  clienteNome: string;
  numeroContrato?: string;
  clienteTelefone?: string;
  enderecoCompleto: string;
  bloco?: string;
  planoTV?: string;
  pontosTV?: number;
  observacoes?: string;
  emitidoPor?: string;
}

export function obterDescricaoTipoServico(tipo: TipoServicoTecnico | string): string {
  switch (tipo) {
    case 'instalacao':
      return 'Instalação de TV';
    case 'ponto_adicional':
      return 'Ponto Adicional de TV';
    case 'reativacao':
      return 'Reativação Técnica de Sinal';
    case 'suporte_visita':
    case 'suporte_tecnico':
      return 'Visita / Suporte Técnico de TV';
    case 'outro':
      return 'Outros Serviços Técnicos';
    default:
      return 'Serviço Técnico de TV';
  }
}

export function criarOrdemServicoDeServico(
  servico: ServicoTecnico,
  cliente?: Cliente,
  emitidoPor?: string
): OrdemServicoDados {
  const digits = servico.id.replace(/\D/g, '');
  const sufixo = digits ? digits.slice(-6) : servico.id.slice(-6).toUpperCase();

  return {
    numeroOS: `OS-${sufixo}`,
    servicoId: servico.id,
    tipoServico: servico.tipoServico,
    tipoServicoDescricao:
      servico.tipoServicoDescricao || obterDescricaoTipoServico(servico.tipoServico),
    dataServico: servico.dataServico,
    tecnicoNome: servico.tecnicoNome,
    tecnicoTelefone: servico.tecnicoTelefone,
    clienteNome: cliente?.nome || servico.clienteNome || 'Não informado',
    numeroContrato: cliente?.numeroContrato || servico.numeroContrato,
    clienteTelefone: cliente?.telefone,
    enderecoCompleto: cliente
      ? formatarEnderecoCompletoCliente(cliente)
      : 'Endereço não vinculado — confirmar com o atendimento',
    bloco: cliente?.bloco,
    planoTV: cliente?.planoTV,
    pontosTV: cliente?.pontosTV,
    observacoes: servico.observacoes,
    emitidoPor,
  };
}

export function gerarTextoOrdemServicoWhatsApp(dados: OrdemServicoDados): string {
  const dataFormatada = formatarDataReciboBR(dados.dataServico);
  const linhas = [
    `*ORDEM DE SERVIÇO — ${dados.numeroOS}*`,
    '--------------------------------',
    `🔧 *Serviço:* ${dados.tipoServicoDescricao}`,
    `📅 *Data:* ${dataFormatada}`,
    `👷 *Técnico:* ${dados.tecnicoNome}`,
    '--------------------------------',
    `👤 *Cliente:* ${dados.clienteNome}`,
    dados.numeroContrato ? `📄 *Contrato:* ${dados.numeroContrato}` : '',
    dados.clienteTelefone ? `📞 *Telefone do Cliente:* ${dados.clienteTelefone}` : '',
    dados.planoTV
      ? `📺 *Plano:* ${dados.planoTV}${dados.pontosTV ? ` (${dados.pontosTV} ponto${dados.pontosTV > 1 ? 's' : ''})` : ''}`
      : '',
    `📍 *Endereço:* ${dados.enderecoCompleto}`,
    dados.bloco ? `🏢 *Bloco:* ${dados.bloco}` : '',
    dados.observacoes
      ? `📝 *Observações / O que fazer:* ${dados.observacoes}`
      : '📝 *Observações:* Seguir procedimento padrão do atendimento.',
    '--------------------------------',
    dados.emitidoPor ? `Emitido por: ${dados.emitidoPor}` : 'Favor confirmar após a conclusão do atendimento.',
  ];

  return linhas.filter(Boolean).join('\n');
}
