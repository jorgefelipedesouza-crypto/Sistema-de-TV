import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import WhatsAppDialog from '@/components/WhatsAppDialog';
import ModalDarBaixa from '@/components/ModalDarBaixa';
import ModalDesfazerBaixa from '@/components/ModalDesfazerBaixa';
import ModalReciboPagamento from '@/components/ModalReciboPagamento';
import ModalNegociacaoDivida from '@/components/ModalNegociacaoDivida';
import ModalOrdemServico from '@/components/ModalOrdemServico';
import {
  ReciboPagamentoDados,
  criarReciboDeMensalidade,
} from '@/utils/reciboUtils';
import {
  OrdemServicoDados,
  criarOrdemServicoDeServico,
  obterDescricaoTipoServico,
} from '@/utils/ordemServicoUtils';
import { TipoServicoTecnico, StatusSinalTV, Cliente, LembreteAgenda, TipoEventoAgenda, ManutencaoCliente, ServicoComissao, TipoHistoricoCliente } from '@/types';
import { toast } from '@/components/ui/sonner';
import {
  formatarTitleCase,
  validarNomeSobrenome,
  formatarMascaraTelefone,
  validarEmail,
} from '@/utils/clienteValidation';
import { obterSituacaoMensalidade, obterDiasAtrasoCliente } from '@/utils/mensalidadeUtils';
import {
  BLOCOS_CORUMBA,
  BlocoCorumba,
  buscarRuaCorumba,
  isBlocoCorumba,
  sugerirRuasCorumba,
} from '@/utils/corumbaRuas';
import { useScrollLock } from '@/utils/scrollLock';
import {
  ArrowLeft,
  ArrowRight,
  Tv,
  Signal,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Receipt,
  MessageCircle,
  Plus,
  CheckCircle,
  AlertTriangle,
  Clock,
  Radio,
  Zap,
  Edit,
  X,
  Trash2,
  Wrench,
  DollarSign,
  FileText,
  UserCheck,
  Ban,
  ShieldAlert,
  Send,
  Eye,
  CreditCard,
  History,
  Copy,
  ChevronDown,
  MoreHorizontal,
  Pencil,
  Bell,
  Layers,
  ShieldCheck,
  MessageSquarePlus,
  RotateCcw,
  Filter,
  PhoneCall,
  CalendarClock,
  CalendarSync,
  CheckCircle2,
  XCircle,
  Handshake,
  Check,
} from 'lucide-react';

export default function ClienteDetalhe() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const abaParam = searchParams.get('aba');

  const {
    clientes,
    mensalidades,
    servicosComissao,
    pagamentos,
    usuarios,
    baixarMensalidade,
    addMensalidade,
    cancelarMensalidade,
    desbloquearSinalConfianca,
    bloquearSinal,
    reativarSinal,
    updateCliente,
    deleteCliente,
    addServicoComissao,
    excluirServicoComissao,
    addHistoricoCliente,
    abrirManutencaoCliente,
    lembretes,
    addLembrete,
    marcarLembreteRealizado,
    reagendarLembrete,
    cancelarLembrete,
    excluirLembrete,
    ruasCorumba,
    cadastrarRuaCorumba,
  } = useData();
  const { user } = useAuth();

  const cliente = clientes.find((c) => c.id === id);

  // Abas na barra cinza: dados e eventos, mensalidades, histórico, lembretes, manutenção, serviços
  const [abaAtiva, setAbaAtiva] = useState<
    'dados_eventos' | 'mensalidades' | 'historico' | 'lembretes' | 'manutencao' | 'servicos'
  >(() => {
    if (
      abaParam &&
      ['dados_eventos', 'mensalidades', 'historico', 'lembretes', 'manutencao', 'servicos'].includes(
        abaParam
      )
    ) {
      return abaParam as any;
    }
    return 'dados_eventos';
  });

  // Modais de Fatura
  const [modalNovaMensalidade, setModalNovaMensalidade] = useState(false);
  const [modalBaixaMensalidade, setModalBaixaMensalidade] = useState<any>(null);
  const [faturaParaDesfazer, setFaturaParaDesfazer] = useState<any>(null);
  const [faturaParaCancelar, setFaturaParaCancelar] = useState<any>(null);
  const [motivoCancelamentoFatura, setMotivoCancelamentoFatura] = useState('');
  const [whatsAppModalOpen, setWhatsAppModalOpen] = useState(false);
  const [faturaParaWhatsApp, setFaturaParaWhatsApp] = useState<any>(undefined);
  const [reciboModalDados, setReciboModalDados] = useState<ReciboPagamentoDados | null>(null);
  const [modalNegociarOpen, setModalNegociarOpen] = useState(false);

  // Campos para nova fatura
  const [referencia, setReferencia] = useState(() => {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${m}/${d.getFullYear()}`;
  });
  const [valor, setValor] = useState(cliente ? cliente.valorMensalidadePlano.toString() : '149.90');
  const [vencimento, setVencimento] = useState(() => {
    const d = new Date();
    const dia = cliente?.diaVencimento || 10;
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${String(dia).padStart(2, '0')}`;
  });
  const [forma, setForma] = useState<'PIX' | 'Boleto' | 'Cartao'>('PIX');

  // Modal para Excluir Cliente
  const [modalExcluirClienteOpen, setModalExcluirClienteOpen] = useState(false);

  // Estados para edição do cadastro do cliente
  const [modalEditarOpen, setModalEditarOpen] = useState(false);
  const [menuStatusOpen, setMenuStatusOpen] = useState(false);
  const [menuMaisAcoesOpen, setMenuMaisAcoesOpen] = useState(false);
  const [editNome, setEditNome] = useState('');
  const [editDoc, setEditDoc] = useState('');
  const [editTelefone, setEditTelefone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editEndereco, setEditEndereco] = useState('');
  const [editBloco, setEditBloco] = useState('');
  const [editBlocoAutoPreenchido, setEditBlocoAutoPreenchido] = useState(false);
  const [editSugestoesRuasAbertas, setEditSugestoesRuasAbertas] = useState(false);
  const [editCadastroNovaRuaAberto, setEditCadastroNovaRuaAberto] = useState(false);
  const [editNovaRuaNome, setEditNovaRuaNome] = useState('');
  const [editNovaRuaBloco, setEditNovaRuaBloco] = useState<BlocoCorumba>('CORUMBA 1');
  const [editPlano, setEditPlano] = useState('');
  const [editPontosTV, setEditPontosTV] = useState(1);
  const [editValor, setEditValor] = useState('0');
  const [editDiaVenc, setEditDiaVenc] = useState('10');
  const [editDataInstalacao, setEditDataInstalacao] = useState('');
  const [editObservacoes, setEditObservacoes] = useState('');

  // Modal de Lançamento de Serviço Técnico (mesmo fluxo da Manutenção)
  const [modalNovoServicoOpen, setModalNovoServicoOpen] = useState(false);
  const [servicoTipo, setServicoTipo] = useState<TipoServicoTecnico>('ponto_adicional');
  const [servicoTecnicoNome, setServicoTecnicoNome] = useState('');
  const [servicoTecnicoTelefone, setServicoTecnicoTelefone] = useState('');
  const [servicoData, setServicoData] = useState(() => new Date().toISOString().split('T')[0]);
  const [servicoObs, setServicoObs] = useState('');
  const [resultadoServico, setResultadoServico] = useState<{
    status: 'sucesso' | 'bloqueado';
    diasAtraso: number;
    totalDebito: number;
    servico?: ServicoComissao;
    dataHoraAbertura?: string;
  } | null>(null);
  const [ordemServicoModalDados, setOrdemServicoModalDados] = useState<OrdemServicoDados | null>(null);
  const [servicoParaExcluir, setServicoParaExcluir] = useState<ServicoComissao | null>(null);
  const [motivoExclusaoServico, setMotivoExclusaoServico] = useState('');

  // Modal de Adicionar Observação
  const [modalObsOpen, setModalObsOpen] = useState(false);
  const [textoObs, setTextoObs] = useState('');

  // Modal de Alteração de Status
  const [modalStatusOpen, setModalStatusOpen] = useState(false);
  const [novoStatusSelecionado, setNovoStatusSelecionado] = useState<'ativo' | 'bloqueado' | 'cancelado'>('ativo');
  const [statusDataEvento, setStatusDataEvento] = useState(() => new Date().toISOString().split('T')[0]);
  const [statusHoraEvento, setStatusHoraEvento] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });
  const [statusMotivo, setStatusMotivo] = useState('');
  const [statusObservacao, setStatusObservacao] = useState('');
  const [statusCobrarTaxaReligacao, setStatusCobrarTaxaReligacao] = useState(true);
  const [statusTecnicoReligacao, setStatusTecnicoReligacao] = useState('');
  const [statusJustificativaTaxa, setStatusJustificativaTaxa] = useState('');

  // Modal de Troca de Endereço
  const [modalTrocaEnderecoOpen, setModalTrocaEnderecoOpen] = useState(false);
  const [novoEndereco, setNovoEndereco] = useState('');
  const [novoBloco, setNovoBloco] = useState('');
  const [trocaBlocoAutoPreenchido, setTrocaBlocoAutoPreenchido] = useState(false);
  const [trocaSugestoesRuasAbertas, setTrocaSugestoesRuasAbertas] = useState(false);
  const [trocaCadastroNovaRuaAberto, setTrocaCadastroNovaRuaAberto] = useState(false);
  const [trocaNovaRuaNome, setTrocaNovaRuaNome] = useState('');
  const [trocaNovaRuaBloco, setTrocaNovaRuaBloco] = useState<BlocoCorumba>('CORUMBA 1');
  const [motivoTrocaEndereco, setMotivoTrocaEndereco] = useState('Solicitação de mudança de endereço do assinante');

  // Modal de Troca de Titularidade
  const [modalTrocaTitularidadeOpen, setModalTrocaTitularidadeOpen] = useState(false);
  const [novoTitularNome, setNovoTitularNome] = useState('');
  const [novoTitularDoc, setNovoTitularDoc] = useState('');
  const [novoTitularTelefone, setNovoTitularTelefone] = useState('');
  const [novoTitularEmail, setNovoTitularEmail] = useState('');
  const [motivoTrocaTitularidade, setMotivoTrocaTitularidade] = useState('Transferência contratual de titularidade do plano');

  // Estados da Aba de Lembretes & Agenda
  const [lembreteData, setLembreteData] = useState(() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
  const [lembreteHora, setLembreteHora] = useState('');
  const [lembreteTipo, setLembreteTipo] = useState<TipoEventoAgenda>('entrar_em_contato');
  const [lembreteDescricao, setLembreteDescricao] = useState('');
  const [filtroStatusLembrete, setFiltroStatusLembrete] = useState<
    'todos' | 'pendente' | 'realizado' | 'reagendado' | 'cancelado'
  >('todos');
  const [modalNovoLembreteOpen, setModalNovoLembreteOpen] = useState(false);

  // Modais de Ação nos Lembretes
  const [modalConcluirLembrete, setModalConcluirLembrete] = useState<LembreteAgenda | null>(null);
  const [obsConclusaoLembrete, setObsConclusaoLembrete] = useState('');

  const [modalReagendarLembrete, setModalReagendarLembrete] = useState<LembreteAgenda | null>(null);
  const [novaDataReagendamento, setNovaDataReagendamento] = useState(() => new Date().toISOString().split('T')[0]);
  const [novaHoraReagendamento, setNovaHoraReagendamento] = useState('');
  const [motivoReagendamento, setMotivoReagendamento] = useState('');

  const [modalCancelarLembrete, setModalCancelarLembrete] = useState<LembreteAgenda | null>(null);
  const [motivoCancelamentoLembrete, setMotivoCancelamentoLembrete] = useState('');

  // Estados para Manutenção
  const [modalManutencaoOpen, setModalManutencaoOpen] = useState(false);
  const [motivoManutencao, setMotivoManutencao] = useState('');
  const [resultadoManutencao, setResultadoManutencao] = useState<{
    status: 'sucesso' | 'bloqueado';
    diasAtraso: number;
    totalDebito: number;
    manutencao?: ManutencaoCliente;
  } | null>(null);

  // Filtro na aba de Histórico
  const [filtroHistorico, setFiltroHistorico] = useState<'todos' | TipoHistoricoCliente>('todos');

  // Trava a rolagem da página original quando qualquer modal ou caixa de diálogo estiver aberto
  const isAnyModalOpen = Boolean(
    modalEditarOpen ||
    modalNovoServicoOpen ||
    faturaParaCancelar ||
    modalExcluirClienteOpen ||
    modalObsOpen ||
    modalStatusOpen ||
    modalTrocaEnderecoOpen ||
    modalTrocaTitularidadeOpen ||
    modalNovoLembreteOpen ||
    modalConcluirLembrete ||
    modalReagendarLembrete ||
    modalCancelarLembrete ||
    whatsAppModalOpen ||
    modalBaixaMensalidade ||
    faturaParaDesfazer ||
    modalManutencaoOpen ||
    modalNegociarOpen ||
    ordemServicoModalDados ||
    servicoParaExcluir
  );
  useScrollLock(isAnyModalOpen);

  if (!cliente) {
    return (
      <div className="text-center py-20 bg-white border border-slate-200 rounded-3xl p-8">
        <Tv className="w-12 h-12 text-slate-400 mx-auto mb-3" />
        <h2 className="text-xl font-bold text-slate-800">Assinante não encontrado</h2>
        <p className="text-sm text-slate-500 mt-1 mb-4">O ID informado não consta na base de dados.</p>
        <button
          onClick={() => navigate('/clientes')}
          className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold"
        >
          Voltar para Lista
        </button>
      </div>
    );
  }

  const mensalidadesDoCliente = mensalidades.filter((m) => m.clienteId === cliente.id);
  const faturasEmAbertoCliente = mensalidadesDoCliente.filter(
    (m) => m.status !== 'pago' && m.status !== 'cancelado'
  );
  const somaFaturasAbertasCliente = Number(
    faturasEmAbertoCliente.reduce((acc, m) => acc + Number(m.valorFinal || 0), 0).toFixed(2)
  );
  const valorTotalEmAbertoCard =
    somaFaturasAbertasCliente > 0
      ? Math.max(somaFaturasAbertasCliente, Number(cliente.totalAberto || 0))
      : Number(cliente.totalAberto || 0);
  const servicosDoCliente = servicosComissao.filter((s) => s.clienteId === cliente.id);
  const pagamentosDoCliente = pagamentos.filter((p) => p.clienteId === cliente.id);
  const diasAtrasoMax = obterDiasAtrasoCliente(mensalidades, cliente.id);
  const possuiAtraso = diasAtrasoMax > 0;

  const listaTecnicos = useMemo(() => {
    const doServico = servicosComissao.map((s) => s.tecnicoNome).filter(Boolean);
    const dosUsuarios = usuarios
      .filter(
        (u) =>
          u.role === 'operador' ||
          (u.cargo && (u.cargo.toLowerCase().includes('técnico') || u.cargo.toLowerCase().includes('tecnico')))
      )
      .map((u) => u.name);
    const combinados = Array.from(new Set([...doServico, ...dosUsuarios]));
    return combinados.length > 0
      ? combinados
      : ['Carlos Silva (Técnico)', 'Roberto Santos (Técnico)', 'Marcos Oliveira (Técnico)'];
  }, [servicosComissao, usuarios]);

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const formatDataBR = (dataStr?: string) => {
    if (!dataStr) return '—';
    if (dataStr.includes('-')) {
      const parts = dataStr.split('T')[0].split('-');
      if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dataStr;
  };

  const formatDataHoraBR = (dataStr?: string) => {
    if (!dataStr) return '—';
    try {
      const d = new Date(dataStr);
      if (!isNaN(d.getTime())) {
        const dia = String(d.getDate()).padStart(2, '0');
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const ano = d.getFullYear();
        if (dataStr.includes('T') || dataStr.includes(':')) {
          const horas = String(d.getHours()).padStart(2, '0');
          const minutos = String(d.getMinutes()).padStart(2, '0');
          return `${dia}/${mes}/${ano} às ${horas}:${minutos}`;
        }
        return `${dia}/${mes}/${ano}`;
      }
    } catch {
      // fallback
    }
    return formatDataBR(dataStr);
  };

  const getTipoEventoInfo = (tipo: TipoEventoAgenda) => {
    switch (tipo) {
      case 'entrar_em_contato':
        return { rotulo: 'Entrar em contato', cor: 'bg-blue-50 text-blue-700 border-blue-200', icon: PhoneCall };
      case 'confirmar_manutencao':
        return { rotulo: 'Confirmar manutenção', cor: 'bg-amber-50 text-amber-800 border-amber-200', icon: Wrench };
      case 'pagamento_prometido':
        return { rotulo: 'Pagamento prometido', cor: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: DollarSign };
      case 'visita_tecnica':
        return { rotulo: 'Visita técnica', cor: 'bg-purple-50 text-purple-700 border-purple-200', icon: Zap };
      default:
        return { rotulo: 'Outro agendamento', cor: 'bg-slate-100 text-slate-700 border-slate-300', icon: Bell };
    }
  };

  const getEnderecoFormatadoCompleto = () => {
    if (!cliente) return '';
    if (cliente.logradouro) {
      let p = cliente.logradouro;
      if (cliente.numero) p += `, ${cliente.numero}`;
      if (cliente.complemento) p += ` - ${cliente.complemento}`;
      if (cliente.bairro) p += `, ${cliente.bairro}`;
      if (cliente.cidade) p += `, ${cliente.cidade}`;
      if (cliente.estado) p += ` - ${cliente.estado}`;
      return p;
    }
    return cliente.endereco || 'Endereço não informado';
  };

  const handleConfirmarAberturaManutencao = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente) return;
    if (!motivoManutencao.trim()) {
      toast.error('Informe o motivo da manutenção.');
      return;
    }

    // 1. Obter débitos em atraso e dias de atraso
    const faturasDoCliente = mensalidades.filter(
      (m) => m.clienteId === cliente.id && m.status !== 'pago' && m.status !== 'cancelado'
    );
    const faturasAtrasadas = faturasDoCliente.filter((m) => {
      const sit = obterSituacaoMensalidade(m);
      return sit.tipo === 'em_atraso';
    });
    const totalDebitoAtrasado = faturasAtrasadas.reduce((acc, m) => acc + m.valorFinal, 0);
    const maxDiasAtraso = obterDiasAtrasoCliente(mensalidades, cliente.id);

    // REGRA 3: Cliente com mais de 10 dias de atraso -> NÃO ABRIR e informar pagamento
    if (maxDiasAtraso > 10) {
      setResultadoManutencao({
        status: 'bloqueado',
        diasAtraso: maxDiasAtraso,
        totalDebito: totalDebitoAtrasado,
      });
      toast.error('Manutenção bloqueada: cliente possui mais de 10 dias de atraso.');
      return;
    }

    // REGRA 1 & 2: Cliente sem débitos OU atraso de até 10 dias -> ABRIR MANUTENÇÃO
    const emailAutor = user && typeof user === 'object' && user.email ? user.email : 'jorgefelipedesouza@gmail.com';
    const nova = abrirManutencaoCliente(
      cliente.id,
      motivoManutencao.trim(),
      emailAutor,
      maxDiasAtraso,
      totalDebitoAtrasado
    );

    if (nova) {
      setResultadoManutencao({
        status: 'sucesso',
        diasAtraso: maxDiasAtraso,
        totalDebito: totalDebitoAtrasado,
        manutencao: nova,
      });
      toast.success('Manutenção aberta com sucesso!');
    }
  };

  const eventosHistorico = useMemo(() => {
    const lista: Array<{
      id: string;
      clienteId: string;
      tipo: TipoHistoricoCliente;
      titulo: string;
      descricao: string;
      dataHora: string;
      usuarioNome: string;
      motivo?: string;
      observacao?: string;
      statusAnterior?: string;
      statusNovo?: string;
      enderecoAnterior?: string;
      enderecoNovo?: string;
      titularAnterior?: string;
      titularNovo?: string;
      documentoAnterior?: string;
      documentoNovo?: string;
      detalhesExtras?: any;
    }> = [];

    // 1. Itens estruturados gravados em cliente.historico
    if (cliente.historico && cliente.historico.length > 0) {
      lista.push(...cliente.historico);
    }

    // 2. Observações textuais legadas se houver
    if (cliente.observacoes) {
      const linhas = cliente.observacoes.split('\n').filter(Boolean);
      linhas.forEach((linha, idx) => {
        const jaExiste = lista.some((item) => item.tipo === 'observacao' && (linha.includes(item.descricao) || item.descricao.includes(linha)));
        if (!jaExiste) {
          lista.push({
            id: `legacy_obs_${idx}`,
            clienteId: cliente.id,
            tipo: 'observacao',
            titulo: 'Observação Registrada',
            descricao: linha,
            dataHora: cliente.dataCadastro || new Date().toISOString(),
            usuarioNome: 'Atendente',
          });
        }
      });
    }

    // 3. Pagamentos Pix e Auditoria do cliente
    pagamentosDoCliente.forEach((p) => {
      lista.push({
        id: `pag_${p.id}`,
        clienteId: cliente.id,
        tipo: 'liquidacao_pix',
        titulo: `Liquidação Pix • Ref ${p.referencia}`,
        descricao: `Recebimento de ${formatBRL(p.valorRecebido)} via ${p.formaPagamento}.`,
        dataHora: p.dataHoraRecebimento || p.dataPagamento,
        usuarioNome: p.usuarioResponsavel,
        motivo: p.justificativa,
        detalhesExtras: p,
      });
    });

    // 4. Lembretes e Compromissos da Agenda
    const lembretesDesteCliente = lembretes.filter((l) => l.clienteId === cliente.id);
    lembretesDesteCliente.forEach((lem) => {
      const jaExiste = lista.some((item) => item.id === `lem_hist_${lem.id}` || item.descricao?.includes(lem.descricao));
      if (!jaExiste) {
        lista.push({
          id: `lem_hist_${lem.id}`,
          clienteId: cliente.id,
          tipo: 'lembrete',
          titulo: `Lembrete Agendado: ${lem.tipoEventoRotulo}`,
          descricao: `${lem.descricao} • Data: ${formatDataBR(lem.dataAgendada)}${lem.horaAgendada ? ' às ' + lem.horaAgendada : ''} • Situação: ${lem.status.toUpperCase()}`,
          dataHora: lem.dataCriacao,
          usuarioNome: lem.criadoPor,
          motivo: lem.tipoEventoRotulo,
          observacao: lem.observacaoConclusao || lem.motivoReagendamento,
          detalhesExtras: lem,
        });
      }
    });

    // 5. Ordens de Manutenção do Assinante
    if (cliente.manutencoes && cliente.manutencoes.length > 0) {
      cliente.manutencoes.forEach((man) => {
        const jaExiste = lista.some((item) => item.id === `hist_man_${man.id}` || item.descricao?.includes(man.motivo));
        if (!jaExiste) {
          lista.push({
            id: `hist_man_${man.id}`,
            clienteId: cliente.id,
            tipo: 'manutencao',
            titulo: 'Ordem de Manutenção Aberta',
            descricao: `Manutenção solicitada: "${man.motivo}". Aberto por ${man.abertoPor}.`,
            dataHora: man.dataHoraAbertura,
            usuarioNome: man.abertoPor,
            motivo: man.motivo,
            detalhesExtras: man,
          });
        }
      });
    }

    // Ordenar do mais recente para o mais antigo
    return lista.sort((a, b) => {
      const da = new Date(a.dataHora).getTime() || 0;
      const db = new Date(b.dataHora).getTime() || 0;
      return db - da;
    });
  }, [cliente.historico, cliente.observacoes, cliente.manutencoes, pagamentosDoCliente, lembretes, cliente.id, cliente.dataCadastro]);

  // Contagens para filtros
  const contagemHistorico = useMemo(() => {
    return {
      todos: eventosHistorico.length,
      observacao: eventosHistorico.filter((e) => e.tipo === 'observacao').length,
      mudanca_status: eventosHistorico.filter((e) => e.tipo === 'mudanca_status').length,
      troca_endereco: eventosHistorico.filter((e) => e.tipo === 'troca_endereco').length,
      troca_titularidade: eventosHistorico.filter((e) => e.tipo === 'troca_titularidade').length,
      liquidacao_pix: eventosHistorico.filter((e) => e.tipo === 'liquidacao_pix').length,
      lembrete: eventosHistorico.filter((e) => e.tipo === 'lembrete').length,
      manutencao: eventosHistorico.filter((e) => e.tipo === 'manutencao').length,
      negociacao: eventosHistorico.filter((e) => e.tipo === 'negociacao').length,
      servico_tecnico: eventosHistorico.filter((e) => e.tipo === 'servico_tecnico').length,
    };
  }, [eventosHistorico]);

  const eventosFiltrados = useMemo(() => {
    if (filtroHistorico === 'todos') return eventosHistorico;
    return eventosHistorico.filter((e) => e.tipo === filtroHistorico);
  }, [eventosHistorico, filtroHistorico]);

  const abrirModalStatus = (statusAlvo: 'ativo' | 'bloqueado' | 'cancelado' | StatusSinalTV) => {
    const statusNormalizado: 'ativo' | 'bloqueado' | 'cancelado' =
      statusAlvo === 'cancelado' ? 'cancelado' : statusAlvo === 'bloqueado' ? 'bloqueado' : 'ativo';
    setNovoStatusSelecionado(statusNormalizado);
    setStatusDataEvento(new Date().toISOString().split('T')[0]);
    const d = new Date();
    setStatusHoraEvento(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    setStatusMotivo(cliente.motivoStatus || '');
    setStatusObservacao(cliente.observacaoStatus || '');
    const isCortado = cliente.statusSinal === 'bloqueado';
    setStatusCobrarTaxaReligacao(isCortado); // Sempre vem marcada se cortado
    setStatusJustificativaTaxa('');
    if (!statusTecnicoReligacao && listaTecnicos.length > 0) {
      setStatusTecnicoReligacao(listaTecnicos[0]);
    }
    setModalStatusOpen(true);
  };

  const handleSalvarStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusMotivo.trim()) {
      const msgErro =
        novoStatusSelecionado === 'bloqueado'
          ? 'Informe o motivo do corte (inadimplência, irregularidades técnicas, fraude, etc.).'
          : novoStatusSelecionado === 'cancelado'
          ? 'Informe o motivo do cancelamento (a pedido do cliente, desistência, etc.).'
          : 'Informe o motivo da ativação ou reativação de sinal.';
      toast.error(msgErro);
      return;
    }

    const isReativandoCortado = cliente.statusSinal === 'bloqueado' && novoStatusSelecionado === 'ativo';

    if (isReativandoCortado) {
      if (statusCobrarTaxaReligacao) {
        if (!statusTecnicoReligacao?.trim()) {
          toast.error('Selecione o técnico responsável pela religação.');
          return;
        }
      } else {
        if (!statusJustificativaTaxa.trim()) {
          toast.error('A taxa de religação de R$ 30,00 foi desmarcada para um cliente cortado. É obrigatório registrar a justificativa da isenção.');
          return;
        }
      }
    }

    const dataIso = statusHoraEvento
      ? `${statusDataEvento}T${statusHoraEvento}:00`
      : `${statusDataEvento}T12:00:00`;

    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';
    const statusAnteriorLabel =
      cliente.statusSinal === 'ativo'
        ? 'Ativo'
        : cliente.statusSinal === 'cancelado'
        ? 'Cancelado'
        : 'Cortado';
    const labelStatus =
      novoStatusSelecionado === 'ativo'
        ? 'Ativo'
        : novoStatusSelecionado === 'cancelado'
        ? 'Cancelado'
        : 'Cortado';

    let descricaoHistorico = `Status alterado de "${statusAnteriorLabel}" para "${labelStatus}".`;
    if (isReativandoCortado) {
      if (statusCobrarTaxaReligacao) {
        descricaoHistorico += ` Taxa de Religação de R$ 30,00 cobrada. Técnico responsável: ${statusTecnicoReligacao}.`;
        // Registra o atendimento técnico de religação realizado pelo técnico
        addServicoComissao({
          clienteId: cliente.id,
          clienteNome: cliente.nome,
          numeroContrato: cliente.numeroContrato,
          tipoServico: 'reativacao',
          tipoServicoDescricao: 'Taxa de Religação de Sinal (Cliente Cortado)',
          tecnicoNome: statusTecnicoReligacao.trim(),
          dataServico: statusDataEvento,
          observacoes: `Reativação de status de Cortado para Ativo (Contrato ${cliente.numeroContrato}). Técnico: ${statusTecnicoReligacao.trim()}.`,
        });
      } else {
        descricaoHistorico += ` Taxa de Religação ISENTA. Justificativa: ${statusJustificativaTaxa || statusMotivo}.`;
      }
    }

    if (statusObservacao.trim()) {
      descricaoHistorico += ` Observação: ${statusObservacao.trim()}`;
    }

    addHistoricoCliente(cliente.id, {
      tipo: 'mudanca_status',
      titulo: `Status alterado para ${labelStatus}`,
      descricao: descricaoHistorico,
      motivo: statusMotivo.trim(),
      observacao: statusObservacao.trim() || undefined,
      statusAnterior: cliente.statusSinal,
      statusNovo: novoStatusSelecionado,
      dataHora: dataIso,
      usuarioNome: atendenteNome,
    });

    updateCliente(cliente.id, {
      statusSinal: novoStatusSelecionado,
      dataAlteracaoStatus: dataIso,
      motivoStatus: statusMotivo.trim(),
      observacaoStatus: statusObservacao.trim(),
      totalAberto:
        isReativandoCortado && statusCobrarTaxaReligacao
          ? (cliente.totalAberto || 0) + 30.0
          : cliente.totalAberto,
    });

    toast.success(`Status alterado para ${labelStatus} com sucesso!`);
    setStatusMotivo('');
    setStatusObservacao('');
    setStatusJustificativaTaxa('');
    setModalStatusOpen(false);
  };

  const handleTrocaEnderecoChange = (valor: string) => {
    setNovoEndereco(valor);
    const blocoManualNaoCorumba = Boolean(
      novoBloco && !isBlocoCorumba(novoBloco) && !trocaBlocoAutoPreenchido
    );
    if (blocoManualNaoCorumba) {
      return;
    }

    setTrocaSugestoesRuasAbertas(true);
    const match = buscarRuaCorumba(valor, ruasCorumba);
    if (match) {
      setNovoBloco(match.bloco);
      setTrocaBlocoAutoPreenchido(true);
      setTrocaCadastroNovaRuaAberto(false);
    } else if (trocaBlocoAutoPreenchido) {
      setNovoBloco('');
      setTrocaBlocoAutoPreenchido(false);
    }
  };

  const handleTrocaBlocoChange = (valor: string) => {
    setNovoBloco(valor);
    setTrocaBlocoAutoPreenchido(false);
    if (valor && !isBlocoCorumba(valor)) {
      setTrocaSugestoesRuasAbertas(false);
      setTrocaCadastroNovaRuaAberto(false);
    }
  };

  const handleSelecionarRuaTroca = (ruaNome: string, blocoCorumba: BlocoCorumba) => {
    setNovoEndereco(ruaNome);
    setNovoBloco(blocoCorumba);
    setTrocaBlocoAutoPreenchido(true);
    setTrocaSugestoesRuasAbertas(false);
    setTrocaCadastroNovaRuaAberto(false);
  };

  const handleSalvarNovaRuaTroca = () => {
    const res = cadastrarRuaCorumba(trocaNovaRuaNome || novoEndereco, trocaNovaRuaBloco);
    if (!res.success) {
      toast.error(res.message);
      if (res.item) {
        handleSelecionarRuaTroca(res.item.rua, res.item.bloco);
      }
      return;
    }
    if (res.item) {
      handleSelecionarRuaTroca(res.item.rua, res.item.bloco);
    }
    setTrocaCadastroNovaRuaAberto(false);
  };

  const handleSalvarTrocaEndereco = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoEndereco.trim()) {
      toast.error('Informe o novo endereço do assinante.');
      return;
    }
    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';
    const endAntigo = `${cliente.endereco || 'Não informado'}${cliente.bloco ? ` - Bloco ${cliente.bloco}` : ''}`;
    const enderecoFormatado = formatarTitleCase(novoEndereco);
    const blocoFormatado = novoBloco.trim();
    const endNovo = `${enderecoFormatado}${blocoFormatado ? ` - Bloco ${blocoFormatado}` : ''}`;

    addHistoricoCliente(cliente.id, {
      tipo: 'troca_endereco',
      titulo: 'Troca de Endereço Realizada',
      descricao: `Endereço atualizado de "${endAntigo}" para "${endNovo}".`,
      enderecoAnterior: endAntigo,
      enderecoNovo: endNovo,
      motivo: motivoTrocaEndereco.trim() || 'Solicitação de mudança de endereço pelo assinante',
      usuarioNome: atendenteNome,
    });

    updateCliente(cliente.id, {
      endereco: enderecoFormatado,
      bloco: blocoFormatado,
      ...(blocoFormatado && isBlocoCorumba(blocoFormatado)
        ? { bairro: formatarTitleCase(blocoFormatado) }
        : blocoFormatado !== (cliente.bloco || '') && blocoFormatado
        ? { bairro: formatarTitleCase(blocoFormatado) }
        : {}),
    });

    toast.success('Troca de endereço registrada no histórico com sucesso!');
    setModalTrocaEnderecoOpen(false);
    setNovoEndereco('');
    setNovoBloco('');
    setTrocaBlocoAutoPreenchido(false);
    setTrocaSugestoesRuasAbertas(false);
    setTrocaCadastroNovaRuaAberto(false);
  };

  const handleSalvarTrocaTitularidade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validarNomeSobrenome(novoTitularNome)) {
      toast.error('Informe no mínimo nome e sobrenome para o novo titular.');
      return;
    }
    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';
    const titularAntigo = `${cliente.nome} (${cliente.documento || 'Sem CPF/CNPJ'})`;
    const titularNovoFormatado = formatarTitleCase(novoTitularNome);
    const docNovo = novoTitularDoc.trim();

    addHistoricoCliente(cliente.id, {
      tipo: 'troca_titularidade',
      titulo: 'Troca de Titularidade Realizada',
      descricao: `Titularidade transferida de "${titularAntigo}" para "${titularNovoFormatado} (${docNovo || 'Documento a apresentar'})".`,
      titularAnterior: cliente.nome,
      titularNovo: titularNovoFormatado,
      documentoAnterior: cliente.documento,
      documentoNovo: docNovo,
      motivo: motivoTrocaTitularidade.trim() || 'Transferência contratual de titularidade',
      usuarioNome: atendenteNome,
    });

    updateCliente(cliente.id, {
      nome: titularNovoFormatado,
      documento: docNovo || cliente.documento,
      telefone: novoTitularTelefone ? formatarMascaraTelefone(novoTitularTelefone) : cliente.telefone,
      email: novoTitularEmail ? novoTitularEmail.trim().toLowerCase() : cliente.email,
    });

    toast.success('Troca de titularidade registrada no histórico com sucesso!');
    setModalTrocaTitularidadeOpen(false);
    setNovoTitularNome('');
    setNovoTitularDoc('');
    setNovoTitularTelefone('');
    setNovoTitularEmail('');
  };

  const phoneDigits = cliente.telefone ? cliente.telefone.replace(/\D/g, '') : '';

  const openModalEditar = () => {
    setEditNome(cliente.nome || '');
    setEditDoc(cliente.documento || '');
    setEditTelefone(cliente.telefone || '');
    setEditEmail(cliente.email || '');
    setEditEndereco(cliente.endereco || '');
    setEditBloco(cliente.bloco || '');
    setEditBlocoAutoPreenchido(false);
    setEditSugestoesRuasAbertas(false);
    setEditCadastroNovaRuaAberto(false);
    setEditPlano(cliente.planoTV || '');
    setEditPontosTV(cliente.pontosTV || 1);
    setEditValor(cliente.valorMensalidadePlano ? cliente.valorMensalidadePlano.toString() : '0');
    setEditDiaVenc(cliente.diaVencimento ? cliente.diaVencimento.toString() : '10');
    setEditDataInstalacao(cliente.dataInstalacao || '');
    setEditObservacoes(cliente.observacoes || '');
    setModalEditarOpen(true);
  };

  const handleEditEnderecoChange = (valor: string) => {
    setEditEndereco(valor);
    const blocoManualNaoCorumba = Boolean(
      editBloco && !isBlocoCorumba(editBloco) && !editBlocoAutoPreenchido
    );
    if (blocoManualNaoCorumba) {
      return;
    }

    setEditSugestoesRuasAbertas(true);
    const match = buscarRuaCorumba(valor, ruasCorumba);
    if (match) {
      setEditBloco(match.bloco);
      setEditBlocoAutoPreenchido(true);
      setEditCadastroNovaRuaAberto(false);
    } else if (editBlocoAutoPreenchido) {
      setEditBloco('');
      setEditBlocoAutoPreenchido(false);
    }
  };

  const handleEditBlocoChange = (valor: string) => {
    setEditBloco(valor);
    setEditBlocoAutoPreenchido(false);
    if (valor && !isBlocoCorumba(valor)) {
      setEditSugestoesRuasAbertas(false);
      setEditCadastroNovaRuaAberto(false);
    }
  };

  const handleSelecionarRuaEdit = (ruaNome: string, blocoCorumba: BlocoCorumba) => {
    setEditEndereco(ruaNome);
    setEditBloco(blocoCorumba);
    setEditBlocoAutoPreenchido(true);
    setEditSugestoesRuasAbertas(false);
    setEditCadastroNovaRuaAberto(false);
  };

  const handleSalvarNovaRuaEdit = () => {
    const res = cadastrarRuaCorumba(editNovaRuaNome || editEndereco, editNovaRuaBloco);
    if (!res.success) {
      toast.error(res.message);
      if (res.item) {
        handleSelecionarRuaEdit(res.item.rua, res.item.bloco);
      }
      return;
    }
    if (res.item) {
      handleSelecionarRuaEdit(res.item.rua, res.item.bloco);
    }
    setEditCadastroNovaRuaAberto(false);
  };

  const handleSalvarEdicaoCliente = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validarNomeSobrenome(editNome)) {
      toast.error('Informe no mínimo nome e sobrenome (não é permitido apenas um nome).');
      return;
    }
    if (editEmail && !validarEmail(editEmail)) {
      toast.error('Informe um e-mail válido.');
      return;
    }

    const nomeFormatado = formatarTitleCase(editNome);
    const enderecoFormatado = formatarTitleCase(editEndereco);
    const blocoFormatado = editBloco.trim();
    const planoFormatado = formatarTitleCase(editPlano);
    const telefoneFormatado = formatarMascaraTelefone(editTelefone);
    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';

    // Rastreia troca de endereço se houve alteração
    const endAntigoCompleto = `${cliente.endereco || ''}${cliente.bloco ? ` - Bloco ${cliente.bloco}` : ''}`.trim();
    const endNovoCompleto = `${enderecoFormatado}${blocoFormatado ? ` - Bloco ${blocoFormatado}` : ''}`.trim();
    if (endAntigoCompleto && endNovoCompleto && endAntigoCompleto !== endNovoCompleto) {
      addHistoricoCliente(cliente.id, {
        tipo: 'troca_endereco',
        titulo: 'Troca de Endereço Realizada',
        descricao: `Endereço atualizado de "${endAntigoCompleto}" para "${endNovoCompleto}".`,
        enderecoAnterior: endAntigoCompleto,
        enderecoNovo: endNovoCompleto,
        motivo: 'Atualização cadastral do endereço',
        usuarioNome: atendenteNome,
      });
    }

    // Rastreia troca de titularidade se nome ou documento mudou
    if (cliente.nome !== nomeFormatado || cliente.documento !== editDoc.trim()) {
      addHistoricoCliente(cliente.id, {
        tipo: 'troca_titularidade',
        titulo: 'Troca de Titularidade Realizada',
        descricao: `Titularidade alterada de "${cliente.nome} (${cliente.documento || 'Sem doc'})" para "${nomeFormatado} (${editDoc.trim()})".`,
        titularAnterior: cliente.nome,
        titularNovo: nomeFormatado,
        documentoAnterior: cliente.documento,
        documentoNovo: editDoc.trim(),
        motivo: 'Atualização de titularidade via edição de cadastro',
        usuarioNome: atendenteNome,
      });
    }

    updateCliente(cliente.id, {
      nome: nomeFormatado,
      documento: editDoc.trim(),
      telefone: telefoneFormatado,
      email: editEmail.trim().toLowerCase(),
      endereco: enderecoFormatado,
      bloco: blocoFormatado,
      ...(blocoFormatado && isBlocoCorumba(blocoFormatado)
        ? { bairro: formatarTitleCase(blocoFormatado) }
        : blocoFormatado !== (cliente.bloco || '') && blocoFormatado
        ? { bairro: formatarTitleCase(blocoFormatado) }
        : {}),
      planoTV: planoFormatado,
      pontosTV: editPontosTV,
      valorMensalidadePlano: parseFloat(editValor) || cliente.valorMensalidadePlano,
      diaVencimento: parseInt(editDiaVenc) || cliente.diaVencimento,
      dataInstalacao: editDataInstalacao,
      observacoes: editObservacoes.trim(),
    });
    setModalEditarOpen(false);
  };

  const handleExcluirCliente = () => {
    deleteCliente(cliente.id);
    setModalExcluirClienteOpen(false);
    navigate('/clientes');
  };

  const handleSalvarObservacao = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textoObs.trim()) {
      toast.error('Informe a observação antes de salvar.');
      return;
    }
    const dataHoraFormatada = new Date().toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';
    const novaLinha = `[${dataHoraFormatada}] ${textoObs.trim()} (${atendenteNome})`;
    const observacoesAtualizadas = cliente.observacoes
      ? `${cliente.observacoes}\n${novaLinha}`
      : novaLinha;

    addHistoricoCliente(cliente.id, {
      tipo: 'observacao',
      titulo: 'Observação Registrada',
      descricao: textoObs.trim(),
      usuarioNome: atendenteNome,
    });

    updateCliente(cliente.id, {
      observacoes: observacoesAtualizadas,
    });
    toast.success('Observação registrada no histórico com sucesso!');
    setTextoObs('');
    setModalObsOpen(false);
  };

  const handleCriarMensalidade = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(valor);
    if (isNaN(val) || val <= 0) {
      toast.error('Informe um valor de fatura válido.');
      return;
    }

    addMensalidade({
      clienteId: cliente.id,
      clienteNome: cliente.nome,
      numeroContrato: cliente.numeroContrato,
      planoTV: cliente.planoTV,
      referencia,
      valorOriginal: val,
      valorFinal: val,
      vencimento,
      status: 'pendente',
      formaPagamento: forma,
      statusSinalVinculado: cliente.statusSinal,
    });

    setModalNovaMensalidade(false);
  };

  const handleConfirmarCancelarFatura = () => {
    if (!faturaParaCancelar) return;
    cancelarMensalidade(faturaParaCancelar.id, motivoCancelamentoFatura);
    setFaturaParaCancelar(null);
    setMotivoCancelamentoFatura('');
  };

  const handleSalvarServicoTecnico = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente) return;

    if (!servicoTecnicoNome.trim()) {
      toast.error('Informe o nome do técnico responsável.');
      return;
    }

    if (servicoTipo === 'outro' && !servicoObs.trim()) {
      toast.error('Quando selecionar "Outros", é obrigatório escrever a observação descrevendo o serviço.');
      return;
    }

    // 1. Verificar débitos em atraso e dias de atraso (mesma regra da Manutenção)
    const faturasDoCliente = mensalidades.filter(
      (m) => m.clienteId === cliente.id && m.status !== 'pago' && m.status !== 'cancelado'
    );
    const faturasAtrasadas = faturasDoCliente.filter((m) => {
      const sit = obterSituacaoMensalidade(m);
      return sit.tipo === 'em_atraso';
    });
    const totalDebitoAtrasado = faturasAtrasadas.reduce((acc, m) => acc + m.valorFinal, 0);
    const maxDiasAtraso = obterDiasAtrasoCliente(mensalidades, cliente.id);

    // REGRA: Mais de 10 dias de atraso -> NÃO ABRIR e informar pagamento
    if (maxDiasAtraso > 10) {
      setResultadoServico({
        status: 'bloqueado',
        diasAtraso: maxDiasAtraso,
        totalDebito: totalDebitoAtrasado,
        dataHoraAbertura: new Date().toISOString(),
      });
      toast.error('Serviço bloqueado: cliente possui mais de 10 dias de atraso.');
      return;
    }

    const tipoNormalizado: TipoServicoTecnico =
      (servicoTipo as string) === 'suporte_tecnico' ? 'suporte_visita' : servicoTipo;

    const descricoes: Record<TipoServicoTecnico, string> = {
      instalacao: 'Instalação de Assinante',
      ponto_adicional: 'Ponto Adicional de TV',
      suporte_visita: 'Visita / Suporte Técnico de TV',
      reativacao: 'Reativação Técnica de Sinal',
      outro: 'Outros Serviços Técnicos',
    };

    const novoServico = addServicoComissao({
      clienteId: cliente.id,
      clienteNome: cliente.nome,
      numeroContrato: cliente.numeroContrato,
      tipoServico: tipoNormalizado,
      tipoServicoDescricao: descricoes[tipoNormalizado] || obterDescricaoTipoServico(tipoNormalizado),
      tecnicoNome: servicoTecnicoNome.trim(),
      tecnicoTelefone: servicoTecnicoTelefone.trim() || undefined,
      valorComissao: 0,
      dataServico: servicoData,
      status: 'pago',
      observacoes: servicoObs.trim() || undefined,
    });

    setResultadoServico({
      status: 'sucesso',
      diasAtraso: maxDiasAtraso,
      totalDebito: totalDebitoAtrasado,
      servico: novoServico,
      dataHoraAbertura: new Date().toISOString(),
    });
    setAbaAtiva('servicos');
  };

  const handleConfirmarExclusaoServico = (e: React.FormEvent) => {
    e.preventDefault();
    if (!servicoParaExcluir) return;
    excluirServicoComissao(servicoParaExcluir.id, motivoExclusaoServico);
    setServicoParaExcluir(null);
    setMotivoExclusaoServico('');
  };

  const copiarTexto = (txt: string, label: string) => {
    navigator.clipboard.writeText(txt);
    toast.success(`${label} copiado!`);
  };

  return (
    <div className="space-y-6">
      {/* Barra Superior do Assinante com Identificação e Botões de Ação */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs space-y-4">
        {/* Identificação do Assinante e Navegação */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/clientes')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold text-xs shadow-2xs transition-colors cursor-pointer shrink-0"
              title="Voltar para a Lista de Clientes"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar
            </button>

            <div>
              <div className="flex items-center flex-wrap gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                  {cliente.numeroContrato}
                </span>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">{cliente.nome}</h1>

                {/* Status da Assinatura */}
                {cliente.statusSinal === 'ativo' && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" /> Ativo
                  </span>
                )}
                {cliente.statusSinal === 'bloqueado' && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Cortado
                  </span>
                )}
                {cliente.statusSinal === 'cancelado' && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 flex items-center gap-1">
                    <Ban className="w-3.5 h-3.5 text-slate-500" /> Cancelado
                  </span>
                )}

                {/* Indicador de Dias em Atraso */}
                {possuiAtraso && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-mono flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-rose-600" />
                    {diasAtrasoMax === 1 ? '1 dia em atraso' : `${diasAtrasoMax} dias em atraso`}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-500 mt-1 flex items-center flex-wrap gap-x-2.5 gap-y-1">
                <span>{cliente.tipoDocumento}: <strong className="font-mono text-slate-700 font-semibold">{cliente.documento}</strong></span>
                <span>&bull;</span>
                <span>Instalado em <strong className="text-slate-800 font-semibold">{formatDataBR(cliente.dataInstalacao)}</strong></span>
                {cliente.bloco && (
                  <>
                    <span>&bull;</span>
                    <span>Bloco: <strong className="text-slate-800 font-semibold">{cliente.bloco}</strong></span>
                  </>
                )}
                {cliente.telefone && (
                  <>
                    <span>&bull;</span>
                    <span>Tel: <strong className="font-mono text-slate-800">{formatarMascaraTelefone(cliente.telefone)}</strong></span>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Barra de Botões de Ação na Ordem, Cores e Formato Exatos do Print */}
        <div className="flex items-center flex-wrap gap-2 pt-3 border-t border-slate-100">
          {/* 1. Editar */}
          <button
            type="button"
            onClick={openModalEditar}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-md text-xs font-semibold border border-slate-300 shadow-2xs transition-colors cursor-pointer"
            title="Editar dados cadastrais e técnicos do assinante"
          >
            <Pencil className="w-3.5 h-3.5 text-slate-500" />
            Editar
          </button>

          {/* 2. Nova cobrança */}
          <button
            type="button"
            onClick={() => setModalNovaMensalidade(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0B132B] hover:bg-slate-900 text-white rounded-md text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            title="Emitir nova cobrança ou fatura"
          >
            <Plus className="w-3.5 h-3.5" />
            Nova cobrança
          </button>

          {/* 3. WhatsApp */}
          <button
            type="button"
            onClick={() => {
              setFaturaParaWhatsApp(undefined);
              setWhatsAppModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#25D366] hover:bg-[#1faa50] text-white rounded-md text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            title="Conversar ou notificar cliente no WhatsApp"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp
          </button>

          {/* 4. Histórico */}
          <button
            type="button"
            onClick={() => {
              setAbaAtiva('historico');
              toast.info('Exibindo histórico de transações e liquidações do cliente.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-md text-xs font-semibold border border-slate-300 shadow-2xs transition-colors cursor-pointer"
            title="Ver histórico de transações e alterações"
          >
            <History className="w-3.5 h-3.5 text-slate-500" />
            Histórico
          </button>

          {/* 4.1 Lembretes / Agenda */}
          <button
            type="button"
            onClick={() => {
              setAbaAtiva('lembretes');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 rounded-md text-xs font-semibold border border-amber-300 shadow-2xs transition-colors cursor-pointer"
            title="Ver e gerenciar agenda de lembretes do cliente"
          >
            <Bell className="w-3.5 h-3.5 text-amber-600" />
            Lembretes
          </button>

          {/* 5. Alterar status */}
          <div className="relative inline-block text-left">
            <button
              type="button"
              onClick={() => {
                setMenuStatusOpen(!menuStatusOpen);
                setMenuMaisAcoesOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-md text-xs font-semibold border border-slate-300 shadow-2xs transition-colors cursor-pointer"
              title="Alterar status da assinatura do cliente"
            >
              Alterar status
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {menuStatusOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setMenuStatusOpen(false)}
                />
                <div className="absolute left-0 mt-1.5 w-44 rounded-lg bg-white shadow-lg border border-slate-200 py-1 z-30 divide-y divide-slate-100 text-xs">
                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuStatusOpen(false);
                        abrirModalStatus('ativo');
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span className="font-semibold text-slate-800">Ativo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuStatusOpen(false);
                        abrirModalStatus('bloqueado');
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-rose-50 text-slate-700 hover:text-rose-800 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span className="font-semibold text-slate-800">Cortado</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuStatusOpen(false);
                        abrirModalStatus('cancelado');
                      }}
                      className="w-full text-left px-3.5 py-2 hover:bg-slate-100 text-slate-700 flex items-center gap-2.5 cursor-pointer transition-colors"
                    >
                      <Ban className="w-4 h-4 text-slate-500" />
                      <span className="font-semibold text-slate-800">Cancelado</span>
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Mais opções */}
          <div className="relative inline-block text-left">
            <button
              type="button"
              onClick={() => {
                setMenuMaisAcoesOpen(!menuMaisAcoesOpen);
                setMenuStatusOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 rounded-md text-xs font-semibold border border-slate-300 shadow-2xs transition-colors cursor-pointer"
              title="Mais ações para este assinante"
            >
              <MoreHorizontal className="w-4 h-4 text-slate-500" />
            </button>

            {menuMaisAcoesOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setMenuMaisAcoesOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-52 rounded-lg bg-white shadow-lg border border-slate-200 py-1 z-30 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setModalNovoServicoOpen(true);
                      setMenuMaisAcoesOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2 cursor-pointer"
                  >
                    <Wrench className="w-4 h-4 text-slate-500" />
                    Lançar Serviço Técnico
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAbaAtiva('dados_eventos');
                      setMenuMaisAcoesOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-50 text-slate-700 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-slate-500" />
                    Ficha Cadastral Completa
                  </button>
                  <div className="border-t border-slate-100 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setModalExcluirClienteOpen(true);
                      setMenuMaisAcoesOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 text-rose-600" />
                    Excluir Assinante
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Cards de Métricas Principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* 1. Valor Mensal (substitui pacote e planos, sem 1 tela) */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Valor Mensal</span>
            <CreditCard className="w-4 h-4 text-slate-500" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatBRL(cliente.valorMensalidadePlano)}
          </p>
          <span className="text-[11px] text-slate-500 mt-0.5 block">
            Vencimento todo dia <strong className="text-slate-800">{cliente.diaVencimento || 10}</strong>
          </span>
        </div>

        {/* 2. Faturas Pendentes */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Faturas Pendentes</span>
              <Receipt className="w-4 h-4 text-rose-500" />
            </div>
            <p className="text-xl font-bold font-mono tabular-nums text-rose-700 mt-1.5">{formatBRL(valorTotalEmAbertoCard)}</p>
            <span className="text-[11px] text-slate-500 flex items-center justify-between mt-0.5">
              <span>Total aberto</span>
              {possuiAtraso && (
                <span className="text-rose-700 font-semibold font-mono">{diasAtrasoMax} dias vencido</span>
              )}
            </span>
          </div>

          {valorTotalEmAbertoCard > 121 && (
            <button
              type="button"
              onClick={() => setModalNegociarOpen(true)}
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              title="Negociar dívida em aberto (entrada + parcelamento ou desconto para quitação total)"
            >
              <Handshake className="w-3.5 h-3.5" />
              Negociar
            </button>
          )}
        </div>

        {/* 3. Total Já Pago */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Histórico Pago</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">{formatBRL(cliente.totalPago)}</p>
          <span className="text-[11px] text-slate-500 mt-0.5 block">Receita acumulada</span>
        </div>

        {/* 4. Situação da Assinatura (substitui comandos de sinal) */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Situação da Assinatura</span>
            <ShieldCheck className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-1.5">
            {cliente.statusSinal === 'cancelado' ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md">
                <Ban className="w-3.5 h-3.5 text-slate-500" /> Cancelado
              </span>
            ) : cliente.statusSinal === 'bloqueado' ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-md">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> Cortado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" /> Ativo
              </span>
            )}
          </div>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {cliente.statusSinal === 'cancelado'
              ? `Cancelado (${formatDataBR(cliente.dataAlteracaoStatus || cliente.dataCadastro)})`
              : cliente.statusSinal === 'bloqueado'
              ? `Cortado (${formatDataBR(cliente.dataAlteracaoStatus || cliente.dataCadastro)})`
              : `Ativo (${formatDataBR(cliente.dataAlteracaoStatus || cliente.dataInstalacao || cliente.dataCadastro)})`}
          </span>
          {cliente.motivoStatus && (
            <span className="text-[11px] text-slate-700 font-semibold mt-1 block truncate" title={cliente.motivoStatus}>
              Motivo: <strong className="text-slate-900">{cliente.motivoStatus}</strong>
            </span>
          )}
          {cliente.observacaoStatus && (
            <span className="text-[10px] text-blue-700 font-medium italic mt-0.5 block truncate" title={cliente.observacaoStatus}>
              Obs: {cliente.observacaoStatus}
            </span>
          )}
        </div>
      </div>

      {/* Barra Cinza de Navegação */}
      <div className="bg-slate-100 rounded-xl p-1.5 flex items-center gap-1.5 overflow-x-auto text-xs shadow-2xs border border-slate-200/70">
        {[
          { id: 'dados_eventos', label: 'Dados e Eventos', icon: FileText },
          { id: 'mensalidades', label: 'Mensalidades', icon: Receipt },
          { id: 'historico', label: 'Histórico', icon: History },
          { id: 'lembretes', label: 'Lembretes', icon: Bell },
          { id: 'manutencao', label: 'Manutenção', icon: Wrench },
          { id: 'servicos', label: 'Serviços', icon: Layers },
        ].map((tab) => {
          const IconComp = tab.icon;
          const isAtiva = abaAtiva === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAbaAtiva(tab.id as any)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold whitespace-nowrap transition-all cursor-pointer ${
                isAtiva
                  ? 'bg-white text-slate-900 shadow-2xs font-bold border border-slate-200/80'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <IconComp className={`w-3.5 h-3.5 ${isAtiva ? 'text-slate-900' : 'text-slate-500'}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Conteúdo da Aba Ativa */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="p-5 sm:p-6">
          {/* ABA: MENSALIDADES */}
          {abaAtiva === 'mensalidades' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-blue-600" />
                    Mensalidades do Assinante
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Todas as mensalidades emitidas para este assinante com status de quitação e controle de atraso.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalNovaMensalidade(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Gerar Fatura
                  </button>
                </div>
              </div>

              {mensalidadesDoCliente.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold text-slate-600">Nenhuma fatura cadastrada para este assinante.</p>
                  <p className="mt-1">Clique em "Gerar Fatura" para emitir uma nova cobrança.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {mensalidadesDoCliente.map((m) => {
                    const situacao = obterSituacaoMensalidade(m);
                    return (
                      <div
                        key={m.id}
                        className="p-4 rounded-2xl bg-white hover:bg-slate-50/70 border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs transition-colors"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center flex-wrap gap-2">
                            <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                              Ref: {m.referencia}
                            </span>
                            <span className="text-slate-500 font-medium">({m.formaPagamento || 'PIX'})</span>

                            <span
                              className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold inline-flex items-center gap-1.5 ${situacao.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${situacao.dotClass}`} />
                              {situacao.label}
                            </span>

                            {situacao.tipo === 'em_atraso' && situacao.diasAtraso ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100 border border-rose-300 px-2 py-0.5 rounded">
                                <Clock className="w-3 h-3 text-rose-600" />
                                {situacao.diasAtraso === 1 ? '1 dia de atraso' : `${situacao.diasAtraso} dias de atraso`}
                              </span>
                            ) : null}

                            {m.diferencaOrigem && (
                              <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded">
                                {m.diferencaOrigem}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                            <span>
                              Vencimento:{' '}
                              <strong className="text-slate-800">{formatDataBR(m.vencimento)}</strong>
                            </span>
                            <span>&bull;</span>
                            <span>
                              Valor Original: <strong>{formatBRL(m.valorOriginal)}</strong>
                            </span>
                            <span>&bull;</span>
                            <span>
                              Valor Final:{' '}
                              <strong className="text-slate-900 font-black">{formatBRL(m.valorFinal)}</strong>
                            </span>
                            {m.dataPagamento && (
                              <>
                                <span>&bull;</span>
                                <span className="text-emerald-700 font-bold">
                                  Liquidado em {formatDataBR(m.dataPagamento)}
                                </span>
                              </>
                            )}
                            {m.endToEndId && (
                              <>
                                <span>&bull;</span>
                                <span className="font-mono text-slate-600">Pix: {m.endToEndId.slice(0, 16)}...</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Ações da Fatura */}
                        <div className="flex items-center flex-wrap gap-2">
                          {m.status !== 'pago' && m.status !== 'cancelado' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setFaturaParaWhatsApp(m);
                                  setWhatsAppModalOpen(true);
                                }}
                                title="Enviar lembrete ou cobrança no WhatsApp"
                                className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer"
                              >
                                <MessageCircle className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setModalBaixaMensalidade(m)}
                                className="px-3.5 py-2 rounded-xl bg-[#0B132B] hover:bg-slate-900 text-white font-bold transition-all shadow-xs text-xs cursor-pointer"
                              >
                                Dar Baixa
                              </button>

                              <button
                                type="button"
                                onClick={() => setFaturaParaCancelar(m)}
                                title="Cancelar esta fatura"
                                className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 transition-colors cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          )}

                          {m.status === 'pago' && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                                Quitado
                              </span>
                              <button
                                type="button"
                                onClick={() => setReciboModalDados(criarReciboDeMensalidade(m, cliente))}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 transition-colors cursor-pointer shadow-2xs"
                                title="Visualizar, imprimir ou enviar recibo por WhatsApp"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                Recibo
                              </button>
                              <button
                                type="button"
                                onClick={() => setFaturaParaDesfazer(m)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 transition-colors cursor-pointer shadow-2xs"
                                title="Desfazer baixa desta fatura (estorno)"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Desfazer Baixa
                              </button>
                            </div>
                          )}

                          {m.status === 'cancelado' && (
                            <span className="text-xs font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-3 py-1.5 rounded-xl">
                              Cancelada
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ABA: DADOS E EVENTOS */}
          {abaAtiva === 'dados_eventos' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600" />
                    Ficha Cadastral e Dados do Assinante
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Informações cadastrais, valores mensais e endereço de instalação.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTextoObs('');
                    setModalObsOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs transition-colors cursor-pointer"
                  title="Adicionar observação ao assinante"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Adicionar Observação
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Dados Pessoais & Contato */}
                <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-3 text-xs">
                  <h4 className="font-extrabold text-slate-900 uppercase tracking-wider text-[11px] text-slate-500">
                    Dados de Identificação &amp; Contato
                  </h4>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Nome Completo:</span>
                    <span className="font-bold text-slate-900">{cliente.nome}</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Número de Contrato:</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-blue-700">{cliente.numeroContrato}</span>
                      <button
                        type="button"
                        onClick={() => copiarTexto(cliente.numeroContrato, 'Contrato')}
                        className="text-slate-400 hover:text-slate-700 p-0.5"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">{cliente.tipoDocumento}:</span>
                    <span className="font-mono font-semibold text-slate-800">{cliente.documento}</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Telefone:</span>
                    <span className="font-bold text-slate-900">{cliente.telefone || '—'}</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">E-mail:</span>
                    <span className="text-slate-800">{cliente.email || '—'}</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">Data de Cadastro:</span>
                    <span className="text-slate-800 font-medium">{formatDataBR(cliente.dataCadastro)}</span>
                  </div>
                </div>

                {/* Dados da Assinatura & Mensalidade (Substitui pacotes/planos e telas) */}
                <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-3 text-xs">
                  <h4 className="font-extrabold text-slate-900 uppercase tracking-wider text-[11px] text-slate-500">
                    Condições da Assinatura &amp; Mensalidade
                  </h4>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Valor Mensal:</span>
                    <span className="font-mono font-bold text-slate-900 text-sm">{formatBRL(cliente.valorMensalidadePlano)}</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Dia de Vencimento:</span>
                    <span className="font-bold text-slate-900">Todo dia {cliente.diaVencimento || 10}</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Data da Instalação:</span>
                    <span className="font-bold text-emerald-800">{formatDataBR(cliente.dataInstalacao)}</span>
                  </div>

                  <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                    <span className="text-slate-500">Situação do Contrato:</span>
                    <span className={`font-bold px-2.5 py-0.5 rounded text-[11px] ${
                      cliente.statusSinal === 'cancelado'
                        ? 'bg-slate-200 text-slate-700'
                        : cliente.statusSinal === 'bloqueado'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {cliente.statusSinal === 'cancelado' ? 'Cancelado' : cliente.statusSinal === 'bloqueado' ? 'Cortado' : 'Ativo'}
                    </span>
                  </div>

                  {cliente.motivoStatus && (
                    <div className="flex items-center justify-between py-1.5 border-b border-slate-200/60">
                      <span className="text-slate-500">
                        Motivo ({cliente.statusSinal === 'cancelado' ? 'Cancelamento' : cliente.statusSinal === 'bloqueado' ? 'Corte' : 'Ativação'}):
                      </span>
                      <span className="font-semibold text-slate-900 text-right max-w-xs">{cliente.motivoStatus}</span>
                    </div>
                  )}

                  {cliente.observacaoStatus && (
                    <div className="py-1.5 border-b border-slate-200/60 space-y-1">
                      <span className="text-slate-500 block">Observação do Status:</span>
                      <p className="font-medium text-slate-800 bg-white p-2.5 rounded-xl border border-slate-200 text-[11px] leading-relaxed">
                        {cliente.observacaoStatus}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-slate-500">
                      Data do Evento ({cliente.statusSinal === 'cancelado' ? 'Cancelado' : cliente.statusSinal === 'bloqueado' ? 'Cortado' : 'Ativo'}):
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-slate-900 font-mono">
                        {formatDataHoraBR(cliente.dataAlteracaoStatus || cliente.dataInstalacao || cliente.dataCadastro)}
                      </span>
                      <button
                        type="button"
                        onClick={() => abrirModalStatus(cliente.statusSinal === 'bloqueado' ? 'bloqueado' : cliente.statusSinal === 'cancelado' ? 'cancelado' : 'ativo')}
                        className="text-slate-400 hover:text-blue-600 p-0.5 transition-colors cursor-pointer"
                        title="Alterar status ou ajustar data do evento"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Endereço de Instalação */}
              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-2 text-xs">
                <h4 className="font-extrabold text-slate-900 uppercase tracking-wider text-[11px] text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-500" /> Endereço de Instalação
                </h4>
                <p className="text-slate-800 font-medium leading-relaxed">
                  {cliente.endereco}
                  {cliente.bloco ? ` - Bloco/Apto: ${cliente.bloco}` : ''}
                </p>
                <p className="text-slate-500">
                  {cliente.cidade || 'São Paulo'} - {cliente.estado || 'SP'} {cliente.cep ? `(CEP: ${cliente.cep})` : ''}
                </p>
              </div>
            </div>
          )}

          {/* ABA 3: SERVIÇOS TÉCNICOS (MESMO PADRÃO DA ABA MANUTENÇÃO) */}
          {abaAtiva === 'servicos' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Serviços</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    O sistema verifica débito em atraso antes de abrir
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setServicoObs('');
                    setServicoTecnicoTelefone('');
                    setResultadoServico(null);
                    setModalNovoServicoOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors shadow-xs cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  Solicitar serviço
                </button>
              </div>

              {servicosDoCliente.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                  <Wrench className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-700">Nenhum serviço técnico solicitado para este cliente.</p>
                  <p className="text-slate-500 max-w-sm mx-auto">
                    Clique no botão acima para registrar ponto adicional, instalação, visita ou outros serviços com verificação automática de débitos.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {servicosDoCliente.map((s) => {
                    const descTipo =
                      s.tipoServicoDescricao || obterDescricaoTipoServico(s.tipoServico);
                    return (
                      <div key={s.id} className="py-3.5 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center flex-wrap gap-2.5">
                            <span className="font-bold text-slate-900 text-sm">
                              {formatDataBR(s.dataServico)}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                              {descTipo}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const txt = `SERVIÇO ABERTO\nCliente: ${cliente.nome}\nServiço: ${descTipo}\nTécnico: ${s.tecnicoNome}\nObservações: ${s.observacoes || 'Padrão do atendimento'}\nEndereço: ${getEnderecoFormatadoCompleto()}\nTelefone: ${cliente.telefone || 'Não informado'}\nData da OS: ${formatDataBR(s.dataServico)}`;
                                copiarTexto(txt, 'Resumo da OS');
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                              title="Copiar resumo por escrito para enviar ao técnico"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              Copiar OS
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const atendenteNome =
                                  user && typeof user === 'object' ? user.name : 'Atendente';
                                setOrdemServicoModalDados(
                                  criarOrdemServicoDeServico(s, cliente, atendenteNome)
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                              title="Abrir Ordem de Serviço completa (Imprimir / WhatsApp)"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Ordem de Serviço
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setMotivoExclusaoServico('');
                                setServicoParaExcluir(s);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-rose-700 hover:text-rose-900 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                              title="Apagar lançamento incorreto (mantém tudo na aba Histórico)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Apagar
                            </button>
                          </div>
                        </div>

                        {s.observacoes && (
                          <p className="text-sm text-slate-800 font-normal">
                            {s.observacoes}
                          </p>
                        )}
                        <p className="text-xs text-slate-400">
                          Técnico: {s.tecnicoNome}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ABA: HISTÓRICO GERAL DO CLIENTE */}
          {abaAtiva === 'historico' && (
            <div className="space-y-4">
              {/* Cabeçalho da Aba de Histórico com Ações Rápidas */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-600" />
                    Histórico Geral do Assinante
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Registro de observações, alterações de status e motivos, trocas de endereço e titularidades, e liquidações.
                  </p>
                </div>

                <div className="flex items-center flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setModalObsOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold border border-blue-200 transition-colors cursor-pointer"
                    title="Adicionar observação que será salva no histórico"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    + Observação
                  </button>

                  <button
                    type="button"
                    onClick={() => abrirModalStatus(cliente.statusSinal)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-300 transition-colors cursor-pointer"
                    title="Alterar status do cliente com motivo e data"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Alterar Status
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNovoEndereco(cliente.endereco || '');
                      setNovoBloco(cliente.bloco || '');
                      setTrocaBlocoAutoPreenchido(false);
                      setTrocaSugestoesRuasAbertas(false);
                      setTrocaCadastroNovaRuaAberto(false);
                      setModalTrocaEnderecoOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200 transition-colors cursor-pointer"
                    title="Registrar histórico de troca de endereço"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Trocar Endereço
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setNovoTitularNome(cliente.nome || '');
                      setNovoTitularDoc(cliente.documento || '');
                      setNovoTitularTelefone(cliente.telefone || '');
                      setNovoTitularEmail(cliente.email || '');
                      setModalTrocaTitularidadeOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold border border-purple-200 transition-colors cursor-pointer"
                    title="Registrar histórico de troca de titularidade"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Trocar Titularidade
                  </button>
                </div>
              </div>

              {/* Barra de Filtros por Categoria de Histórico */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                <button
                  type="button"
                  onClick={() => setFiltroHistorico('todos')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'todos'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  Todos
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'todos' ? 'bg-slate-700 text-slate-100' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.todos}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('observacao')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'observacao'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <MessageSquarePlus className="w-3 h-3" />
                  Observações
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'observacao' ? 'bg-blue-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.observacao}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('mudanca_status')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'mudanca_status'
                      ? 'bg-slate-800 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <ShieldCheck className="w-3 h-3" />
                  Mudança de Status
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'mudanca_status' ? 'bg-slate-950 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.mudanca_status}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('troca_endereco')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'troca_endereco'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  Troca de Endereço
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'troca_endereco' ? 'bg-amber-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.troca_endereco}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('troca_titularidade')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'troca_titularidade'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <UserCheck className="w-3 h-3" />
                  Troca de Titularidade
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'troca_titularidade' ? 'bg-purple-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.troca_titularidade}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('liquidacao_pix')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'liquidacao_pix'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <CreditCard className="w-3 h-3" />
                  Liquidações Pix
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'liquidacao_pix' ? 'bg-emerald-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.liquidacao_pix}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('lembrete')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'lembrete'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <Bell className="w-3 h-3" />
                  Lembretes &amp; Agenda
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'lembrete' ? 'bg-amber-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.lembrete}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('manutencao')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'manutencao'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <Wrench className="w-3 h-3" />
                  Manutenção
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'manutencao' ? 'bg-blue-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.manutencao}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('negociacao')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'negociacao'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <Handshake className="w-3 h-3" />
                  Negociações
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'negociacao' ? 'bg-amber-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.negociacao}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltroHistorico('servico_tecnico')}
                  className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    filtroHistorico === 'servico_tecnico'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  }`}
                >
                  <Wrench className="w-3 h-3" />
                  Serviços Técnicos
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroHistorico === 'servico_tecnico' ? 'bg-indigo-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                    {contagemHistorico.servico_tecnico}
                  </span>
                </button>
              </div>

              {/* Lista Cronológica de Eventos do Histórico */}
              {eventosFiltrados.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                  <History className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-700">Nenhum evento registrado nesta categoria de histórico.</p>
                  <p className="text-slate-500 max-w-md mx-auto">
                    Use os botões de ação acima para registrar uma observação, alterar o status com motivo, ou registrar troca de endereço e titularidade.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {eventosFiltrados.map((item) => {
                    const isStatus = item.tipo === 'mudanca_status';
                    const isObs = item.tipo === 'observacao';
                    const isEnd = item.tipo === 'troca_endereco';
                    const isTit = item.tipo === 'troca_titularidade';
                    const isPix = item.tipo === 'liquidacao_pix';
                    const isLembrete = item.tipo === 'lembrete';
                    const isManutencao = item.tipo === 'manutencao';
                    const isNegociacao = item.tipo === 'negociacao';
                    const isServicoTecnico = item.tipo === 'servico_tecnico';

                    const borderAccent = isObs
                      ? 'border-l-4 border-l-blue-500'
                      : isStatus
                      ? item.statusNovo === 'ativo'
                        ? 'border-l-4 border-l-emerald-500'
                        : item.statusNovo === 'cancelado'
                        ? 'border-l-4 border-l-slate-500'
                        : 'border-l-4 border-l-rose-500'
                      : isEnd
                      ? 'border-l-4 border-l-amber-500'
                      : isTit
                      ? 'border-l-4 border-l-purple-500'
                      : isLembrete
                      ? 'border-l-4 border-l-amber-500'
                      : isManutencao
                      ? 'border-l-4 border-l-sky-500'
                      : isNegociacao
                      ? 'border-l-4 border-l-amber-600'
                      : isServicoTecnico
                      ? 'border-l-4 border-l-indigo-500'
                      : 'border-l-4 border-l-emerald-500';

                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5 text-xs transition-shadow hover:shadow-sm ${borderAccent}`}
                      >
                        {/* Linha superior: Tipo, Título e Data/Hora */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                          <div className="flex items-center flex-wrap gap-2">
                            {/* Badge do Tipo */}
                            {isObs && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 font-bold text-[11px]">
                                <MessageSquarePlus className="w-3 h-3" />
                                Observação
                              </span>
                            )}
                            {isStatus && (
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-bold text-[11px] ${
                                item.statusNovo === 'ativo'
                                   ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                   : item.statusNovo === 'cancelado'
                                   ? 'bg-slate-100 text-slate-700 border border-slate-300'
                                   : 'bg-rose-50 text-rose-700 border border-rose-200'
                              }`}>
                                <ShieldCheck className="w-3 h-3" />
                                Mudança de Status
                              </span>
                            )}
                            {isEnd && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
                                <MapPin className="w-3 h-3" />
                                Troca de Endereço
                              </span>
                            )}
                            {isTit && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-bold text-[11px]">
                                <UserCheck className="w-3 h-3" />
                                Troca de Titularidade
                              </span>
                            )}
                            {isPix && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px]">
                                <CreditCard className="w-3 h-3" />
                                Liquidação Pix
                              </span>
                            )}
                            {isLembrete && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
                                <Bell className="w-3 h-3 text-amber-600" />
                                Lembrete / Agenda
                              </span>
                            )}
                            {isManutencao && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200 font-bold text-[11px]">
                                <Wrench className="w-3 h-3 text-sky-600" />
                                Manutenção
                              </span>
                            )}
                            {isNegociacao && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
                                <Handshake className="w-3 h-3 text-amber-600" />
                                Negociação
                              </span>
                            )}
                            {isServicoTecnico && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold text-[11px]">
                                <Wrench className="w-3 h-3 text-indigo-600" />
                                Serviço Técnico
                              </span>
                            )}

                            <span className="font-extrabold text-slate-900 text-xs">{item.titulo}</span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-mono text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-200 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" />
                              {formatDataHoraBR(item.dataHora)}
                            </span>
                          </div>
                        </div>

                        {/* Operador / Atendente */}
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            Atendente / Operador: <strong className="text-slate-800">{item.usuarioNome || 'Atendente'}</strong>
                          </span>
                        </div>

                        {/* Corpo com Detalhes específicos por tipo */}
                        {isStatus && (
                          <div className="space-y-2 pt-1">
                            {/* Transição de Status */}
                            {(item.statusAnterior || item.statusNovo) && (
                              <div className="flex items-center gap-2 text-xs">
                                <span className="text-slate-500 font-medium">Situação:</span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-semibold capitalize">
                                  {item.statusAnterior === 'bloqueado' ? 'Cortado' : item.statusAnterior || 'Anterior'}
                                </span>
                                <ArrowRight className="w-3 h-3 text-slate-400" />
                                <span className={`px-2 py-0.5 rounded font-bold capitalize border ${
                                  item.statusNovo === 'ativo'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : item.statusNovo === 'cancelado'
                                    ? 'bg-slate-100 text-slate-800 border-slate-300'
                                    : 'bg-rose-50 text-rose-800 border-rose-300'
                                }`}>
                                  {item.statusNovo === 'bloqueado' ? 'Cortado' : item.statusNovo || 'Novo'}
                                </span>
                              </div>
                            )}

                            {/* Caixa com o Motivo da Troca de Status */}
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                Motivo da Troca de Status:
                              </span>
                              <p className="text-slate-900 font-medium italic leading-relaxed">
                                "{item.motivo || 'Motivo não informado pelo atendente'}"
                              </p>
                            </div>

                            {/* Caixa com a Observação no Status (se houver) */}
                            {item.observacao && (
                              <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-200 text-xs space-y-0.5">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">
                                  Observação Registrada no Status:
                                </span>
                                <p className="text-slate-800 font-medium whitespace-pre-line leading-relaxed">
                                  {item.observacao}
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        {isObs && (
                          <div className="p-3 rounded-xl bg-blue-50/40 border border-blue-100 text-xs text-slate-800 whitespace-pre-line font-mono leading-relaxed">
                            {item.descricao}
                          </div>
                        )}

                        {isEnd && (
                          <div className="space-y-2 pt-1">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-amber-50/50 border border-amber-200/70 text-xs">
                              <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                  Endereço Anterior:
                                </span>
                                <span className="text-slate-600 line-through">
                                  {item.enderecoAnterior || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold uppercase text-amber-800 block">
                                  Novo Endereço:
                                </span>
                                <span className="text-slate-900 font-bold">
                                  {item.enderecoNovo}
                                </span>
                              </div>
                            </div>
                            {item.motivo && (
                              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">Motivo:</span>
                                <p className="text-slate-800 font-medium italic">"{item.motivo}"</p>
                              </div>
                            )}
                          </div>
                        )}

                        {isTit && (
                          <div className="space-y-2 pt-1">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-purple-50/50 border border-purple-200/70 text-xs">
                              <div>
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">
                                  Titular Anterior:
                                </span>
                                <span className="text-slate-600 line-through">
                                  {item.titularAnterior} {item.documentoAnterior ? `(${item.documentoAnterior})` : ''}
                                </span>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold uppercase text-purple-800 block">
                                  Novo Titular:
                                </span>
                                <span className="text-slate-900 font-bold">
                                  {item.titularNovo} {item.documentoNovo ? `(${item.documentoNovo})` : ''}
                                </span>
                              </div>
                            </div>
                            {item.motivo && (
                              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                                <span className="text-[10px] font-bold uppercase text-slate-400 block">Motivo:</span>
                                <p className="text-slate-800 font-medium italic">"{item.motivo}"</p>
                              </div>
                            )}
                          </div>
                        )}

                        {isPix && item.detalhesExtras && (
                          <div className="space-y-2 pt-1">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600">
                              {item.detalhesExtras.endToEndId && (
                                <div className="sm:col-span-2 flex items-center gap-1.5 bg-slate-50 p-2 rounded-lg font-mono">
                                  <span className="text-slate-400 font-sans">EndToEndId:</span>
                                  <span className="font-bold text-slate-800 truncate">{item.detalhesExtras.endToEndId}</span>
                                  <button
                                    type="button"
                                    onClick={() => copiarTexto(item.detalhesExtras.endToEndId!, 'EndToEndId')}
                                    className="text-slate-400 hover:text-slate-700 ml-auto shrink-0 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                              <div>
                                <span className="text-slate-400">Valor Recebido:</span>{' '}
                                <strong className="text-emerald-700 font-bold">{formatBRL(item.detalhesExtras.valorRecebido)}</strong>
                              </div>
                              <div>
                                <span className="text-slate-400">Forma:</span>{' '}
                                <strong>{item.detalhesExtras.formaPagamento}</strong>
                              </div>
                              <div className="sm:col-span-2 text-emerald-700 font-bold flex items-center gap-1">
                                <CheckCircle className="w-3.5 h-3.5" /> Pagamento Liquidado com Sucesso
                              </div>
                            </div>
                          </div>
                        )}

                        {isLembrete && (
                          <div className="space-y-2 pt-1">
                            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-slate-800 space-y-1.5">
                              <div className="font-semibold text-amber-950 flex items-center gap-1.5">
                                <CalendarClock className="w-4 h-4 text-amber-600 shrink-0" />
                                <span>{item.descricao}</span>
                              </div>
                              {item.observacao && (
                                <div className="pt-1.5 border-t border-amber-200/60 text-[11px] text-slate-700">
                                  <strong className="text-amber-900">Observação / Retorno:</strong> {item.observacao}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {isManutencao && (
                          <div className="space-y-2 pt-1">
                            <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-200/80 text-xs text-slate-800 space-y-1.5">
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                <Wrench className="w-4 h-4 text-sky-600 shrink-0" />
                                <span>{item.descricao}</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {isServicoTecnico && (
                          <div className="space-y-2 pt-1">
                            <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200/80 text-xs text-slate-800 space-y-1.5">
                              <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                                <Wrench className="w-4 h-4 text-indigo-600 shrink-0" />
                                <span>{item.descricao}</span>
                              </div>
                              {item.observacao && (
                                <div className="pt-1.5 border-t border-indigo-200/60 text-[11px] text-slate-700">
                                  <strong className="text-indigo-900">Observações do Serviço:</strong> {item.observacao}
                                </div>
                              )}
                              {item.motivo && (
                                <div className="pt-1 border-t border-indigo-200/60 text-[11px] text-rose-700">
                                  <strong>Motivo da exclusão:</strong> {item.motivo}
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ABA: LEMBRETES & AGENDA */}
          {abaAtiva === 'lembretes' && (() => {
            const lembretesDesteCliente = lembretes.filter((l) => l.clienteId === cliente.id);
            const pendentes = lembretesDesteCliente.filter((l) => l.status === 'pendente');
            const realizados = lembretesDesteCliente.filter((l) => l.status === 'realizado');
            const reagendados = lembretesDesteCliente.filter((l) => l.status === 'reagendado');
            const cancelados = lembretesDesteCliente.filter((l) => l.status === 'cancelado');

            const filtrados = lembretesDesteCliente.filter((l) => {
              if (filtroStatusLembrete === 'todos') return true;
              return l.status === filtroStatusLembrete;
            });

            return (
              <div className="space-y-4">
                {/* Cabeçalho da Aba */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Bell className="w-4 h-4 text-amber-500" />
                      Agenda de Lembretes &amp; Compromissos
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Agendamentos de contatos, promessas de pagamento, confirmações e tarefas vinculadas ao assinante.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      const y = d.getFullYear();
                      const m = String(d.getMonth() + 1).padStart(2, '0');
                      const day = String(d.getDate()).padStart(2, '0');
                      setLembreteData(`${y}-${m}-${day}`);
                      setLembreteHora('');
                      setLembreteTipo('entrar_em_contato');
                      setLembreteDescricao('');
                      setModalNovoLembreteOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Novo Lembrete / Agendamento
                  </button>
                </div>

                {/* Métricas Rápidas */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">Total Agendados</span>
                    <strong className="text-lg font-extrabold text-slate-900">{lembretesDesteCliente.length}</strong>
                  </div>
                  <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200">
                    <span className="text-[10px] font-bold text-amber-700 uppercase block">Pendentes</span>
                    <strong className="text-lg font-extrabold text-amber-800">{pendentes.length}</strong>
                  </div>
                  <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200">
                    <span className="text-[10px] font-bold text-emerald-700 uppercase block">Concluídos</span>
                    <strong className="text-lg font-extrabold text-emerald-800">{realizados.length}</strong>
                  </div>
                  <div className="p-3 bg-purple-50/70 rounded-xl border border-purple-200">
                    <span className="text-[10px] font-bold text-purple-700 uppercase block">Reagendados / Cancelados</span>
                    <strong className="text-lg font-extrabold text-purple-800">{reagendados.length + cancelados.length}</strong>
                  </div>
                </div>

                {/* Barra de Filtro de Status */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setFiltroStatusLembrete('todos')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      filtroStatusLembrete === 'todos'
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    Todos
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroStatusLembrete === 'todos' ? 'bg-slate-700 text-slate-100' : 'bg-slate-200 text-slate-700'}`}>
                      {lembretesDesteCliente.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFiltroStatusLembrete('pendente')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      filtroStatusLembrete === 'pendente'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    Pendentes
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroStatusLembrete === 'pendente' ? 'bg-amber-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                      {pendentes.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFiltroStatusLembrete('realizado')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      filtroStatusLembrete === 'realizado'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    Realizados
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroStatusLembrete === 'realizado' ? 'bg-emerald-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                      {realizados.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFiltroStatusLembrete('reagendado')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      filtroStatusLembrete === 'reagendado'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    <CalendarSync className="w-3 h-3" />
                    Reagendados
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroStatusLembrete === 'reagendado' ? 'bg-indigo-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                      {reagendados.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFiltroStatusLembrete('cancelado')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                      filtroStatusLembrete === 'cancelado'
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    <XCircle className="w-3 h-3" />
                    Cancelados
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${filtroStatusLembrete === 'cancelado' ? 'bg-rose-800 text-white' : 'bg-slate-200 text-slate-700'}`}>
                      {cancelados.length}
                    </span>
                  </button>
                </div>

                {/* Lista de Cards de Lembretes */}
                {filtrados.length === 0 ? (
                  <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                    <Bell className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="font-semibold text-slate-700">Nenhum agendamento encontrado nesta visualização.</p>
                    <p className="text-slate-500 max-w-sm mx-auto">
                      Use o botão acima para registrar um retorno de ligação, confirmação de visita técnica ou promessa de quitação.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const d = new Date();
                        const y = d.getFullYear();
                        const m = String(d.getMonth() + 1).padStart(2, '0');
                        const day = String(d.getDate()).padStart(2, '0');
                        setLembreteData(`${y}-${m}-${day}`);
                        setLembreteHora('');
                        setLembreteTipo('entrar_em_contato');
                        setLembreteDescricao('');
                        setModalNovoLembreteOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold shadow-xs transition-colors cursor-pointer mt-2"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Criar Primeiro Agendamento
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filtrados.map((item) => {
                      const tipoInfo = getTipoEventoInfo(item.tipoEvento);
                      const IconTipo = tipoInfo.icon;
                      const isPendente = item.status === 'pendente';
                      const isRealizado = item.status === 'realizado';
                      const isReagendado = item.status === 'reagendado';
                      const isCancelado = item.status === 'cancelado';

                      const borderStatus = isRealizado
                        ? 'border-l-4 border-l-emerald-500'
                        : isPendente
                        ? 'border-l-4 border-l-amber-500'
                        : isReagendado
                        ? 'border-l-4 border-l-indigo-500'
                        : 'border-l-4 border-l-rose-400';

                      return (
                        <div
                          key={item.id}
                          className={`p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3 text-xs transition-shadow hover:shadow-sm ${borderStatus}`}
                        >
                          {/* Cabeçalho do Card */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                            <div className="flex items-center flex-wrap gap-2">
                              {/* Badge do Tipo de Evento */}
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-bold text-[11px] border ${tipoInfo.cor}`}>
                                <IconTipo className="w-3.5 h-3.5" />
                                {item.tipoEventoRotulo}
                              </span>

                              {/* Badge do Status */}
                              {isPendente && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-300 font-bold text-[10px]">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  Pendente
                                </span>
                              )}
                              {isRealizado && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold text-[10px]">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  Realizado
                                </span>
                              )}
                              {isReagendado && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-300 font-bold text-[10px]">
                                  <CalendarSync className="w-3 h-3 text-indigo-600" />
                                  Reagendado
                                </span>
                              )}
                              {isCancelado && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-300 font-bold text-[10px]">
                                  <XCircle className="w-3 h-3 text-rose-600" />
                                  Cancelado
                                </span>
                              )}
                            </div>

                            {/* Data e Hora Agendada */}
                            <div className="flex items-center gap-1.5 shrink-0 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                              <Calendar className="w-3.5 h-3.5 text-slate-500" />
                              <span className="font-bold text-slate-800">
                                {formatDataBR(item.dataAgendada)}
                              </span>
                              {item.horaAgendada && (
                                <span className="text-slate-500 font-medium">
                                  às {item.horaAgendada}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Descrição do que deve ser lembrado */}
                          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                              Descrição / O que providenciar:
                            </span>
                            <p className="text-slate-900 font-medium whitespace-pre-line leading-relaxed">
                              {item.descricao}
                            </p>
                          </div>

                          {/* Se Realizado ou Reagendado ou Cancelado */}
                          {isRealizado && (
                            <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1 text-xs">
                              <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Concluído por {item.concluidoPor || 'Atendente'} {item.dataConclusao ? `em ${formatDataHoraBR(item.dataConclusao)}` : ''}
                              </div>
                              {item.observacaoConclusao && (
                                <p className="text-slate-700 italic pl-5">
                                  "{item.observacaoConclusao}"
                                </p>
                              )}
                            </div>
                          )}

                          {isReagendado && (
                            <div className="p-2.5 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-1 text-xs">
                              <div className="flex items-center gap-1.5 text-indigo-900 font-bold text-[11px]">
                                <CalendarSync className="w-3.5 h-3.5" />
                                Data anterior: {formatDataBR(item.dataAnteriorReagendada)} &bull; Reagendado para {formatDataBR(item.dataAgendada)}
                              </div>
                              {item.motivoReagendamento && (
                                <p className="text-slate-700 italic pl-5">
                                  Motivo: "{item.motivoReagendamento}"
                                </p>
                              )}
                            </div>
                          )}

                          {isCancelado && (
                            <div className="p-2.5 bg-rose-50/70 border border-rose-200 rounded-xl space-y-1 text-xs">
                              <div className="flex items-center gap-1.5 text-rose-800 font-bold text-[11px]">
                                <XCircle className="w-3.5 h-3.5" />
                                Compromisso Cancelado
                              </div>
                              {item.observacaoConclusao && (
                                <p className="text-slate-700 italic pl-5">
                                  Motivo: "{item.observacaoConclusao}"
                                </p>
                              )}
                            </div>
                          )}

                          {/* Rodapé com Informações de Criação e Botões de Ação */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                            <span className="text-slate-500">
                              Agendado por: <strong className="text-slate-700">{item.criadoPor}</strong> em {formatDataHoraBR(item.dataCriacao)}
                            </span>

                            <div className="flex items-center gap-1.5 flex-wrap">
                              {(isPendente || isReagendado) && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setModalConcluirLembrete(item);
                                      setObsConclusaoLembrete('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    Marcar como Realizado
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setModalReagendarLembrete(item);
                                      const d = new Date();
                                      const y = d.getFullYear();
                                      const m = String(d.getMonth() + 1).padStart(2, '0');
                                      const day = String(d.getDate()).padStart(2, '0');
                                      setNovaDataReagendamento(`${y}-${m}-${day}`);
                                      setNovaHoraReagendamento(item.horaAgendada || '');
                                      setMotivoReagendamento('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer border border-slate-300"
                                  >
                                    <CalendarSync className="w-3 h-3" />
                                    Reagendar
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setModalCancelarLembrete(item);
                                      setMotivoCancelamentoLembrete('');
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 bg-white hover:bg-rose-50 text-rose-600 rounded-lg text-xs font-semibold transition-colors cursor-pointer border border-rose-200"
                                  >
                                    <XCircle className="w-3 h-3" />
                                    Cancelar
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm('Deseja realmente remover este agendamento?')) {
                                    excluirLembrete(item.id);
                                  }
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer ml-1"
                                title="Excluir Lembrete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ABA: MANUTENÇÃO */}
          {abaAtiva === 'manutencao' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Manutenção</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    O sistema verifica débito em atraso antes de abrir
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMotivoManutencao('');
                    setResultadoManutencao(null);
                    setModalManutencaoOpen(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors shadow-xs cursor-pointer"
                >
                  <Wrench className="w-4 h-4" />
                  Solicitar manutenção
                </button>
              </div>

              {(!cliente.manutencoes || cliente.manutencoes.length === 0) ? (
                <div className="text-center py-12 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                  <Wrench className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-700">Nenhuma manutenção solicitada para este cliente.</p>
                  <p className="text-slate-500 max-w-sm mx-auto">
                    Clique no botão acima para registrar um novo pedido de manutenção técnica com verificação automática de débitos.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {cliente.manutencoes.map((item) => (
                    <div key={item.id} className="py-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="font-bold text-slate-900 text-sm">
                            {formatDataHoraBR(item.dataHoraAbertura)}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-600 border border-sky-200">
                            Aberta
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const txt = `MANUTENÇÃO ABERTA\nCliente: ${cliente.nome}\nMotivo: ${item.motivo}\nEndereço: ${getEnderecoFormatadoCompleto()}\nTelefone: ${cliente.telefone || 'Não informado'}\nData e hora da abertura OS: ${formatDataHoraBR(item.dataHoraAbertura)}`;
                            copiarTexto(txt, 'Resumo da manutenção');
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                          title="Copiar dados para enviar ao técnico"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Copiar OS
                        </button>
                      </div>
                      <p className="text-sm text-slate-800 font-normal">
                        {item.motivo}
                      </p>
                      <p className="text-xs text-slate-400">
                        por {item.abertoPor}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* MODAL: NOVA MENSALIDADE */}
      {modalNovaMensalidade && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 pt-5 pb-3 shrink-0">
              <h3 className="text-base font-extrabold text-slate-900">Nova Fatura para {cliente.nome}</h3>
              <button
                type="button"
                onClick={() => setModalNovaMensalidade(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCriarMensalidade} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Mês de Referência *</label>
                  <input
                    type="text"
                    required
                    value={referencia}
                    onChange={(e) => setReferencia(e.target.value)}
                    placeholder="Ex: 11/2026"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Valor da Mensalidade (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Data de Vencimento *</label>
                  <input
                    type="date"
                    required
                    value={vencimento}
                    onChange={(e) => setVencimento(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Forma de Cobrança</label>
                  <select
                    value={forma}
                    onChange={(e) => setForma(e.target.value as any)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900 font-medium"
                  >
                    <option value="PIX">PIX (Instantâneo / QR Code)</option>
                    <option value="Boleto">Boleto Bancário</option>
                    <option value="Cartao">Cartão de Crédito</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setModalNovaMensalidade(false)}
                  className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-medium hover:bg-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
                >
                  Emitir Fatura
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR CADASTRO DO ASSINANTE */}
      {modalEditarOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto text-xs">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div>
                <h2 className="text-base font-bold text-slate-900">Editar Cadastro do Assinante</h2>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono">{cliente.numeroContrato}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalEditarOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarEdicaoCliente} className="p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Nome Completo *</label>
                  <input
                    type="text"
                    required
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">CPF / CNPJ *</label>
                  <input
                    type="text"
                    required
                    value={editDoc}
                    onChange={(e) => setEditDoc(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Telefone *</label>
                  <input
                    type="text"
                    required
                    value={editTelefone}
                    onChange={(e) => setEditTelefone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">E-mail</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              {(() => {
                const editBlocoManualNaoCorumba = Boolean(
                  editBloco && !isBlocoCorumba(editBloco) && !editBlocoAutoPreenchido
                );
                const editRuaMatch = !editBlocoManualNaoCorumba
                  ? buscarRuaCorumba(editEndereco, ruasCorumba)
                  : null;
                const editSugestoes = !editBlocoManualNaoCorumba
                  ? sugerirRuasCorumba(editEndereco, ruasCorumba, editBloco)
                  : [];

                return (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2 relative">
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-slate-700 font-semibold">
                            Endereço de Instalação
                          </label>
                          {!editBlocoManualNaoCorumba && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditNovaRuaNome(editEndereco.trim());
                                setEditNovaRuaBloco(
                                  isBlocoCorumba(editBloco)
                                    ? (editBloco as BlocoCorumba)
                                    : 'CORUMBA 1'
                                );
                                setEditCadastroNovaRuaAberto((prev) => !prev);
                                setEditSugestoesRuasAbertas(false);
                              }}
                              className="text-[10px] font-bold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Cadastrar rua (Corumbá)
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          value={editEndereco}
                          onFocus={() => {
                            if (!editBlocoManualNaoCorumba) {
                              setEditSugestoesRuasAbertas(true);
                            }
                          }}
                          onBlur={() => {
                            setTimeout(() => setEditSugestoesRuasAbertas(false), 180);
                          }}
                          onChange={(e) => handleEditEnderecoChange(e.target.value)}
                          placeholder={
                            editBlocoManualNaoCorumba
                              ? `Endereço no bloco ${editBloco} (manual)`
                              : 'Digite a rua (Corumbá preenche bloco automático)...'
                          }
                          className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                        />

                        {editSugestoesRuasAbertas && editSugestoes.length > 0 && !editRuaMatch && (
                          <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-44 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
                            {editSugestoes.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelecionarRuaEdit(item.rua, item.bloco);
                                }}
                                className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-blue-50 transition-colors cursor-pointer"
                              >
                                <span className="font-semibold text-slate-800 truncate">
                                  {item.rua}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono text-[10px] font-bold shrink-0">
                                  {item.bloco}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-slate-700 font-semibold">
                            Bloco / Apto
                          </label>
                          {editBlocoAutoPreenchido && isBlocoCorumba(editBloco) && (
                            <span className="text-[9px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                              Auto
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          list="lista-blocos-editar-cliente"
                          value={editBloco}
                          onChange={(e) => handleEditBlocoChange(e.target.value)}
                          placeholder="Ex: CORUMBA 1 ou HAIVA"
                          className={`w-full border rounded-xl px-3 py-2 text-xs text-slate-900 ${
                            editBlocoAutoPreenchido && isBlocoCorumba(editBloco)
                              ? 'bg-emerald-50/40 border-emerald-400 font-bold'
                              : 'bg-slate-50 border-slate-300'
                          }`}
                        />
                        <datalist id="lista-blocos-editar-cliente">
                          <option value="HAIVA" />
                          <option value="B AMARAL" />
                          <option value="PAPELANDIA" />
                          <option value="JD CACHOEIRA" />
                          <option value="ADRIANOPOLIS" />
                          {BLOCOS_CORUMBA.map((b) => (
                            <option key={b} value={b} />
                          ))}
                        </datalist>
                      </div>
                    </div>

                    {editRuaMatch ? (
                      <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>
                          Rua do Corumbá — Bloco preenchido automaticamente:{' '}
                          <strong className="font-mono">{editRuaMatch.bloco}</strong>
                        </span>
                      </div>
                    ) : editBlocoManualNaoCorumba ? (
                      <p className="text-[10px] text-slate-500">
                        Bloco <strong>{editBloco}</strong> selecionado: preenchimento manual (automático válido apenas para Corumbá 1 a 7).
                      </p>
                    ) : editEndereco.trim().length >= 3 && !editCadastroNovaRuaAberto ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        <span className="text-amber-800 font-medium">
                          Rua não encontrada no catálogo do Corumbá (1 a 7).
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditNovaRuaNome(editEndereco.trim());
                            setEditNovaRuaBloco(
                              isBlocoCorumba(editBloco)
                                ? (editBloco as BlocoCorumba)
                                : 'CORUMBA 1'
                            );
                            setEditCadastroNovaRuaAberto(true);
                            setEditSugestoesRuasAbertas(false);
                          }}
                          className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          Cadastrar esta rua no Corumbá
                        </button>
                      </div>
                    ) : null}

                    {editCadastroNovaRuaAberto && (
                      <div className="p-3 rounded-xl bg-blue-50/80 border border-blue-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-blue-600" />
                            Cadastrar Nova Rua no Corumbá (1 a 7)
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditCadastroNovaRuaAberto(false)}
                            className="text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            value={editNovaRuaNome}
                            onChange={(e) => setEditNovaRuaNome(e.target.value)}
                            placeholder="Nome da rua (ex: Rua Das Palmeiras)"
                            className="sm:col-span-6 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium"
                          />
                          <select
                            value={editNovaRuaBloco}
                            onChange={(e) => setEditNovaRuaBloco(e.target.value as BlocoCorumba)}
                            className="sm:col-span-3 bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-bold cursor-pointer"
                          >
                            {BLOCOS_CORUMBA.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={handleSalvarNovaRuaEdit}
                            className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer"
                          >
                            Salvar Rua
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Valor Mensal (R$) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={editValor}
                    onChange={(e) => setEditValor(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Dia Vencimento *</label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    required
                    value={editDiaVenc}
                    onChange={(e) => setEditDiaVenc(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    Data de Instalação *
                  </label>
                  <input
                    type="date"
                    required
                    value={editDataInstalacao}
                    onChange={(e) => setEditDataInstalacao(e.target.value)}
                    className="w-full bg-white border border-blue-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold shadow-2xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Observações Internas</label>
                <textarea
                  rows={2}
                  value={editObservacoes}
                  onChange={(e) => setEditObservacoes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-900 resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalEditarOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-all shadow-sm"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SOLICITAR SERVIÇO (MESMO FLUXO DA MANUTENÇÃO) */}
      {modalNovoServicoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full my-auto shadow-2xl max-h-[92vh] flex flex-col border border-slate-200 overflow-hidden">
            {/* Cabeçalho do Modal */}
            <div className="flex items-center justify-between p-5 pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-extrabold text-slate-900">Solicitar serviço</h3>
              <button
                type="button"
                onClick={() => {
                  setModalNovoServicoOpen(false);
                  setResultadoServico(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
              {/* ESTADO 1: FORMULÁRIO */}
              {!resultadoServico ? (
                <form onSubmit={handleSalvarServicoTecnico} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Tipo de serviço *
                    </label>
                    <select
                      value={servicoTipo}
                      onChange={(e) => setServicoTipo(e.target.value as TipoServicoTecnico)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-600 text-slate-900 text-sm font-medium bg-white"
                    >
                      <option value="ponto_adicional">Ponto Adicional de TV</option>
                      <option value="instalacao">Instalação de Assinante</option>
                      <option value="suporte_visita">Visita / Suporte Técnico de TV</option>
                      <option value="reativacao">Reativação Técnica de Sinal</option>
                      <option value="outro">Outros</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Técnico responsável *
                      </label>
                      <input
                        type="text"
                        required
                        list="lista-tecnicos-cliente"
                        value={servicoTecnicoNome}
                        onChange={(e) => setServicoTecnicoNome(e.target.value)}
                        placeholder="Nome do técnico"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-600 text-slate-900 text-xs font-medium"
                      />
                      <datalist id="lista-tecnicos-cliente">
                        {listaTecnicos.map((t) => (
                          <option key={t} value={t} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        WhatsApp do técnico (opcional)
                      </label>
                      <input
                        type="text"
                        value={servicoTecnicoTelefone}
                        onChange={(e) => setServicoTecnicoTelefone(formatarMascaraTelefone(e.target.value))}
                        placeholder="(21) 99999-9999"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-600 text-slate-900 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Data do serviço *
                    </label>
                    <input
                      type="date"
                      required
                      value={servicoData}
                      onChange={(e) => setServicoData(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-600 text-slate-900 text-xs font-medium"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-sm font-semibold text-slate-800">
                        Observações / descrição {servicoTipo === 'outro' && <span className="text-rose-500">*</span>}
                      </label>
                      {servicoTipo === 'outro' && (
                        <span className="text-[10px] font-bold text-rose-600 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                          Obrigatório para Outros
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      required={servicoTipo === 'outro'}
                      value={servicoObs}
                      onChange={(e) => setServicoObs(e.target.value)}
                      placeholder={
                        servicoTipo === 'outro'
                          ? 'Descreva obrigatoriamente qual serviço será realizado...'
                          : servicoTipo === 'ponto_adicional'
                          ? 'Ex.: instalar ponto adicional no quarto dos fundos...'
                          : 'Ex.: detalhes do serviço técnico a realizar...'
                      }
                      className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-hidden focus:border-blue-600 text-slate-900 text-sm resize-none placeholder:text-slate-400 shadow-2xs ${
                        servicoTipo === 'outro' && !servicoObs.trim()
                          ? 'border-amber-400'
                          : 'border-slate-300'
                      }`}
                    />
                    <p className="text-xs text-slate-500 mt-1.5">
                      O sistema verifica débitos em atraso antes de abrir.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setModalNovoServicoOpen(false);
                        setResultadoServico(null);
                      }}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors cursor-pointer shadow-xs"
                    >
                      Abrir serviço
                    </button>
                  </div>
                </form>
              ) : (
                /* ESTADO 2: RESULTADO APÓS ABRIR (IGUAL À MANUTENÇÃO) */
                <div className="space-y-3.5 text-xs">
                  {resultadoServico.status === 'sucesso' && resultadoServico.servico ? (
                    <>
                      <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-sm font-medium">
                        Serviço aberto com sucesso.
                      </div>

                      {resultadoServico.diasAtraso > 0 && (
                        <>
                          <p className="text-xs font-bold text-amber-800">
                            Atenção: cliente com {resultadoServico.diasAtraso} dia(s) de atraso — informe o débito com a mensagem:
                          </p>

                          <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                                AVISO DE DÉBITO PARA O CLIENTE
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const txt = `Olá, ${cliente.nome}! Constatamos um débito de ${formatBRL(resultadoServico.totalDebito)} em aberto (${resultadoServico.diasAtraso} dia(s) de atraso). Vamos abrir seu serviço normalmente, mas pedimos a gentileza de regularizar o pagamento o quanto antes.`;
                                  copiarTexto(txt, 'Aviso de débito');
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                              >
                                <Copy className="w-3.5 h-3.5 text-slate-500" />
                                Copiar
                              </button>
                            </div>
                            <p className="text-xs text-slate-800 leading-relaxed font-normal">
                              Olá, {cliente.nome}! Constatamos um débito de {formatBRL(resultadoServico.totalDebito)} em aberto ({resultadoServico.diasAtraso} dia(s) de atraso). Vamos abrir seu serviço normalmente, mas pedimos a gentileza de regularizar o pagamento o quanto antes.
                            </p>
                          </div>
                        </>
                      )}

                      <div className="p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                            RESUMO DO SERVIÇO (COPIAR E COLAR)
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const srv = resultadoServico.servico!;
                                const dataHoraTxt = formatDataHoraBR(
                                  resultadoServico.dataHoraAbertura || new Date().toISOString()
                                );
                                const txt = `SERVIÇO ABERTO\nCliente: ${cliente.nome}\nTipo: ${srv.tipoServicoDescricao}\nTécnico: ${srv.tecnicoNome}\nObservações: ${srv.observacoes || 'Seguir procedimento padrão'}\nEndereço: ${getEnderecoFormatadoCompleto()}\nTelefone: ${cliente.telefone || 'Não informado'}\nData da execução: ${formatDataBR(srv.dataServico)}\nData e hora da abertura OS: ${dataHoraTxt}`;
                                copiarTexto(txt, 'Resumo do serviço');
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                            >
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                              Copiar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const srv = resultadoServico.servico!;
                                const atendenteNome =
                                  user && typeof user === 'object' ? user.name : 'Atendente';
                                setModalNovoServicoOpen(false);
                                setResultadoServico(null);
                                setOrdemServicoModalDados(
                                  criarOrdemServicoDeServico(srv, cliente, atendenteNome)
                                );
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Imprimir / WhatsApp OS
                            </button>
                          </div>
                        </div>
                        <pre className="text-xs font-sans text-slate-800 whitespace-pre-line leading-relaxed font-normal">
{`SERVIÇO ABERTO
Cliente: ${cliente.nome}
Tipo: ${resultadoServico.servico.tipoServicoDescricao}
Técnico: ${resultadoServico.servico.tecnicoNome}
Observações: ${resultadoServico.servico.observacoes || 'Seguir procedimento padrão'}
Endereço: ${getEnderecoFormatadoCompleto()}
Telefone: ${cliente.telefone || 'Não informado'}
Data da execução: ${formatDataBR(resultadoServico.servico.dataServico)}
Data e hora da abertura OS: ${formatDataHoraBR(resultadoServico.dataHoraAbertura || new Date().toISOString())}`}
                        </pre>
                      </div>
                    </>
                  ) : (
                    /* CLIENTE COM MAIS DE 10 DIAS DE ATRASO: NÃO ABRIR */
                    <>
                      <div className="p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-sm font-medium">
                        Não foi possível abrir o serviço: cliente com mais de 10 dias de atraso.
                      </div>

                      <p className="text-xs font-bold text-rose-800">
                        Atenção: cliente possui {resultadoServico.diasAtraso} dia(s) de atraso ({formatBRL(resultadoServico.totalDebito)} em aberto) — regularize o débito antes de abrir OS.
                      </p>

                      <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                            AVISO DE COBRANÇA PARA O CLIENTE
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const txt = `Olá, ${cliente.nome}! Constatamos um débito de ${formatBRL(resultadoServico.totalDebito)} em aberto (${resultadoServico.diasAtraso} dia(s) de atraso). Conforme as normas da empresa, para realizarmos o serviço técnico solicitado é necessário regularizar o pagamento. Por favor, regularize o débito para que possamos prosseguir com a abertura do seu serviço.`;
                              copiarTexto(txt, 'Aviso de cobrança');
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            Copiar
                          </button>
                        </div>
                        <p className="text-xs text-slate-800 leading-relaxed font-normal">
                          Olá, {cliente.nome}! Constatamos um débito de {formatBRL(resultadoServico.totalDebito)} em aberto ({resultadoServico.diasAtraso} dia(s) de atraso). Conforme as normas da empresa, para realizarmos o serviço técnico solicitado é necessário regularizar o pagamento. Por favor, regularize o débito para que possamos prosseguir com a abertura do seu serviço.
                        </p>
                      </div>

                      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                            DADOS DA SOLICITAÇÃO (BLOQUEADA POR INADIMPLÊNCIA)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const txt = `SOLICITAÇÃO DE SERVIÇO NÃO ABERTA (BLOQUEIO POR DÉBITO)\nCliente: ${cliente.nome}\nServiço solicitado: ${obterDescricaoTipoServico(servicoTipo)}\nObservação: ${servicoObs.trim() || 'Não informada'}\nDébito em atraso: ${formatBRL(resultadoServico.totalDebito)} (${resultadoServico.diasAtraso} dias de atraso)\nEndereço: ${getEnderecoFormatadoCompleto()}\nTelefone: ${cliente.telefone || 'Não informado'}\nData da tentativa: ${formatDataHoraBR(resultadoServico.dataHoraAbertura || new Date().toISOString())}\nStatus: Bloqueado por atraso superior a 10 dias`;
                              copiarTexto(txt, 'Dados da solicitação bloqueada');
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            Copiar
                          </button>
                        </div>
                        <pre className="text-xs font-sans text-slate-700 whitespace-pre-line leading-relaxed font-normal">
{`SOLICITAÇÃO DE SERVIÇO NÃO ABERTA (BLOQUEIO POR DÉBITO)
Cliente: ${cliente.nome}
Serviço solicitado: ${obterDescricaoTipoServico(servicoTipo)}
Observação: ${servicoObs.trim() || 'Não informada'}
Débito em atraso: ${formatBRL(resultadoServico.totalDebito)} (${resultadoServico.diasAtraso} dias de atraso)
Endereço: ${getEnderecoFormatadoCompleto()}
Telefone: ${cliente.telefone || 'Não informado'}
Data da tentativa: ${formatDataHoraBR(resultadoServico.dataHoraAbertura || new Date().toISOString())}`}
                        </pre>
                      </div>
                    </>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setModalNovoServicoOpen(false);
                        setResultadoServico(null);
                        setServicoObs('');
                        setServicoTecnicoTelefone('');
                      }}
                      className="px-5 py-2 rounded-xl bg-[#0B132B] hover:bg-slate-900 text-white text-sm font-bold transition-colors cursor-pointer shadow-xs"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CANCELAR FATURA */}
      {faturaParaCancelar && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm max-h-[92vh] overflow-y-auto custom-scrollbar my-auto p-5 shadow-2xl text-xs space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Cancelar Fatura</h3>
                <p className="text-[11px] text-slate-500">Ref: {faturaParaCancelar.referencia}</p>
              </div>
            </div>

            <p className="text-slate-600">
              Deseja realmente cancelar esta fatura de{' '}
              <strong>{formatBRL(faturaParaCancelar.valorFinal)}</strong>? O valor sairá do saldo devedor do assinante.
            </p>

            <div>
              <label className="block text-slate-700 font-bold mb-1">Motivo do Cancelamento</label>
              <input
                type="text"
                value={motivoCancelamentoFatura}
                onChange={(e) => setMotivoCancelamentoFatura(e.target.value)}
                placeholder="Ex: Cobrança duplicada, renegociação..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-slate-900"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setFaturaParaCancelar(null)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 cursor-pointer"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={handleConfirmarCancelarFatura}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                Confirmar Cancelamento
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: EXCLUIR CLIENTE */}
      {modalExcluirClienteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm max-h-[92vh] overflow-y-auto custom-scrollbar my-auto p-5 shadow-2xl text-xs space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Excluir Assinante</h3>
                <p className="text-[11px] text-slate-500 font-mono">Contrato {cliente.numeroContrato}</p>
              </div>
            </div>

            <p className="text-slate-600 leading-relaxed text-xs">
              Tem certeza que deseja excluir o assinante <strong>{cliente.nome}</strong> (Contrato {cliente.numeroContrato})?
            </p>
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-2.5 text-[11px] text-rose-800 leading-relaxed font-medium">
              ⚠️ <strong>Exclusão definitiva:</strong> Todas as informações deste assinante serão removidas do sistema (mensalidades, parcelas, lembretes, ordens de serviço e histórico completo).
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalExcluirClienteOpen(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleExcluirCliente}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADICIONAR OBSERVAÇÃO */}
      {modalObsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden my-auto shadow-2xl text-xs">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <MessageSquarePlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Adicionar Observação</h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {cliente.nome} • Contrato {cliente.numeroContrato}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalObsOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSalvarObservacao} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1.5">
                    Nova Observação / Anotação
                  </label>
                  <textarea
                    rows={4}
                    value={textoObs}
                    onChange={(e) => setTextoObs(e.target.value)}
                    placeholder="Digite aqui a observação sobre este assinante..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white text-xs resize-none"
                    autoFocus
                  />
                </div>

                {cliente.observacoes && (
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Histórico de Observações
                    </span>
                    <div className="max-h-36 overflow-y-auto bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-700 whitespace-pre-line font-mono leading-relaxed">
                      {cliente.observacoes}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setModalObsOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  Salvar Observação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ALTERAR STATUS DA ASSINATURA */}
      {modalStatusOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg my-auto shadow-2xl text-xs max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
            <div className="flex items-center justify-between p-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Alterar Status</h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {cliente.nome} • Contrato {cliente.numeroContrato}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalStatusOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSalvarStatus} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4">
              <div>
                <label className="block text-slate-700 font-bold mb-1.5">
                  Selecione o Status:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNovoStatusSelecionado('ativo')}
                    className={`py-2.5 px-2 rounded-xl border text-center font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      novoStatusSelecionado === 'ativo'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800 ring-2 ring-emerald-400/20 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <CheckCircle className={`w-4 h-4 ${novoStatusSelecionado === 'ativo' ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <span>Ativo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNovoStatusSelecionado('bloqueado')}
                    className={`py-2.5 px-2 rounded-xl border text-center font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      novoStatusSelecionado === 'bloqueado'
                        ? 'bg-rose-50 border-rose-500 text-rose-800 ring-2 ring-rose-400/20 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <AlertTriangle className={`w-4 h-4 ${novoStatusSelecionado === 'bloqueado' ? 'text-rose-600' : 'text-slate-400'}`} />
                    <span>Cortado</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNovoStatusSelecionado('cancelado')}
                    className={`py-2.5 px-2 rounded-xl border text-center font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                      novoStatusSelecionado === 'cancelado'
                        ? 'bg-slate-100 border-slate-500 text-slate-800 ring-2 ring-slate-400/20 shadow-xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Ban className={`w-4 h-4 ${novoStatusSelecionado === 'cancelado' ? 'text-slate-700' : 'text-slate-400'}`} />
                    <span>Cancelado</span>
                  </button>
                </div>
              </div>

              {/* Seção Taxa de Religação (Obrigatória se cliente estiver cortado e for reativar) */}
              {cliente.statusSinal === 'bloqueado' && novoStatusSelecionado === 'ativo' && (
                <div className="p-3.5 bg-amber-50/90 border border-amber-300 rounded-2xl space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                      <span className="font-extrabold text-amber-950 text-xs">
                        Reativação de Sinal Cortado — Taxa de Religação
                      </span>
                    </div>
                    <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-full bg-amber-200/90 text-amber-950 border border-amber-300">
                      + R$ 30,00
                    </span>
                  </div>

                  <label className="flex items-start gap-2.5 cursor-pointer bg-white/90 p-2.5 rounded-xl border border-amber-200 shadow-2xs">
                    <input
                      type="checkbox"
                      checked={statusCobrarTaxaReligacao}
                      onChange={(e) => setStatusCobrarTaxaReligacao(e.target.checked)}
                      className="mt-0.5 rounded text-amber-600 focus:ring-amber-500 cursor-pointer"
                    />
                    <div className="text-[11px] leading-tight">
                      <strong className="text-slate-900 block font-bold">
                        Cobrar Taxa de Religação de R$ 30,00 (Padrão)
                      </strong>
                      <span className="text-slate-600">
                        A taxa de R$ 30,00 será acrescentada no total da dívida do assinante referente à taxa de religação do sinal.
                      </span>
                    </div>
                  </label>

                  {statusCobrarTaxaReligacao ? (
                    <div className="bg-white/90 p-2.5 rounded-xl border border-amber-200 space-y-1.5 shadow-2xs">
                      <label className="block text-[11px] font-bold text-slate-800">
                        Técnico Selecionado para a Religação *
                      </label>
                      <select
                        value={statusTecnicoReligacao}
                        onChange={(e) => setStatusTecnicoReligacao(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 font-bold focus:outline-hidden focus:border-blue-500"
                      >
                        {listaTecnicos.map((tec) => (
                          <option key={tec} value={tec}>
                            {tec}
                          </option>
                        ))}
                      </select>
                      <p className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                        ✓ O técnico selecionado será registrado como responsável pelo atendimento.
                      </p>
                    </div>
                  ) : (
                    <div className="bg-rose-50/90 p-2.5 rounded-xl border border-rose-300 space-y-1.5">
                      <label className="block text-[11px] font-bold text-rose-900">
                        Justificativa da Isenção da Taxa de Religação * (Obrigatória se desmarcado)
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={statusJustificativaTaxa}
                        onChange={(e) => setStatusJustificativaTaxa(e.target.value)}
                        placeholder="Informe o motivo detalhado pelo qual a taxa de religação não será cobrada do assinante cortado..."
                        className="w-full bg-white border border-rose-300 rounded-xl px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:border-rose-500 resize-none"
                      />
                      <p className="text-[10px] text-rose-700 font-medium">
                        ⚠️ Para clientes cortados, a isenção da taxa exige justificativa obrigatória registrada no histórico e auditoria.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Data do Evento:
                  </label>
                  <input
                    type="date"
                    required
                    value={statusDataEvento}
                    onChange={(e) => setStatusDataEvento(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 text-slate-800 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Hora do Evento:
                  </label>
                  <input
                    type="time"
                    value={statusHoraEvento}
                    onChange={(e) => setStatusHoraEvento(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500 text-slate-800 font-medium"
                  />
                </div>
              </div>

              {/* Motivo do Status específico por tipo */}
              {novoStatusSelecionado === 'bloqueado' ? (
                <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-xl space-y-2">
                  <label className="block text-rose-950 font-bold">
                    Motivo do Corte: <span className="text-rose-600">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Inadimplência',
                      'Irregularidades técnicas',
                      'Fraude',
                      'A pedido do cliente',
                      'Suspensão temporária',
                    ].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setStatusMotivo(item)}
                        className={`text-[10px] px-2.5 py-1 rounded-lg border font-semibold transition-all cursor-pointer ${
                          statusMotivo === item
                            ? 'bg-rose-600 text-white border-rose-700 font-bold shadow-2xs'
                            : 'bg-white hover:bg-rose-100/80 text-rose-800 border-rose-200'
                        }`}
                      >
                        + {item}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={statusMotivo}
                    onChange={(e) => setStatusMotivo(e.target.value)}
                    placeholder="Selecione acima ou digite o motivo do corte (inadimplência, irregularidades técnicas, fraude, etc.)..."
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 focus:outline-hidden focus:border-rose-500 text-slate-800 text-xs resize-none bg-white font-medium"
                  />
                </div>
              ) : novoStatusSelecionado === 'cancelado' ? (
                <div className="p-3 bg-slate-100/80 border border-slate-300 rounded-xl space-y-2">
                  <label className="block text-slate-900 font-bold">
                    Motivo do Cancelamento: <span className="text-rose-600">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'A pedido do cliente',
                      'Desistência',
                      'Inadimplência prolongada',
                      'Mudança para localidade sem cobertura',
                      'Insatisfação com o serviço',
                    ].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setStatusMotivo(item)}
                        className={`text-[10px] px-2.5 py-1 rounded-lg border font-semibold transition-all cursor-pointer ${
                          statusMotivo === item
                            ? 'bg-slate-800 text-white border-slate-900 font-bold shadow-2xs'
                            : 'bg-white hover:bg-slate-200 text-slate-800 border-slate-300'
                        }`}
                      >
                        + {item}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={statusMotivo}
                    onChange={(e) => setStatusMotivo(e.target.value)}
                    placeholder="Selecione acima ou digite o motivo do cancelamento (a pedido do cliente, desistência, etc.)..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-slate-500 text-slate-800 text-xs resize-none bg-white font-medium"
                  />
                </div>
              ) : (
                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                  <label className="block text-emerald-950 font-bold">
                    Motivo da Ativação / Reativação: <span className="text-rose-600">*</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Quitação total de dívida',
                      'Pagamento regularizado e confirmado',
                      'Regularização técnica',
                      'Solicitação do cliente',
                    ].map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setStatusMotivo(item)}
                        className={`text-[10px] px-2.5 py-1 rounded-lg border font-semibold transition-all cursor-pointer ${
                          statusMotivo === item
                            ? 'bg-emerald-600 text-white border-emerald-700 font-bold shadow-2xs'
                            : 'bg-white hover:bg-emerald-100/80 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        + {item}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={statusMotivo}
                    onChange={(e) => setStatusMotivo(e.target.value)}
                    placeholder="Selecione acima ou digite o motivo da reativação ou ativação de sinal..."
                    className="w-full px-3 py-2 rounded-xl border border-emerald-300 focus:outline-hidden focus:border-emerald-500 text-slate-800 text-xs resize-none bg-white font-medium"
                  />
                </div>
              )}

              {/* Campo Dedicado: Observação no Status */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-slate-700 font-bold text-xs">
                    Observação no Status:
                  </label>
                  <span className="text-[10px] text-slate-400 font-normal">
                    Gravada no cadastro e histórico
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={statusObservacao}
                  onChange={(e) => setStatusObservacao(e.target.value)}
                  placeholder="Digite observações complementares sobre este status (ex: cliente informou previsão de quitação, técnico vistoriou o cabo, etc.)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-500 text-slate-800 text-xs resize-none bg-slate-50 focus:bg-white"
                />
              </div>

              <p className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                A data do evento, o motivo informado e a observação serão gravados na <strong>aba Histórico</strong> e refletidos em <strong>Condições da Assinatura &amp; Mensalidade</strong>.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 p-4 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl shrink-0">
              <button
                type="button"
                onClick={() => setModalStatusOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
              >
                Confirmar Alteração
              </button>
            </div>
          </form>
        </div>
      </div>
    )}

      {/* MODAL: REGISTRAR TROCA DE ENDEREÇO */}
      {modalTrocaEnderecoOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg my-auto shadow-2xl text-xs max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
            <div className="flex items-center justify-between p-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Registrar Troca de Endereço</h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {cliente.nome} • Contrato {cliente.numeroContrato}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalTrocaEnderecoOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSalvarTrocaEndereco} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Endereço Atual Cadastrado:
                  </span>
                  <p className="text-slate-800 font-semibold">
                    {cliente.endereco || 'Nenhum endereço cadastrado'}
                    {cliente.bloco ? ` (Bloco/Quadra: ${cliente.bloco})` : ''}
                  </p>
                </div>

                {(() => {
                  const trocaBlocoManualNaoCorumba = Boolean(
                    novoBloco && !isBlocoCorumba(novoBloco) && !trocaBlocoAutoPreenchido
                  );
                  const trocaRuaMatch = !trocaBlocoManualNaoCorumba
                    ? buscarRuaCorumba(novoEndereco, ruasCorumba)
                    : null;
                  const trocaSugestoes = !trocaBlocoManualNaoCorumba
                    ? sugerirRuasCorumba(novoEndereco, ruasCorumba, novoBloco)
                    : [];

                  return (
                    <>
                      <div className="relative">
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-slate-700 font-bold">
                            Novo Endereço Completo: <span className="text-rose-500">*</span>
                          </label>
                          {!trocaBlocoManualNaoCorumba && (
                            <button
                              type="button"
                              onClick={() => {
                                setTrocaNovaRuaNome(novoEndereco.trim());
                                setTrocaNovaRuaBloco(
                                  isBlocoCorumba(novoBloco)
                                    ? (novoBloco as BlocoCorumba)
                                    : 'CORUMBA 1'
                                );
                                setTrocaCadastroNovaRuaAberto((prev) => !prev);
                                setTrocaSugestoesRuasAbertas(false);
                              }}
                              className="text-[10px] font-bold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              Cadastrar rua (Corumbá)
                            </button>
                          )}
                        </div>
                        <input
                          type="text"
                          required
                          value={novoEndereco}
                          onFocus={() => {
                            if (!trocaBlocoManualNaoCorumba) {
                              setTrocaSugestoesRuasAbertas(true);
                            }
                          }}
                          onBlur={() => {
                            setTimeout(() => setTrocaSugestoesRuasAbertas(false), 180);
                          }}
                          onChange={(e) => handleTrocaEnderecoChange(e.target.value)}
                          placeholder={
                            trocaBlocoManualNaoCorumba
                              ? `Digite o novo endereço do bloco ${novoBloco} manualmente...`
                              : 'Ex: Rua Santa Rita, 120 (Corumbá preenche bloco automático)'
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-500 text-slate-900 text-xs"
                        />

                        {trocaSugestoesRuasAbertas && trocaSugestoes.length > 0 && !trocaRuaMatch && (
                          <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-44 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
                            {trocaSugestoes.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  handleSelecionarRuaTroca(item.rua, item.bloco);
                                }}
                                className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-blue-50 transition-colors cursor-pointer"
                              >
                                <span className="font-semibold text-slate-800 truncate">
                                  {item.rua}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono text-[10px] font-bold shrink-0">
                                  {item.bloco}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        {trocaRuaMatch ? (
                          <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>
                              Rua do Corumbá — Bloco preenchido automaticamente:{' '}
                              <strong className="font-mono">{trocaRuaMatch.bloco}</strong>
                            </span>
                          </div>
                        ) : trocaBlocoManualNaoCorumba ? (
                          <p className="mt-1 text-[10px] text-slate-500">
                            Bloco <strong>{novoBloco}</strong> selecionado: preenchimento manual (automático válido apenas para Corumbá 1 a 7).
                          </p>
                        ) : novoEndereco.trim().length >= 3 && !trocaCadastroNovaRuaAberto ? (
                          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                            <span className="text-amber-800 font-medium">
                              Rua não encontrada no catálogo do Corumbá (1 a 7).
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setTrocaNovaRuaNome(novoEndereco.trim());
                                setTrocaNovaRuaBloco(
                                  isBlocoCorumba(novoBloco)
                                    ? (novoBloco as BlocoCorumba)
                                    : 'CORUMBA 1'
                                );
                                setTrocaCadastroNovaRuaAberto(true);
                                setTrocaSugestoesRuasAbertas(false);
                              }}
                              className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <Plus className="w-3 h-3" />
                              Cadastrar esta rua no Corumbá
                            </button>
                          </div>
                        ) : null}

                        {trocaCadastroNovaRuaAberto && (
                          <div className="mt-2 p-3 rounded-xl bg-blue-50/80 border border-blue-200 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-blue-600" />
                                Cadastrar Nova Rua no Corumbá (1 a 7)
                              </span>
                              <button
                                type="button"
                                onClick={() => setTrocaCadastroNovaRuaAberto(false)}
                                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                              <input
                                type="text"
                                value={trocaNovaRuaNome}
                                onChange={(e) => setTrocaNovaRuaNome(e.target.value)}
                                placeholder="Nome da rua (ex: Rua Das Palmeiras)"
                                className="sm:col-span-6 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium"
                              />
                              <select
                                value={trocaNovaRuaBloco}
                                onChange={(e) =>
                                  setTrocaNovaRuaBloco(e.target.value as BlocoCorumba)
                                }
                                className="sm:col-span-3 bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-bold cursor-pointer"
                              >
                                {BLOCOS_CORUMBA.map((b) => (
                                  <option key={b} value={b}>
                                    {b}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={handleSalvarNovaRuaTroca}
                                className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer"
                              >
                                Salvar Rua
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-slate-700 font-bold">
                            Bloco / Quadra / Complemento (opcional):
                          </label>
                          {trocaBlocoAutoPreenchido && isBlocoCorumba(novoBloco) && (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                              Automático
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          list="lista-blocos-troca-endereco"
                          value={novoBloco}
                          onChange={(e) => handleTrocaBlocoChange(e.target.value)}
                          placeholder="Ex: CORUMBA 1, HAIVA ou Bloco B"
                          className={`w-full px-3 py-2 rounded-xl border focus:outline-hidden focus:border-blue-500 text-slate-900 text-xs ${
                            trocaBlocoAutoPreenchido && isBlocoCorumba(novoBloco)
                              ? 'border-emerald-400 bg-emerald-50/40 font-bold'
                              : 'border-slate-300'
                          }`}
                        />
                        <datalist id="lista-blocos-troca-endereco">
                          <option value="HAIVA" />
                          <option value="B AMARAL" />
                          <option value="PAPELANDIA" />
                          <option value="JD CACHOEIRA" />
                          <option value="ADRIANOPOLIS" />
                          {BLOCOS_CORUMBA.map((b) => (
                            <option key={b} value={b} />
                          ))}
                        </datalist>
                      </div>
                    </>
                  );
                })()}

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Motivo da Troca de Endereço:
                  </label>
                  <textarea
                    rows={2}
                    value={motivoTrocaEndereco}
                    onChange={(e) => setMotivoTrocaEndereco(e.target.value)}
                    placeholder="Ex: Mudança de residência do assinante, regularização cadastral..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-500 text-slate-900 text-xs resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 p-4 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl shrink-0">
                <button
                  type="button"
                  onClick={() => setModalTrocaEnderecoOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  Salvar Troca de Endereço
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REGISTRAR TROCA DE TITULARIDADE */}
      {modalTrocaTitularidadeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg my-auto shadow-2xl text-xs max-h-[92vh] flex flex-col animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
            <div className="flex items-center justify-between p-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Registrar Troca de Titularidade</h3>
                  <p className="text-[11px] text-slate-500 font-mono">
                    Contrato {cliente.numeroContrato}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalTrocaTitularidadeOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSalvarTrocaTitularidade} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Titular Atual do Contrato:
                  </span>
                  <p className="text-slate-800 font-semibold">
                    {cliente.nome} • CPF/CNPJ: {cliente.documento || 'Não informado'}
                  </p>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Nome do Novo Titular (Nome e Sobrenome): <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={novoTitularNome}
                    onChange={(e) => setNovoTitularNome(e.target.value)}
                    placeholder="Ex: Maria Oliveira Santos"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-500 text-slate-900 text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Novo CPF / CNPJ:
                    </label>
                    <input
                      type="text"
                      value={novoTitularDoc}
                      onChange={(e) => setNovoTitularDoc(e.target.value)}
                      placeholder="000.000.000-00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-500 text-slate-900 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Telefone / WhatsApp:
                    </label>
                    <input
                      type="text"
                      value={novoTitularTelefone}
                      onChange={(e) => setNovoTitularTelefone(e.target.value)}
                      placeholder="(00) 00000-0000"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-500 text-slate-900 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    E-mail do Novo Titular (opcional):
                  </label>
                  <input
                    type="email"
                    value={novoTitularEmail}
                    onChange={(e) => setNovoTitularEmail(e.target.value)}
                    placeholder="email@exemplo.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-500 text-slate-900 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Motivo da Troca de Titularidade:
                  </label>
                  <textarea
                    rows={2}
                    value={motivoTrocaTitularidade}
                    onChange={(e) => setMotivoTrocaTitularidade(e.target.value)}
                    placeholder="Ex: Transferência familiar, compra do imóvel, novo morador..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-500 text-slate-900 text-xs resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 p-4 border-t border-slate-100 bg-slate-50/50 rounded-b-2xl shrink-0">
                <button
                  type="button"
                  onClick={() => setModalTrocaTitularidadeOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Confirmar Troca de Titularidade
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVO LEMBRETE / AGENDAMENTO */}
      {modalNovoLembreteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto overscroll-contain animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden my-auto shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <Bell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Novo Agendamento / Lembrete</h3>
                  <p className="text-xs text-slate-500">
                    {cliente.nome} &bull; Contrato: {cliente.numeroContrato}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalNovoLembreteOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!lembreteDescricao.trim()) {
                  toast.error('Informe a descrição do que deve ser lembrado.');
                  return;
                }
                const rotulo = getTipoEventoInfo(lembreteTipo).rotulo;
                addLembrete({
                  clienteId: cliente.id,
                  clienteNome: cliente.nome,
                  numeroContrato: cliente.numeroContrato,
                  telefone: cliente.telefone,
                  dataAgendada: lembreteData,
                  horaAgendada: lembreteHora.trim() || undefined,
                  tipoEvento: lembreteTipo,
                  tipoEventoRotulo: rotulo,
                  descricao: lembreteDescricao.trim(),
                  criadoPor: user && typeof user === 'object' ? user.name : 'Atendente',
                });
                setModalNovoLembreteOpen(false);
              }}
              className="flex-1 min-h-0 flex flex-col overflow-hidden text-xs"
            >
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
                {/* Seleção do Tipo de Evento */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">
                    Tipo de Evento / Compromisso: <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'entrar_em_contato' as TipoEventoAgenda, label: 'Entrar em Contato', icon: PhoneCall, cor: 'hover:border-blue-400' },
                      { id: 'confirmar_manutencao' as TipoEventoAgenda, label: 'Confirmar Manutenção', icon: Wrench, cor: 'hover:border-amber-400' },
                      { id: 'pagamento_prometido' as TipoEventoAgenda, label: 'Pagamento Prometido', icon: DollarSign, cor: 'hover:border-emerald-400' },
                      { id: 'visita_tecnica' as TipoEventoAgenda, label: 'Visita Técnica', icon: Zap, cor: 'hover:border-purple-400' },
                      { id: 'outro' as TipoEventoAgenda, label: 'Outro Compromisso', icon: Bell, cor: 'hover:border-slate-400' },
                    ].map((item) => {
                      const Icon = item.icon;
                      const isSelected = lembreteTipo === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setLembreteTipo(item.id)}
                          className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500 text-white border-amber-600 font-bold shadow-xs'
                              : `bg-slate-50 border-slate-200 text-slate-700 ${item.cor}`
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-white' : 'text-slate-500'}`} />
                          <span className="text-[11px] leading-tight">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Data e Hora Agendada */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Data Agendada: <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={lembreteData}
                      onChange={(e) => setLembreteData(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-amber-500 text-slate-900 text-xs font-mono font-bold bg-white"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      O lembrete aparecerá no Dashboard nesta data.
                    </p>
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Horário (opcional):
                    </label>
                    <input
                      type="time"
                      value={lembreteHora}
                      onChange={(e) => setLembreteHora(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-amber-500 text-slate-900 text-xs font-mono font-bold bg-white"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Ex: 09:30, 14:00 ou deixe em branco para o dia todo.
                    </p>
                  </div>
                </div>

                {/* Campo de Descrição */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Descrição do que é para ser lembrado: <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={lembreteDescricao}
                    onChange={(e) => setLembreteDescricao(e.target.value)}
                    placeholder="Ex: Entrar em contato para confirmar se o comprovante Pix foi enviado, ou se precisa de suporte técnico no ponto adicional..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-amber-500 text-slate-900 text-xs resize-none placeholder:text-slate-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setModalNovoLembreteOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition-colors cursor-pointer shadow-xs"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Salvar Agendamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MARCAR LEMBRETE COMO REALIZADO */}
      {modalConcluirLembrete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto overscroll-contain animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden my-auto shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Concluir Compromisso</h3>
                  <p className="text-xs text-slate-500">
                    {modalConcluirLembrete.tipoEventoRotulo} &bull; {formatDataBR(modalConcluirLembrete.dataAgendada)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalConcluirLembrete(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Compromisso Original:</span>
                <p className="text-slate-800 font-medium">{modalConcluirLembrete.descricao}</p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  marcarLembreteRealizado(modalConcluirLembrete.id, obsConclusaoLembrete);
                  setModalConcluirLembrete(null);
                }}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Observações da Conclusão (opcional):
                  </label>
                  <textarea
                    rows={3}
                    value={obsConclusaoLembrete}
                    onChange={(e) => setObsConclusaoLembrete(e.target.value)}
                    placeholder="Ex: Assinante atendeu a ligação e confirmou o agendamento da visita para amanhã..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-emerald-500 text-slate-900 text-xs resize-none placeholder:text-slate-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalConcluirLembrete(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirmar como Realizado
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REAGENDAR LEMBRETE */}
      {modalReagendarLembrete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto overscroll-contain animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden my-auto shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600">
                  <CalendarSync className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Reagendar Compromisso</h3>
                  <p className="text-xs text-slate-500">
                    Data atual: {formatDataBR(modalReagendarLembrete.dataAgendada)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalReagendarLembrete(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Compromisso:</span>
                <p className="text-slate-800 font-medium">{modalReagendarLembrete.descricao}</p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!novaDataReagendamento) {
                    toast.error('Informe a nova data para o agendamento.');
                    return;
                  }
                  reagendarLembrete(
                    modalReagendarLembrete.id,
                    novaDataReagendamento,
                    novaHoraReagendamento.trim() || undefined,
                    motivoReagendamento.trim() || undefined
                  );
                  setModalReagendarLembrete(null);
                }}
                className="space-y-4 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Nova Data: <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={novaDataReagendamento}
                      onChange={(e) => setNovaDataReagendamento(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-indigo-500 text-slate-900 text-xs font-mono font-bold bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      Novo Horário:
                    </label>
                    <input
                      type="time"
                      value={novaHoraReagendamento}
                      onChange={(e) => setNovaHoraReagendamento(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-indigo-500 text-slate-900 text-xs font-mono font-bold bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Motivo do Reagendamento (opcional):
                  </label>
                  <textarea
                    rows={2}
                    value={motivoReagendamento}
                    onChange={(e) => setMotivoReagendamento(e.target.value)}
                    placeholder="Ex: Assinante pediu para ligar amanhã à tarde..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-indigo-500 text-slate-900 text-xs resize-none placeholder:text-slate-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalReagendarLembrete(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                  >
                    <CalendarSync className="w-3.5 h-3.5" />
                    Salvar Reagendamento
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CANCELAR LEMBRETE */}
      {modalCancelarLembrete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto overscroll-contain animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden my-auto shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
                  <XCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Cancelar Compromisso</h3>
                  <p className="text-xs text-slate-500">
                    {modalCancelarLembrete.tipoEventoRotulo} &bull; {formatDataBR(modalCancelarLembrete.dataAgendada)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalCancelarLembrete(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Compromisso:</span>
                <p className="text-slate-800 font-medium">{modalCancelarLembrete.descricao}</p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  cancelarLembrete(modalCancelarLembrete.id, motivoCancelamentoLembrete.trim() || undefined);
                  setModalCancelarLembrete(null);
                }}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Motivo do Cancelamento:
                  </label>
                  <textarea
                    rows={2}
                    value={motivoCancelamentoLembrete}
                    onChange={(e) => setMotivoCancelamentoLembrete(e.target.value)}
                    placeholder="Ex: Assinante já resolveu por conta própria..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-hidden focus:border-rose-500 text-slate-900 text-xs resize-none placeholder:text-slate-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalCancelarLembrete(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Confirmar Cancelamento
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Dialog de Notificação via WhatsApp */}
      <WhatsAppDialog
        cliente={cliente}
        mensalidade={faturaParaWhatsApp}
        isOpen={whatsAppModalOpen}
        onClose={() => setWhatsAppModalOpen(false)}
      />

      {/* Modal de Baixa de Mensalidade */}
      <ModalDarBaixa
        mensalidade={modalBaixaMensalidade}
        cliente={cliente}
        onClose={() => setModalBaixaMensalidade(null)}
      />

      {/* Modal de Desfazer Baixa de Mensalidade */}
      <ModalDesfazerBaixa
        mensalidade={faturaParaDesfazer}
        cliente={cliente}
        isOpen={Boolean(faturaParaDesfazer)}
        onClose={() => setFaturaParaDesfazer(null)}
      />

      {/* MODAL: SOLICITAR MANUTENÇÃO (IMAGENS 1 E 2) */}
      {modalManutencaoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full my-auto shadow-2xl max-h-[92vh] flex flex-col border border-slate-200 overflow-hidden">
            {/* Cabeçalho do Modal */}
            <div className="flex items-center justify-between p-5 pb-3 border-b border-slate-100 shrink-0">
              <h3 className="text-base font-extrabold text-slate-900">Solicitar manutenção</h3>
              <button
                type="button"
                onClick={() => {
                  setModalManutencaoOpen(false);
                  setResultadoManutencao(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 min-h-0">
            {/* ESTADO 1: FORMULÁRIO (IMAGEM 1) */}
            {!resultadoManutencao ? (
              <form onSubmit={handleConfirmarAberturaManutencao} className="space-y-4 text-xs">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Motivo da manutenção
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={motivoManutencao}
                    onChange={(e) => setMotivoManutencao(e.target.value)}
                    placeholder="Ex.: sem sinal na TV da sala..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-hidden focus:border-blue-600 text-slate-900 text-sm resize-none placeholder:text-slate-400 shadow-2xs"
                  />
                  <p className="text-xs text-slate-500 mt-1.5">
                    O sistema verifica débitos em atraso antes de abrir.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalManutencaoOpen(false);
                      setResultadoManutencao(null);
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold transition-colors cursor-pointer shadow-xs"
                  >
                    Abrir manutenção
                  </button>
                </div>
              </form>
            ) : (
              /* ESTADO 2: RESULTADO APÓS ABRIR (IMAGEM 2 OU BLOQUEIO > 10 DIAS) */
              <div className="space-y-3.5 text-xs">
                {resultadoManutencao.status === 'sucesso' ? (
                  <>
                    {/* Banner de Sucesso */}
                    <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-sm font-medium">
                      Manutenção aberta com sucesso.
                    </div>

                    {/* Alerta de atraso até 10 dias com mensagem para o cliente */}
                    {resultadoManutencao.diasAtraso > 0 && (
                      <>
                        <p className="text-xs font-bold text-amber-800">
                          Atenção: cliente com {resultadoManutencao.diasAtraso} dia(s) de atraso — informe o débito com a mensagem:
                        </p>

                        {/* Caixa 1: AVISO DE DÉBITO PARA O CLIENTE */}
                        <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                              AVISO DE DÉBITO PARA O CLIENTE
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const txt = `Olá, ${cliente.nome}! Constatamos um débito de ${formatBRL(resultadoManutencao.totalDebito)} em aberto (${resultadoManutencao.diasAtraso} dia(s) de atraso). Vamos abrir sua manutenção normalmente, mas pedimos a gentileza de regularizar o pagamento o quanto antes.`;
                                copiarTexto(txt, 'Aviso de débito');
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                            >
                              <Copy className="w-3.5 h-3.5 text-slate-500" />
                              Copiar
                            </button>
                          </div>
                          <p className="text-xs text-slate-800 leading-relaxed font-normal">
                            Olá, {cliente.nome}! Constatamos um débito de {formatBRL(resultadoManutencao.totalDebito)} em aberto ({resultadoManutencao.diasAtraso} dia(s) de atraso). Vamos abrir sua manutenção normalmente, mas pedimos a gentileza de regularizar o pagamento o quanto antes.
                          </p>
                        </div>
                      </>
                    )}

                    {/* Caixa 2: RESUMO DA MANUTENÇÃO (COPIAR E COLAR) */}
                    <div className="p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                          RESUMO DA MANUTENÇÃO (COPIAR E COLAR)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const dataFormatadaHora = resultadoManutencao.manutencao
                              ? formatDataHoraBR(resultadoManutencao.manutencao.dataHoraAbertura)
                              : formatDataHoraBR(new Date().toISOString());
                            const txt = `MANUTENÇÃO ABERTA\nCliente: ${cliente.nome}\nMotivo: ${resultadoManutencao.manutencao?.motivo || motivoManutencao}\nEndereço: ${getEnderecoFormatadoCompleto()}\nTelefone: ${cliente.telefone || 'Não informado'}\nData e hora da abertura OS: ${dataFormatadaHora}`;
                            copiarTexto(txt, 'Resumo da manutenção');
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                        >
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          Copiar
                        </button>
                      </div>
                      <pre className="text-xs font-sans text-slate-800 whitespace-pre-line leading-relaxed font-normal">
{`MANUTENÇÃO ABERTA
Cliente: ${cliente.nome}
Motivo: ${resultadoManutencao.manutencao?.motivo || motivoManutencao}
Endereço: ${getEnderecoFormatadoCompleto()}
Telefone: ${cliente.telefone || 'Não informado'}
Data e hora da abertura OS: ${resultadoManutencao.manutencao ? formatDataHoraBR(resultadoManutencao.manutencao.dataHoraAbertura) : formatDataHoraBR(new Date().toISOString())}`}
                      </pre>
                    </div>
                  </>
                ) : (
                  /* CLIENTE COM MAIS DE 10 DIAS DE ATRASO: NÃO ABRIR */
                  <>
                    <div className="p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-sm font-medium">
                      Não foi possível abrir a manutenção: cliente com mais de 10 dias de atraso.
                    </div>

                    <p className="text-xs font-bold text-rose-800">
                      Atenção: cliente possui {resultadoManutencao.diasAtraso} dia(s) de atraso ({formatBRL(resultadoManutencao.totalDebito)} em aberto) — regularize o débito antes de abrir OS.
                    </p>

                    {/* Caixa 1: AVISO DE COBRANÇA PARA O CLIENTE */}
                    <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                          AVISO DE COBRANÇA PARA O CLIENTE
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const txt = `Olá, ${cliente.nome}! Constatamos um débito de ${formatBRL(resultadoManutencao.totalDebito)} em aberto (${resultadoManutencao.diasAtraso} dia(s) de atraso). Conforme as normas da empresa, para realizarmos a visita de manutenção técnica é necessário regularizar o pagamento. Por favor, regularize o débito para que possamos prosseguir com a abertura da sua manutenção.`;
                            copiarTexto(txt, 'Aviso de cobrança');
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                        >
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          Copiar
                        </button>
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed font-normal">
                        Olá, {cliente.nome}! Constatamos um débito de {formatBRL(resultadoManutencao.totalDebito)} em aberto ({resultadoManutencao.diasAtraso} dia(s) de atraso). Conforme as normas da empresa, para realizarmos a visita de manutenção técnica é necessário regularizar o pagamento. Por favor, regularize o débito para que possamos prosseguir com a abertura da sua manutenção.
                      </p>
                    </div>

                    {/* Caixa 2: DADOS DA SOLICITAÇÃO (BLOQUEADA POR INADIMPLÊNCIA) */}
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                          DADOS DA SOLICITAÇÃO (BLOQUEADA POR INADIMPLÊNCIA)
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const txt = `SOLICITAÇÃO DE MANUTENÇÃO NÃO ABERTA (BLOQUEIO POR DÉBITO)\nCliente: ${cliente.nome}\nMotivo solicitado: ${motivoManutencao.trim()}\nDébito em atraso: ${formatBRL(resultadoManutencao.totalDebito)} (${resultadoManutencao.diasAtraso} dias de atraso)\nEndereço: ${getEnderecoFormatadoCompleto()}\nTelefone: ${cliente.telefone || 'Não informado'}\nData da tentativa: ${formatDataHoraBR(new Date().toISOString())}\nStatus: Bloqueado por atraso superior a 10 dias`;
                            copiarTexto(txt, 'Dados da solicitação bloqueada');
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                        >
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          Copiar
                        </button>
                      </div>
                      <pre className="text-xs font-sans text-slate-700 whitespace-pre-line leading-relaxed font-normal">
{`SOLICITAÇÃO DE MANUTENÇÃO NÃO ABERTA (BLOQUEIO POR DÉBITO)
Cliente: ${cliente.nome}
Motivo solicitado: ${motivoManutencao.trim()}
Débito em atraso: ${formatBRL(resultadoManutencao.totalDebito)} (${resultadoManutencao.diasAtraso} dias de atraso)
Endereço: ${getEnderecoFormatadoCompleto()}
Telefone: ${cliente.telefone || 'Não informado'}
Data da tentativa: ${formatDataHoraBR(new Date().toISOString())}`}
                      </pre>
                    </div>
                  </>
                )}

                {/* Botão Fechar */}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModalManutencaoOpen(false);
                      setResultadoManutencao(null);
                    }}
                    className="px-5 py-2 rounded-xl bg-[#0B132B] hover:bg-slate-900 text-white text-sm font-bold transition-colors cursor-pointer shadow-xs"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      )}
      {/* Modal de Negociação de Dívida */}
      <ModalNegociacaoDivida
        isOpen={modalNegociarOpen}
        cliente={cliente}
        faturasEmAberto={faturasEmAbertoCliente}
        valorTotalCard={valorTotalEmAbertoCard}
        onClose={() => setModalNegociarOpen(false)}
        onNegociacaoConcluida={(recibo) => {
          setModalNegociarOpen(false);
          if (recibo) {
            setReciboModalDados(recibo);
          }
        }}
      />

      {/* Modal de Recibo de Pagamento */}
      <ModalReciboPagamento
        isOpen={Boolean(reciboModalDados)}
        dados={reciboModalDados}
        onClose={() => setReciboModalDados(null)}
      />

      {/* Modal de Ordem de Serviço por Escrito */}
      <ModalOrdemServico
        isOpen={Boolean(ordemServicoModalDados)}
        dados={ordemServicoModalDados}
        onClose={() => setOrdemServicoModalDados(null)}
      />

      {/* Modal de Confirmação de Exclusão de Serviço Técnico */}
      {servicoParaExcluir && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md my-auto p-5 shadow-2xl text-xs space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 shrink-0">
                  <Trash2 className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">Apagar Serviço Lançado</h3>
                  <p className="text-[11px] text-slate-500">
                    {servicoParaExcluir.tipoServicoDescricao} &bull; Técnico: {servicoParaExcluir.tecnicoNome}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setServicoParaExcluir(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-[11px] text-indigo-950 font-medium">
              O registro será removido da aba <strong>Serviços</strong>, mas todas as informações e o motivo da remoção permanecerão salvos na aba <strong>Histórico</strong> do cliente.
            </div>

            <form onSubmit={handleConfirmarExclusaoServico} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Motivo da exclusão (opcional):
                </label>
                <input
                  type="text"
                  value={motivoExclusaoServico}
                  onChange={(e) => setMotivoExclusaoServico(e.target.value)}
                  placeholder="Ex: Lançado errado, técnico alterado, serviço duplicado..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setServicoParaExcluir(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  Confirmar Exclusão
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
