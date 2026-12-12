export type UserRole = 'master' | 'admin' | 'financeiro' | 'operador';
export type UserSetor = 'Administrativo' | 'Financeiro';

export interface User {
  id: string;
  name: string;
  telefone: string; // Usado como Login para usuários da equipe
  cpf: string;
  email: string;
  senha?: string; // Senha do usuário
  role: UserRole;
  setor?: UserSetor; // 'Administrativo' ou 'Financeiro'
  cargo: string;
  active: boolean;
  isMaster?: boolean;
  dataCriacao?: string;
}

export type StatusSinalTV = 'ativo' | 'bloqueado' | 'desbloqueio_confianca' | 'cancelado';

export type TipoHistoricoCliente =
  | 'observacao'
  | 'mudanca_status'
  | 'troca_endereco'
  | 'troca_titularidade'
  | 'liquidacao_pix'
  | 'lembrete'
  | 'manutencao'
  | 'negociacao'
  | 'servico_tecnico'
  | 'outro';

export interface HistoricoClienteItem {
  id: string;
  clienteId: string;
  tipo: TipoHistoricoCliente;
  titulo: string;
  descricao: string;
  dataHora: string; // ISO ou DD/MM/AAAA HH:mm
  usuarioNome: string;
  motivo?: string; // Motivo informado pelo atendente
  observacao?: string; // Observação específica informada pelo atendente
  statusAnterior?: string;
  statusNovo?: string;
  enderecoAnterior?: string;
  enderecoNovo?: string;
  titularAnterior?: string;
  titularNovo?: string;
  documentoAnterior?: string;
  documentoNovo?: string;
}

export interface ManutencaoCliente {
  id: string;
  clienteId: string;
  clienteNome: string;
  numeroContrato?: string;
  motivo: string;
  dataHoraAbertura: string; // ISO string
  status: 'aberta' | 'em_andamento' | 'concluida' | 'cancelada';
  abertoPor: string; // Ex: jorgefelipedesouza@gmail.com
  endereco?: string;
  telefone?: string;
  diasAtrasoMomento?: number;
  valorDebitoMomento?: number;
}

export interface Cliente {
  id: string;
  numeroContrato: string; // Ex: 014829 (padrão numérico iniciando em 01)
  nome: string;
  documento: string; // CPF ou CNPJ
  tipoDocumento: 'CPF' | 'CNPJ';
  email: string;
  telefone: string;
  endereco: string;
  bloco?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade: string;
  estado: string;
  cep: string;
  
  // Dados específicos de TV por Assinatura
  planoTV: string; // Ex: "Combo TV Família HD + Esportes"
  valorMensalidadePlano: number;
  pontosTV: number; // Quantidade de telas/pontos (ex: 2)
  diaVencimento?: number; // Ex: 10
  statusSinal: StatusSinalTV;
  dataDesbloqueioConfianca?: string;
  dataInstalacao: string;
  dataAlteracaoStatus?: string; // Data do evento quando alterado para ativo, cortado ou cancelado
  motivoStatus?: string; // Motivo específico do status (ex: Inadimplência, Irregularidades técnicas, Fraude, A pedido do cliente, etc.)
  observacaoStatus?: string; // Observação registrada no status pelo atendente

  status: 'adimplente' | 'atrasado' | 'inativo';
  totalAberto: number;
  totalPago: number;
  dataCadastro: string;
  observacoes?: string;
  historico?: HistoricoClienteItem[];
  manutencoes?: ManutencaoCliente[];
}

export type StatusMensalidade = 'pendente' | 'pago' | 'atrasado' | 'cancelado';

export interface Mensalidade {
  id: string;
  clienteId: string;
  clienteNome: string;
  numeroContrato: string;
  planoTV: string;
  referencia: string; // ex: 10/2026
  valorOriginal: number;
  valorFinal: number;
  vencimento: string;
  dataPagamento?: string;
  status: StatusMensalidade;
  formaPagamento?: 'PIX' | 'Boleto' | 'Cartao' | 'Dinheiro' | 'Transferencia' | 'Isento';
  recebedorId?: string;
  recebedorNome?: string;
  codigoBarras?: string;
  linhaDigitavel?: string;
  jurosMulta?: number;
  statusSinalVinculado?: StatusSinalTV;

  // Campos de Baixa, Desconto, Isenção e Auditoria
  endToEndId?: string;
  instituicaoFinanceira?: string;
  dataHoraRegistro?: string;
  dataHoraRecebimento?: string;
  usuarioResponsavel?: string;
  confirmadoExtrato?: boolean;
  descontoAplicado?: number;
  isencao?: boolean;
  justificativa?: string;
  diferencaAplicadaProxima?: number;
  diferencaOrigem?: string;
  pagamentoId?: string;
}

export interface RegistroPagamento {
  id: string;
  mensalidadeId: string;
  clienteId: string;
  clienteNome: string;
  numeroContrato: string;
  referencia: string;
  formaPagamento: 'PIX' | 'Boleto' | 'Cartao' | 'Dinheiro' | 'Transferencia' | 'Isento';
  valorOriginal: number;
  valorRecebido: number;
  dataPagamento: string; // YYYY-MM-DD
  dataHoraRecebimento: string;
  dataHoraRegistro: string;
  descontoConcedido?: number;
  isencaoConcedida?: boolean;
  justificativa?: string;
  diferencaProximaMensalidade?: number;

  // Pagamentos e Auditoria
  endToEndId?: string;
  instituicaoFinanceira?: string;
  usuarioResponsavel: string;
  usuarioEmail?: string;
  confirmadoExtratoBradesco?: boolean;
  observacoes?: string;
}

export interface Recebedor {
  id: string;
  nome: string;
  banco: string;
  tipoConta: 'corrente' | 'pagamento';
  agencia: string;
  conta: string;
  chavePix: string;
  tipoPix: 'CPF' | 'CNPJ' | 'Email' | 'Telefone' | 'Aleatoria';
  ativo: boolean;
  saldoEstimado: number;
  padrao: boolean;
}

export type TipoServicoTecnico = 'instalacao' | 'reativacao' | 'ponto_adicional' | 'suporte_visita' | 'outro';

export interface ServicoTecnico {
  id: string;
  tecnicoNome: string;
  tecnicoTelefone?: string;
  clienteId?: string;
  clienteNome: string;
  numeroContrato?: string;
  tipoServico: TipoServicoTecnico;
  tipoServicoDescricao: string;
  dataServico: string; // YYYY-MM-DD
  observacoes?: string;
  // Campos legados mantidos apenas como opcionais para compatibilidade interna
  valorComissao?: number;
  status?: 'pendente' | 'pago' | string;
  dataPagamentoComissao?: string;
}

export type ServicoComissao = ServicoTecnico;

export interface AuditoriaLog {
  id: string;
  dataHora: string;
  usuarioNome: string;
  usuarioEmail: string;
  acao: string;
  modulo: 'Clientes' | 'Mensalidades' | 'Recebedores' | 'Usuarios' | 'Importacao' | 'Sistema' | 'Sinal_TV' | 'Seguranca';
  detalhes: string;
}

export type TipoEventoAgenda =
  | 'entrar_em_contato'
  | 'confirmar_manutencao'
  | 'pagamento_prometido'
  | 'visita_tecnica'
  | 'outro';

export type StatusLembrete = 'pendente' | 'realizado' | 'reagendado' | 'cancelado';

export interface LembreteAgenda {
  id: string;
  clienteId: string;
  clienteNome: string;
  numeroContrato: string;
  telefone?: string;
  dataAgendada: string; // YYYY-MM-DD
  horaAgendada?: string; // HH:mm
  tipoEvento: TipoEventoAgenda;
  tipoEventoRotulo: string; // Ex: 'Entrar em contato', 'Confirmar manutenção', etc.
  descricao: string;
  status: StatusLembrete;
  dataCriacao: string; // ISO
  criadoPor: string;
  dataConclusao?: string; // ISO
  concluidoPor?: string;
  observacaoConclusao?: string;
  dataReagendamento?: string; // ISO
  dataAnteriorReagendada?: string;
  motivoReagendamento?: string;
}
