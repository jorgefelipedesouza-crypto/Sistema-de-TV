import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import {
  Cliente,
  Mensalidade,
  Recebedor,
  AuditoriaLog,
  User,
  UserSetor,
  StatusSinalTV,
  ServicoComissao,
  RegistroPagamento,
  HistoricoClienteItem,
  LembreteAgenda,
  ManutencaoCliente,
} from '@/types';
import { useAuth } from './AuthContext';
import { toast } from '@/components/ui/sonner';
import {
  DailyBackupSnapshot,
  obterSnapshotsDiarios,
  salvarSnapshotDiario,
  calcularProximoSabado2359,
  enviarBackupPorEmail,
} from '@/utils/excelBackup';
import {
  gerarNumeroContrato,
  formatarTitleCase,
  formatarMascaraTelefone,
  removerAcentos,
} from '@/utils/clienteValidation';
import {
  detectarSeparadorCSV,
  extrairMesAnoCabecalhoCSV,
  parseDataPlanilhaIso,
  parseDiaVencimentoCSV,
  parseLinhaCSV,
  parsePlanoCSV,
} from '@/utils/csvImport';
import {
  BLOCOS_CORUMBA,
  BlocoCorumba,
  RUAS_CORUMBA_PADRAO,
  RuaCorumbaItem,
  buscarRuaCorumba,
  normalizarNomeRua,
} from '@/utils/corumbaRuas';
import {
  normalizarEndToEndId,
  validarPixDuplicidade,
  atomicLockPixEndToEndId,
  removerLockPixEndToEndId,
  CHAVE_STORAGE_PAGAMENTOS,
  PixValidationResult,
} from '@/utils/pixValidation';
import {
  connectWebSocket,
  subscribeRealtime,
  emitRealtimeSync,
  fetchServerStore,
  sendServerBulkSync,
  setKnownVersion,
} from '@/utils/realtime';
import { ReciboPagamentoDados, formatarEnderecoCompletoCliente } from '@/utils/reciboUtils';
import { normalizarDataIso, obterHojeIso } from '@/utils/mensalidadeUtils';

export interface OpcoesBaixaMensalidade {
  formaPagamento: Mensalidade['formaPagamento'];
  valorPago: number;
  dataPagamento?: string; // Data da baixa/recebimento (YYYY-MM-DD)
  tipoAjuste?: 'normal' | 'desconto' | 'isencao';
  valorDesconto?: number;
  justificativa?: string;
  endToEndId?: string;
}

export interface ParametrosNegociacaoDivida {
  clienteId: string;
  modo: 'parcelamento' | 'quitacao_desconto';
  escopo: 'todas_abertas' | 'somente_vencidas';
  faturaIds: string[];
  valorTotalSelecionado: number;
  formaPagamento: Mensalidade['formaPagamento'];
  dataPagamento: string;
  endToEndId?: string;
  observacao?: string;
  reativarSinalCortado?: boolean;
  // Parcelamento
  valorEntrada?: number;
  quantidadeParcelas?: number;
  acrescentarMensalidadeMesSemFatura?: boolean;
  // Quitação com desconto
  valorDesconto?: number;
  justificativaDesconto?: string;
}

export interface ResultadoNegociacaoDivida {
  sucesso: boolean;
  mensagem?: string;
  recibo?: ReciboPagamentoDados;
}

interface DataContextType {
  clientes: Cliente[];
  mensalidades: Mensalidade[];
  recebedores: Recebedor[];
  auditoriaLogs: AuditoriaLog[];
  usuarios: User[];
  servicosComissao: ServicoComissao[];
  pagamentos: RegistroPagamento[];
  
  // Clientes & TV
  addCliente: (cliente: Omit<Cliente, 'id' | 'totalAberto' | 'totalPago' | 'dataCadastro'>) => Cliente;
  addClienteComFaturas: (
    cliente: Omit<Cliente, 'id' | 'totalAberto' | 'totalPago' | 'dataCadastro'>,
    faturasRetroativas?: Array<{
      referencia: string;
      dataVencimento: string;
      dataPagamento?: string;
      status: 'pago' | 'pendente';
      valor: number;
    }>
  ) => Cliente;
  updateCliente: (id: string, dados: Partial<Cliente>) => void;
  deleteCliente: (id: string) => void;
  getClienteById: (id: string) => Cliente | undefined;
  desbloquearSinalConfianca: (clienteId: string) => void;
  bloquearSinal: (clienteId: string) => void;
  reativarSinal: (clienteId: string) => void;
  addHistoricoCliente: (
    clienteId: string,
    item: Omit<HistoricoClienteItem, 'id' | 'dataHora' | 'clienteId'> & { dataHora?: string }
  ) => void;
  abrirManutencaoCliente: (
    clienteId: string,
    motivo: string,
    abertoPor?: string,
    diasAtraso?: number,
    valorDebito?: number
  ) => ManutencaoCliente | null;

  // Mensalidades
  addMensalidade: (mensalidade: Omit<Mensalidade, 'id'>) => Mensalidade;
  updateMensalidade: (id: string, dados: Partial<Mensalidade>) => void;
  baixarMensalidade: (
    id: string,
    formaPagamentoOuOpcoes?: Mensalidade['formaPagamento'] | OpcoesBaixaMensalidade,
    valorPagoLegado?: number
  ) => { sucesso: boolean; mensagem?: string };
  desfazerBaixaMensalidade: (id: string, motivo?: string) => { sucesso: boolean; mensagem?: string };
  verificarPixDuplicado: (endToEndId: string, ignorarMensalidadeId?: string) => PixValidationResult;
  cancelarMensalidade: (id: string, motivo?: string) => void;
  gerarProximos12Meses: () => number;
  negociarDividaCliente: (params: ParametrosNegociacaoDivida) => ResultadoNegociacaoDivida;

  // Lembretes & Agenda
  lembretes: LembreteAgenda[];
  addLembrete: (dados: Omit<LembreteAgenda, 'id' | 'dataCriacao' | 'status'>) => LembreteAgenda;
  marcarLembreteRealizado: (id: string, observacao?: string) => void;
  reagendarLembrete: (id: string, novaData: string, novaHora?: string, motivo?: string) => void;
  cancelarLembrete: (id: string, motivo?: string) => void;
  excluirLembrete: (id: string) => void;

  // Recebedores
  addRecebedor: (rec: Omit<Recebedor, 'id' | 'saldoEstimado'>) => void;
  updateRecebedor: (id: string, dados: Partial<Recebedor>) => void;
  toggleRecebedorAtivo: (id: string) => void;

  // Comissões dos Técnicos (Instalação, Reativação, Ponto Adicional, etc.)
  addServicoComissao: (dados: Omit<ServicoComissao, 'id'>) => ServicoComissao;
  pagarComissao: (id: string) => void;
  excluirServicoComissao: (id: string, motivo?: string) => void;

  // Usuários (Gestão Restrita ao Master)
  addUsuario: (dados: {
    name: string;
    telefone: string;
    cpf: string;
    senha: string;
    setor: UserSetor;
    email?: string;
    role?: User['role'];
    cargo?: string;
  }) => boolean;
  updateUsuario: (id: string, dados: Partial<User>) => void;
  alterarSenhaUsuario: (id: string, novaSenha: string) => boolean;
  deleteUsuario: (id: string) => void;
  toggleUsuarioAtivo: (id: string) => void;

  // Utilitários & Importação
  registrarAuditoria: (acao: string, modulo: AuditoriaLog['modulo'], detalhes: string) => void;
  importarClientesCSV: (csvText: string) => {
    importados: number;
    mensalidadesCriadas?: number;
    pagamentosRegistrados?: number;
    erros: string[];
  };
  importarMensalidadesCSV: (csvText: string) => { importados: number; erros: string[] };
  exportarBackupJSON: () => void;
  restaurarBackupJSON: (jsonStr: string) => boolean;
  restaurarDadosIniciais: () => void;
  limparDadosClientes: (senhaMaster: string) => { success: boolean; message?: string };

  // Catálogo de Ruas dos Blocos do Corumbá (1 a 7)
  ruasCorumba: RuaCorumbaItem[];
  cadastrarRuaCorumba: (nomeRua: string, bloco: BlocoCorumba) => { success: boolean; message: string; item?: RuaCorumbaItem };
  removerRuaCorumba: (id: string) => void;

  // Cópias de Segurança Diária & Semanal
  snapshotsDiarios: DailyBackupSnapshot[];
  salvarBackupDiarioManual: () => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

const SEED_CLIENTES_TV: Cliente[] = [];

const SEED_MENSALIDADES_TV: Mensalidade[] = [];

const SEED_RECEBEDORES_TV: Recebedor[] = [];

const SEED_USUARIOS_EQUIPE: User[] = [
  {
    id: 'usr_op_1',
    name: 'Mariana Duarte',
    telefone: '(11) 98877-6655',
    cpf: '321.654.987-00',
    email: 'mariana.cobranca@suatv.com.br',
    senha: '123',
    role: 'financeiro',
    setor: 'Financeiro',
    cargo: 'Analista Financeira & Baixas de TV',
    active: true,
    isMaster: false,
    dataCriacao: '2026-02-15',
  },
  {
    id: 'usr_op_2',
    name: 'Lucas Nogueira',
    telefone: '(11) 97766-5544',
    cpf: '456.789.123-11',
    email: 'lucas.negociacao@suatv.com.br',
    senha: '123',
    role: 'operador',
    setor: 'Administrativo',
    cargo: 'Operador de Cobrança & Retenção de Sinal',
    active: true,
    isMaster: false,
    dataCriacao: '2026-03-01',
  },
  {
    id: 'usr_op_3',
    name: 'Yasmin',
    telefone: '(11) 98888-7777',
    cpf: '123.456.789-00',
    email: 'yasmin.atendimento@suatv.com.br',
    senha: '123',
    role: 'operador',
    setor: 'Administrativo',
    cargo: 'Operadora de Cobrança & Atendimento',
    active: true,
    isMaster: false,
    dataCriacao: '2026-03-01',
  },
];

const SEED_SERVICOS_COMISSAO: ServicoComissao[] = [];

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user, isMaster, validarSenhaMaster } = useAuth();

  const [clientes, setClientes] = useState<Cliente[]>(() => {
    try {
      // Limpar chaves legadas com dados mockados de demonstração
      localStorage.removeItem('gestao_tv_clientes_v2');
      localStorage.removeItem('gestao_tv_clientes');
      const saved = localStorage.getItem('gestao_tv_clientes_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.filter((c: Cliente) => !c.id.startsWith('cli_tv_'));
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [mensalidades, setMensalidades] = useState<Mensalidade[]>(() => {
    try {
      localStorage.removeItem('gestao_tv_mensalidades_v2');
      localStorage.removeItem('gestao_tv_mensalidades');
      const saved = localStorage.getItem('gestao_tv_mensalidades_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.filter((m: Mensalidade) => !m.id.startsWith('fat_101') && !m.clienteId?.startsWith('cli_tv_'));
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [recebedores, setRecebedores] = useState<Recebedor[]>(() => {
    try {
      localStorage.removeItem('gestao_tv_recebedores_v2');
      localStorage.removeItem('gestao_tv_recebedores');
      localStorage.removeItem('gestao_tv_recebedores_v3');
      const saved = localStorage.getItem('gestao_tv_recebedores_v4');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  const [auditoriaLogs, setAuditoriaLogs] = useState<AuditoriaLog[]>(() => {
    try {
      localStorage.removeItem('gestao_tv_auditoria_v2');
      localStorage.removeItem('gestao_tv_auditoria');
      const saved = localStorage.getItem('gestao_tv_auditoria_v3');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  const [usuarios, setUsuarios] = useState<User[]>(() => {
    let list3: User[] = [];
    let list2: User[] = [];
    let excluidos: string[] = [];
    try {
      const sexc = localStorage.getItem('gestao_tv_usuarios_excluidos');
      if (sexc) excluidos = JSON.parse(sexc);
    } catch {}
    try {
      const s3 = localStorage.getItem('gestao_tv_usuarios_v3');
      if (s3) list3 = JSON.parse(s3);
    } catch {}
    try {
      const s2 = localStorage.getItem('gestao_tv_usuarios_v2');
      if (s2) list2 = JSON.parse(s2);
    } catch {}

    const map = new Map<string, User>();
    SEED_USUARIOS_EQUIPE.forEach((u) => {
      if (!excluidos.includes(u.id)) map.set(u.id, u);
    });
    if (Array.isArray(list2)) {
      list2.forEach((u) => {
        if (u && u.id && !excluidos.includes(u.id)) map.set(u.id, u);
      });
    }
    if (Array.isArray(list3)) {
      list3.forEach((u) => {
        if (u && u.id && !excluidos.includes(u.id)) map.set(u.id, u);
      });
    }

    return Array.from(map.values());
  });

  const [servicosComissao, setServicosComissao] = useState<ServicoComissao[]>(() => {
    try {
      localStorage.removeItem('gestao_tv_comissoes_v2');
      localStorage.removeItem('gestao_tv_comissoes');
      const saved = localStorage.getItem('gestao_tv_comissoes_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.filter(
          (s: ServicoComissao) =>
            !['srv_1', 'srv_2', 'srv_3', 'srv_4', 'srv_5'].includes(s.id) &&
            s.clienteNome !== 'Carlos Eduardo Nogueira'
        );
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [pagamentos, setPagamentos] = useState<RegistroPagamento[]>(() => {
    try {
      const saved = localStorage.getItem(CHAVE_STORAGE_PAGAMENTOS);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  const [lembretes, setLembretes] = useState<LembreteAgenda[]>(() => {
    try {
      const saved = localStorage.getItem('gestao_tv_lembretes_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  const [ruasCorumbaCustom, setRuasCorumbaCustom] = useState<RuaCorumbaItem[]>(() => {
    try {
      const saved = localStorage.getItem('gestao_tv_ruas_corumba_custom_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const ruasCorumba = useMemo(() => {
    const mapa = new Map<string, RuaCorumbaItem>();
    RUAS_CORUMBA_PADRAO.forEach((r) => {
      mapa.set(normalizarNomeRua(r.rua), r);
    });
    ruasCorumbaCustom.forEach((r) => {
      if (r && r.rua && BLOCOS_CORUMBA.includes(r.bloco)) {
        mapa.set(normalizarNomeRua(r.rua), { ...r, custom: true });
      }
    });
    return Array.from(mapa.values());
  }, [ruasCorumbaCustom]);

  useEffect(() => {
    localStorage.setItem('gestao_tv_ruas_corumba_custom_v1', JSON.stringify(ruasCorumbaCustom));
  }, [ruasCorumbaCustom]);

  useEffect(() => {
    localStorage.setItem('gestao_tv_lembretes_v1', JSON.stringify(lembretes));
  }, [lembretes]);

  useEffect(() => {
    localStorage.setItem(CHAVE_STORAGE_PAGAMENTOS, JSON.stringify(pagamentos));
  }, [pagamentos]);

  // Sincronização em tempo real (WebSockets + Polling + BroadcastChannel + Server) entre todos os usuários
  useEffect(() => {
    connectWebSocket();

    // Carrega dados consolidados do servidor
    fetchServerStore().then((serverData) => {
      if (serverData) {
        if (typeof serverData.version === 'number') {
          setKnownVersion(serverData.version);
        }

        const serverHasData =
          (Array.isArray(serverData.clientes) && serverData.clientes.length > 0) ||
          (Array.isArray(serverData.mensalidades) && serverData.mensalidades.length > 0);

        if (serverHasData) {
          // Servidor possui dados consolidados: adota como fonte de verdade
          if (Array.isArray(serverData.clientes)) setClientes(serverData.clientes);
          if (Array.isArray(serverData.mensalidades)) setMensalidades(serverData.mensalidades);
          if (Array.isArray(serverData.recebedores)) setRecebedores(serverData.recebedores);
          if (Array.isArray(serverData.servicosComissao)) setServicosComissao(serverData.servicosComissao);
          if (Array.isArray(serverData.pagamentos)) setPagamentos(serverData.pagamentos);
          if (Array.isArray(serverData.lembretes)) setLembretes(serverData.lembretes);
          if (Array.isArray(serverData.ruasCorumba)) setRuasCorumbaCustom(serverData.ruasCorumba);
          if (Array.isArray(serverData.auditoriaLogs)) setAuditoriaLogs(serverData.auditoriaLogs);
          if (Array.isArray(serverData.usuarios) && serverData.usuarios.length > 0) setUsuarios(serverData.usuarios);
        } else {
          // Se o servidor ainda estiver vazio mas este navegador já possuir dados no localStorage, faz o seed para o servidor
          let localCli: Cliente[] = [];
          try {
            const s = localStorage.getItem('gestao_tv_clientes_v3');
            if (s) localCli = JSON.parse(s);
          } catch {}

          if (localCli.length > 0 || ruasCorumbaCustom.length > 0) {
            sendServerBulkSync({
              clientes,
              mensalidades,
              recebedores,
              servicosComissao,
              pagamentos,
              lembretes,
              ruasCorumba: ruasCorumbaCustom,
              auditoriaLogs,
              usuarios,
            });
          }
        }
      }
    });

    const unsubscribe = subscribeRealtime((event) => {
      if (event.type === 'init' || event.type === 'bulk-sync') {
        const d = event.data;
        if (d) {
          if (Array.isArray(d.clientes)) setClientes(d.clientes);
          if (Array.isArray(d.mensalidades)) setMensalidades(d.mensalidades);
          if (Array.isArray(d.recebedores)) setRecebedores(d.recebedores);
          if (Array.isArray(d.servicosComissao)) setServicosComissao(d.servicosComissao);
          if (Array.isArray(d.pagamentos)) setPagamentos(d.pagamentos);
          if (Array.isArray(d.lembretes)) setLembretes(d.lembretes);
          if (Array.isArray(d.ruasCorumba)) setRuasCorumbaCustom(d.ruasCorumba);
          if (Array.isArray(d.auditoriaLogs)) setAuditoriaLogs(d.auditoriaLogs);
          if (Array.isArray(d.usuarios) && d.usuarios.length > 0) setUsuarios(d.usuarios);
        }
      } else if (event.type === 'reset') {
        setClientes([]);
        setMensalidades([]);
        setServicosComissao([]);
        setAuditoriaLogs([]);
      } else if (event.type === 'sync' && event.entity && event.action) {
        const { entity, action, data } = event;
        if (entity === 'clientes') {
          if (action === 'create') {
            setClientes((prev) => (prev.some((c) => c.id === data.id) ? prev : [data, ...prev]));
          } else if (action === 'batch_create') {
            if (Array.isArray(data)) {
              setClientes((prev) => {
                const ids = new Set(data.map((x: any) => x.id));
                return [...data, ...prev.filter((c) => !ids.has(c.id))];
              });
            }
          } else if (action === 'update') {
            setClientes((prev) => prev.map((c) => (c.id === data.id ? { ...c, ...data } : c)));
          } else if (action === 'delete') {
            const delId = typeof data === 'string' ? data : data?.id;
            setClientes((prev) => {
              const cliAlvo = prev.find((c) => c.id === delId);
              const contratoAlvo = cliAlvo?.numeroContrato;
              // Exclusão em cascata em tempo real para todos os usuários
              setMensalidades((mPrev) => mPrev.filter((m) => m.clienteId !== delId && (!contratoAlvo || m.numeroContrato !== contratoAlvo)));
              setLembretes((lPrev) => lPrev.filter((l) => l.clienteId !== delId && (!contratoAlvo || l.numeroContrato !== contratoAlvo)));
              setServicosComissao((sPrev) => sPrev.filter((s) => s.clienteId !== delId && (!contratoAlvo || s.numeroContrato !== contratoAlvo)));
              setPagamentos((pPrev) => pPrev.filter((p) => p.clienteId !== delId && (!contratoAlvo || p.numeroContrato !== contratoAlvo)));
              return prev.filter((c) => c.id !== delId);
            });
          } else if (action === 'replace') {
            if (Array.isArray(data)) setClientes(data);
          }
        } else if (entity === 'mensalidades') {
          if (action === 'create') {
            setMensalidades((prev) => (prev.some((m) => m.id === data.id) ? prev : [data, ...prev]));
          } else if (action === 'batch_create') {
            if (Array.isArray(data)) {
              setMensalidades((prev) => {
                const ids = new Set(data.map((x: any) => x.id));
                return [...data, ...prev.filter((m) => !ids.has(m.id))];
              });
            }
          } else if (action === 'update') {
            setMensalidades((prev) => prev.map((m) => (m.id === data.id ? { ...m, ...data } : m)));
          } else if (action === 'delete') {
            const delId = typeof data === 'string' ? data : data?.id;
            setMensalidades((prev) => prev.filter((m) => m.id !== delId));
          } else if (action === 'replace') {
            if (Array.isArray(data)) setMensalidades(data);
          }
        } else if (entity === 'pagamentos') {
          if (action === 'create') {
            setPagamentos((prev) => (prev.some((p) => p.id === data.id) ? prev : [data, ...prev]));
          } else if (action === 'replace') {
            if (Array.isArray(data)) setPagamentos(data);
          }
        } else if (entity === 'recebedores') {
          if (action === 'create') {
            setRecebedores((prev) => (prev.some((r) => r.id === data.id) ? prev : [...prev, data]));
          } else if (action === 'update') {
            setRecebedores((prev) => prev.map((r) => (r.id === data.id ? { ...r, ...data } : r)));
          } else if (action === 'delete') {
            const delId = typeof data === 'string' ? data : data?.id;
            setRecebedores((prev) => prev.filter((r) => r.id !== delId));
          } else if (action === 'replace') {
            if (Array.isArray(data)) setRecebedores(data);
          }
        } else if (entity === 'lembretes') {
          if (action === 'create') {
            setLembretes((prev) => (prev.some((l) => l.id === data.id) ? prev : [data, ...prev]));
          } else if (action === 'update') {
            setLembretes((prev) => prev.map((l) => (l.id === data.id ? { ...l, ...data } : l)));
          } else if (action === 'delete') {
            const delId = typeof data === 'string' ? data : data?.id;
            setLembretes((prev) => prev.filter((l) => l.id !== delId));
          } else if (action === 'replace') {
            if (Array.isArray(data)) setLembretes(data);
          }
        } else if (entity === 'servicosComissao') {
          if (action === 'create') {
            setServicosComissao((prev) => (prev.some((s) => s.id === data.id) ? prev : [data, ...prev]));
          } else if (action === 'update') {
            setServicosComissao((prev) => prev.map((s) => (s.id === data.id ? { ...s, ...data } : s)));
          } else if (action === 'delete') {
            const delId = typeof data === 'string' ? data : data?.id;
            setServicosComissao((prev) => prev.filter((s) => s.id !== delId));
          } else if (action === 'replace') {
            if (Array.isArray(data)) setServicosComissao(data);
          }
        } else if (entity === 'usuarios') {
          if (action === 'create') {
            setUsuarios((prev) => (prev.some((u) => u.id === data.id) ? prev : [...prev, data]));
          } else if (action === 'update') {
            setUsuarios((prev) => prev.map((u) => (u.id === data.id ? { ...u, ...data } : u)));
          } else if (action === 'delete') {
            const delId = typeof data === 'string' ? data : data?.id;
            setUsuarios((prev) => prev.filter((u) => u.id !== delId));
          } else if (action === 'replace') {
            if (Array.isArray(data)) setUsuarios(data);
          }
        } else if (entity === 'ruasCorumba') {
          if (action === 'create') {
            setRuasCorumbaCustom((prev) => (prev.some((r) => r.id === data.id) ? prev : [...prev, data]));
          } else if (action === 'delete') {
            const delId = typeof data === 'string' ? data : data?.id;
            setRuasCorumbaCustom((prev) => prev.filter((r) => r.id !== delId));
          } else if (action === 'replace') {
            if (Array.isArray(data)) setRuasCorumbaCustom(data);
          }
        } else if (entity === 'auditoriaLogs') {
          if (action === 'create') {
            setAuditoriaLogs((prev) => [data, ...prev]);
          } else if (action === 'replace') {
            if (Array.isArray(data)) setAuditoriaLogs(data);
          }
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    localStorage.setItem('gestao_tv_clientes_v3', JSON.stringify(clientes));
  }, [clientes]);

  useEffect(() => {
    localStorage.setItem('gestao_tv_mensalidades_v3', JSON.stringify(mensalidades));
  }, [mensalidades]);

  useEffect(() => {
    localStorage.setItem('gestao_tv_recebedores_v3', JSON.stringify(recebedores));
  }, [recebedores]);

  useEffect(() => {
    localStorage.setItem('gestao_tv_auditoria_v3', JSON.stringify(auditoriaLogs));
  }, [auditoriaLogs]);

  useEffect(() => {
    localStorage.setItem('gestao_tv_comissoes_v3', JSON.stringify(servicosComissao));
  }, [servicosComissao]);

  useEffect(() => {
    localStorage.setItem('gestao_tv_usuarios_v3', JSON.stringify(usuarios));
    localStorage.setItem('gestao_tv_usuarios_v2', JSON.stringify(usuarios));
  }, [usuarios]);

  // Cópia de Segurança Diária Automática
  const [snapshotsDiarios, setSnapshotsDiarios] = useState<DailyBackupSnapshot[]>(() => {
    return obterSnapshotsDiarios();
  });

  // Salva e mantém a cópia diária sempre atualizada quando houver clientes/mensalidades
  useEffect(() => {
    if (clientes.length > 0 || mensalidades.length > 0) {
      salvarSnapshotDiario(clientes, mensalidades);
      setSnapshotsDiarios(obterSnapshotsDiarios());
    }
  }, [clientes, mensalidades]);

  // Rotina de verificação contínua (Background Check):
  // 1. Snapshot diário garantido
  // 2. Disparo automático aos sábados às 23:59 sem intervenção manual
  useEffect(() => {
    const rotinaInterval = setInterval(() => {
      // 1. Garante snapshot diário
      if (clientes.length > 0 || mensalidades.length > 0) {
        salvarSnapshotDiario(clientes, mensalidades);
        setSnapshotsDiarios(obterSnapshotsDiarios());
      }

      // 2. Checa se o horário de envio de sábado às 23:59 foi atingido
      try {
        const configRaw = localStorage.getItem('tv_backup_email_config');
        if (configRaw) {
          const config = JSON.parse(configRaw);
          if (config.ativo && config.emailDestino && config.proximoEnvio) {
            const dataProximo = new Date(config.proximoEnvio);
            const agora = new Date();
            if (agora.getTime() >= dataProximo.getTime()) {
              // Dispara envio programático do backup semanal
              enviarBackupPorEmail(config.emailDestino, clientes, mensalidades, agora);
              const novoProximo = calcularProximoSabado2359(agora);
              const novoConfig = {
                ...config,
                ultimoEnvio: agora.toISOString(),
                proximoEnvio: novoProximo,
              };
              localStorage.setItem('tv_backup_email_config', JSON.stringify(novoConfig));
              toast.success(`Cópia de segurança semanal (Sábado 23:59) processada e enviada para ${config.emailDestino}!`);
            }
          }
        }
      } catch (err) {
        console.error('Erro na rotina de agendamento semanal:', err);
      }
    }, 60000); // Executa a cada minuto

    return () => clearInterval(rotinaInterval);
  }, [clientes, mensalidades]);

  const salvarBackupDiarioManual = () => {
    if (clientes.length === 0) {
      toast.error('Nenhum cliente cadastrado para gerar cópia de segurança.');
      return;
    }
    const snap = salvarSnapshotDiario(clientes, mensalidades, true);
    if (snap) {
      setSnapshotsDiarios(obterSnapshotsDiarios());
      toast.success('Cópia de segurança diária salva com sucesso!', {
        description: `${snap.totalClientes} clientes e ${snap.totalMensalidades} faturas registrados no snapshot de ${snap.dataHora}.`,
      });
    }
  };

  // REGRA DE OURO: Registrar todos os eventos na Trilha de Auditoria MENOS os do Master!
  // O Master faz qualquer movimentação sem salvar o evento na Trilha de Auditoria & Segurança (ou seja, NÃO DEIXA RASTRO).
  const registrarAuditoria = (acao: string, modulo: AuditoriaLog['modulo'], detalhes: string) => {
    if (isMaster || (user && typeof user === 'object' && (user.isMaster || user.role === 'master'))) {
      // MASTER NÃO DEIXA RASTRO! Ignora gravação de log.
      return;
    }

    const novoLog: AuditoriaLog = {
      id: `aud_${Date.now()}`,
      dataHora: new Date().toLocaleString('pt-BR'),
      usuarioNome: user && typeof user === 'object' ? user.name : 'Operador',
      usuarioEmail: user && typeof user === 'object' ? user.telefone || user.email : 'operador@suatv.com.br',
      acao,
      modulo,
      detalhes,
    };
    setAuditoriaLogs((prev) => [novoLog, ...prev]);
    emitRealtimeSync('auditoriaLogs', 'create', novoLog);
  };

  // Usuários (Setor Administrativo, Financeiro e Master fazem o mesmo serviço)
  const addUsuario = (dados: {
    name: string;
    telefone: string;
    cpf: string;
    senha: string;
    setor: UserSetor;
    email?: string;
    role?: User['role'];
    cargo?: string;
  }): boolean => {
    if (!dados.name || !dados.name.trim()) {
      toast.error('Informe o nome do colaborador.');
      return false;
    }

    const cleanPhone = dados.telefone ? dados.telefone.replace(/\D/g, '') : '';
    const formattedPhone = dados.telefone && dados.telefone.trim()
      ? dados.telefone.trim()
      : '(11) 98888-7777';

    const formattedCpf = dados.cpf && dados.cpf.trim()
      ? dados.cpf.trim()
      : '000.000.000-00';

    const rawSenha = dados.senha && dados.senha.trim() ? dados.senha.trim() : '123';

    const primeiroNomeLogin = dados.name.trim().split(/\s+/)[0].toLowerCase();

    const novoUsuario: User = {
      id: `usr_${Date.now()}`,
      name: dados.name.trim(),
      telefone: formattedPhone,
      cpf: formattedCpf,
      email: dados.email?.trim() || `${primeiroNomeLogin}@suatv.com.br`,
      senha: rawSenha,
      role: dados.role || (dados.setor === 'Financeiro' ? 'financeiro' : 'operador'),
      setor: dados.setor || 'Administrativo',
      cargo: dados.cargo?.trim() || (dados.setor === 'Financeiro' ? 'Operador Financeiro' : 'Operador Administrativo'),
      active: true,
      isMaster: false,
      dataCriacao: new Date().toISOString().split('T')[0],
      login: primeiroNomeLogin,
    } as User;

    // Se o usuário foi anteriormente excluído, remove da lista de excluídos
    try {
      const sexc = localStorage.getItem('gestao_tv_usuarios_excluidos');
      if (sexc) {
        const excluidos: string[] = JSON.parse(sexc);
        const filtrados = excluidos.filter((id) => id !== novoUsuario.id && !id.includes(primeiroNomeLogin));
        localStorage.setItem('gestao_tv_usuarios_excluidos', JSON.stringify(filtrados));
      }
    } catch {}

    setUsuarios((prev) => {
      // Se já houver um usuário com o mesmo nome/login, atualiza em vez de duplicar
      const filtered = prev.filter(
        (u) =>
          u.name.trim().split(/\s+/)[0].toLowerCase() !== primeiroNomeLogin &&
          u.id !== novoUsuario.id
      );
      const updated = [...filtered, novoUsuario];
      localStorage.setItem('gestao_tv_usuarios_v3', JSON.stringify(updated));
      localStorage.setItem('gestao_tv_usuarios_v2', JSON.stringify(updated));
      emitRealtimeSync('usuarios', 'create', novoUsuario);
      return updated;
    });

    registrarAuditoria(
      'Novo Colaborador Cadastrado',
      'Seguranca',
      `Usuário ${novoUsuario.name} (Login: ${primeiroNomeLogin} / Tel: ${novoUsuario.telefone} - Setor: ${novoUsuario.setor}) criado.`
    );

    toast.success('Novo colaborador cadastrado com sucesso!', {
      description: `Login de acesso: ${primeiroNomeLogin} | Senha: ${novoUsuario.senha}`,
    });
    return true;
  };

  const updateUsuario = (id: string, dados: Partial<User>) => {
    if (!isMaster) {
      toast.error('Apenas o Master pode editar colaboradores.');
      return;
    }
    setUsuarios((prev) => {
      const updated = prev.map((u) => (u.id === id ? { ...u, ...dados } : u));
      localStorage.setItem('gestao_tv_usuarios_v3', JSON.stringify(updated));
      localStorage.setItem('gestao_tv_usuarios_v2', JSON.stringify(updated));
      emitRealtimeSync('usuarios', 'update', { id, ...dados });
      return updated;
    });
    toast.success('Colaborador atualizado!');
  };

  const alterarSenhaUsuario = (id: string, novaSenha: string): boolean => {
    if (!isMaster) {
      toast.error('Apenas o Master tem permissão para redefinir senhas da equipe.');
      return false;
    }
    if (!novaSenha || novaSenha.trim().length < 3) {
      toast.error('A nova senha deve ter no mínimo 3 caracteres.');
      return false;
    }

    let userAlvoNome = '';
    setUsuarios((prev) => {
      const updated = prev.map((u) => {
        if (u.id === id) {
          userAlvoNome = u.name;
          return { ...u, senha: novaSenha.trim() };
        }
        return u;
      });
      localStorage.setItem('gestao_tv_usuarios_v3', JSON.stringify(updated));
      localStorage.setItem('gestao_tv_usuarios_v2', JSON.stringify(updated));
      emitRealtimeSync('usuarios', 'update', { id, senha: novaSenha.trim() });
      return updated;
    });

    toast.success(`Senha do colaborador ${userAlvoNome} redefinida com sucesso para "${novaSenha.trim()}"!`);
    return true;
  };

  const deleteUsuario = (id: string) => {
    const checkIsMaster = isMaster || (user && typeof user === 'object' && (user.isMaster || user.role === 'master'));
    if (!checkIsMaster) {
      toast.error('Apenas o Master pode excluir usuários.');
      return;
    }
    const alvo = usuarios.find((u) => u.id === id);
    if (!alvo) return;
    setUsuarios((prev) => {
      const updated = prev.filter((u) => u.id !== id);
      localStorage.setItem('gestao_tv_usuarios_v3', JSON.stringify(updated));
      localStorage.setItem('gestao_tv_usuarios_v2', JSON.stringify(updated));
      try {
        const sexc = localStorage.getItem('gestao_tv_usuarios_excluidos');
        const excluidos: string[] = sexc ? JSON.parse(sexc) : [];
        if (!excluidos.includes(id)) {
          excluidos.push(id);
          localStorage.setItem('gestao_tv_usuarios_excluidos', JSON.stringify(excluidos));
        }
      } catch {}
      emitRealtimeSync('usuarios', 'delete', id);
      return updated;
    });
    toast.success(`Colaborador ${alvo.name} foi excluído com sucesso.`);
  };

  const toggleUsuarioAtivo = (id: string) => {
    const checkIsMaster = isMaster || (user && typeof user === 'object' && (user.isMaster || user.role === 'master'));
    if (!checkIsMaster) {
      toast.error('Apenas o Master pode alterar o status de acesso.');
      return;
    }
    setUsuarios((prev) => {
      let toggledState = false;
      const updated = prev.map((u) => {
        if (u.id === id) {
          toggledState = !u.active;
          return { ...u, active: toggledState };
        }
        return u;
      });
      localStorage.setItem('gestao_tv_usuarios_v3', JSON.stringify(updated));
      localStorage.setItem('gestao_tv_usuarios_v2', JSON.stringify(updated));
      emitRealtimeSync('usuarios', 'update', { id, active: toggledState });
      return updated;
    });
  };

  // Funções de Sinal de TV
  const desbloquearSinalConfianca = (clienteId: string) => {
    let updatedCli: Cliente | null = null;
    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === clienteId) {
          const hoje = new Date().toISOString().split('T')[0];
          registrarAuditoria(
            'Desbloqueio em Confiança (48h)',
            'Sinal_TV',
            `Sinal de TV liberado em confiança para ${c.nome} (Contrato: ${c.numeroContrato}). Prazo: 48 horas.`
          );
          updatedCli = {
            ...c,
            statusSinal: 'desbloqueio_confianca',
            dataDesbloqueioConfianca: hoje,
          };
          return updatedCli;
        }
        return c;
      })
    );
    if (updatedCli) {
      emitRealtimeSync('clientes', 'update', updatedCli);
    }
    toast.success('Desbloqueio em confiança ativado!', {
      description: 'Sinal de TV liberado provisoriamente por 48 horas.',
    });
  };

  const bloquearSinal = (clienteId: string) => {
    let updatedCli: Cliente | null = null;
    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === clienteId) {
          registrarAuditoria(
            'Corte de Sinal de TV',
            'Sinal_TV',
            `Sinal suspenso para ${c.nome} (${c.numeroContrato}) por pendência financeira.`
          );
          updatedCli = {
            ...c,
            statusSinal: 'bloqueado',
            status: 'atrasado',
          };
          return updatedCli;
        }
        return c;
      })
    );
    if (updatedCli) {
      emitRealtimeSync('clientes', 'update', updatedCli);
    }
    toast.error('Sinal de TV bloqueado!', {
      description: 'Comando de suspensão de sinal enviado com sucesso.',
    });
  };

  const reativarSinal = (clienteId: string) => {
    let updatedCli: Cliente | null = null;
    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === clienteId) {
          registrarAuditoria(
            'Sinal Reativado',
            'Sinal_TV',
            `Sinal de TV 100% restabelecido para o assinante ${c.nome} (${c.numeroContrato}).`
          );
          updatedCli = {
            ...c,
            statusSinal: 'ativo',
          };
          return updatedCli;
        }
        return c;
      })
    );
    if (updatedCli) {
      emitRealtimeSync('clientes', 'update', updatedCli);
    }
    toast.success('Sinal de TV 100% reativado!', {
      description: 'Transmissão e canais liberados.',
    });
  };

  // Clientes
  const addClienteComFaturas = (
    dados: Omit<Cliente, 'id' | 'totalAberto' | 'totalPago' | 'dataCadastro'>,
    faturasRetroativas: Array<{
      referencia: string;
      dataVencimento: string;
      dataPagamento?: string;
      status: 'pago' | 'pendente';
      valor: number;
    }> = []
  ) => {
    const contratoAuto = dados.numeroContrato || gerarNumeroContrato(clientes);
    const novoId = `cli_${Date.now()}`;

    let totalPago = 0;
    let totalAberto = 0;

    const novasMensalidades: Mensalidade[] = faturasRetroativas.map((f, idx) => {
      const isPago = f.status === 'pago';
      if (isPago) {
        totalPago += f.valor;
      } else {
        totalAberto += f.valor;
      }

      return {
        id: `men_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        clienteId: novoId,
        clienteNome: dados.nome,
        numeroContrato: contratoAuto,
        planoTV: dados.planoTV || 'Mensal',
        referencia: f.referencia,
        vencimento: f.dataVencimento,
        dataPagamento: isPago ? (f.dataPagamento || f.dataVencimento) : undefined,
        valorOriginal: f.valor,
        valorFinal: f.valor,
        status: f.status,
        formaPagamento: isPago ? 'PIX' : undefined,
        jurosMulta: 0,
      };
    });

    const hojeIso = new Date().toISOString().split('T')[0];
    const temFaturaAtrasada = faturasRetroativas.some(
      (f) => f.status !== 'pago' && f.dataVencimento < hojeIso
    );

    const novo: Cliente = {
      ...dados,
      id: novoId,
      numeroContrato: contratoAuto,
      totalAberto,
      totalPago,
      dataCadastro: new Date().toISOString().split('T')[0],
      statusSinal: dados.statusSinal || 'ativo',
      status: temFaturaAtrasada ? 'atrasado' : 'adimplente',
    };

    setClientes((prev) => [novo, ...prev]);
    emitRealtimeSync('clientes', 'create', novo);

    if (novasMensalidades.length > 0) {
      setMensalidades((prev) => [...novasMensalidades, ...prev]);
      emitRealtimeSync('mensalidades', 'batch_create', novasMensalidades);
    }

    registrarAuditoria(
      'Novo Assinante Cadastrado',
      'Clientes',
      `Assinante ${novo.nome} (${novo.numeroContrato} - Plano: ${novo.planoTV}) cadastrado com ${novasMensalidades.length} mensalidades retroativas.`
    );
    toast.success('Assinante cadastrado com sucesso!', {
      description: `${novo.nome} - ${novo.numeroContrato}${novasMensalidades.length > 0 ? ` (${novasMensalidades.length} meses configurados)` : ''}`,
    });
    return novo;
  };

  const addCliente = (dados: Omit<Cliente, 'id' | 'totalAberto' | 'totalPago' | 'dataCadastro'>) => {
    return addClienteComFaturas(dados, []);
  };

  const updateCliente = (id: string, dados: Partial<Cliente>) => {
    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const dadosComData = { ...dados };
          if (dados.statusSinal && dados.statusSinal !== c.statusSinal && !dados.dataAlteracaoStatus) {
            dadosComData.dataAlteracaoStatus = new Date().toISOString();
          }
          const updated = { ...c, ...dadosComData };
          emitRealtimeSync('clientes', 'update', { id, ...dadosComData });
          registrarAuditoria('Assinante Atualizado', 'Clientes', `Alteração de cadastro de ${updated.nome} (${updated.numeroContrato})`);
          return updated;
        }
        return c;
      })
    );
    toast.success('Cadastro do assinante atualizado!');
  };

  const deleteCliente = (id: string) => {
    const alvo = clientes.find((c) => c.id === id);
    if (!alvo) return;
    const contratoAlvo = alvo.numeroContrato;

    // 1. Remove o cliente
    setClientes((prev) => prev.filter((c) => c.id !== id));
    // 2. Remove todas as mensalidades/faturas/parcelas do cliente
    setMensalidades((prev) => prev.filter((m) => m.clienteId !== id && (!contratoAlvo || m.numeroContrato !== contratoAlvo)));
    // 3. Remove todos os lembretes da agenda vinculados ao cliente
    setLembretes((prev) => prev.filter((l) => l.clienteId !== id && (!contratoAlvo || l.numeroContrato !== contratoAlvo)));
    // 4. Remove serviços técnicos vinculados ao cliente
    setServicosComissao((prev) => prev.filter((s) => s.clienteId !== id && (!contratoAlvo || s.numeroContrato !== contratoAlvo)));
    // 5. Remove pagamentos históricos do cliente
    setPagamentos((prev) => prev.filter((p) => p.clienteId !== id && (!contratoAlvo || p.numeroContrato !== contratoAlvo)));

    emitRealtimeSync('clientes', 'delete', id);
    registrarAuditoria(
      'Assinante Removido',
      'Clientes',
      `Contrato ${alvo.numeroContrato} (${alvo.nome}) e todos os seus registros vinculados (mensalidades, parcelas, lembretes e histórico) foram removidos definitivamente.`
    );
    toast.warning(`Assinante ${alvo.nome} e todas as suas informações foram excluídos com sucesso.`);
  };

  const getClienteById = (id: string) => clientes.find((c) => c.id === id);

  const addHistoricoCliente = (
    clienteId: string,
    item: Omit<HistoricoClienteItem, 'id' | 'dataHora' | 'clienteId'> & { dataHora?: string }
  ) => {
    const novoItem: HistoricoClienteItem = {
      id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      clienteId,
      dataHora: item.dataHora || new Date().toISOString(),
      ...item,
    };
    let updatedCli: Cliente | null = null;
    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === clienteId) {
          const historicoAnterior = c.historico || [];
          updatedCli = {
            ...c,
            historico: [novoItem, ...historicoAnterior],
          };
          return updatedCli;
        }
        return c;
      })
    );
    if (updatedCli) {
      emitRealtimeSync('clientes', 'update', updatedCli);
    }
    registrarAuditoria(
      item.titulo,
      'Clientes',
      `${item.descricao}${item.motivo ? ` - Motivo: ${item.motivo}` : ''}`
    );
  };

  const abrirManutencaoCliente = (
    clienteId: string,
    motivo: string,
    abertoPor?: string,
    diasAtraso?: number,
    valorDebito?: number
  ): ManutencaoCliente | null => {
    const alvo = clientes.find((c) => c.id === clienteId);
    if (!alvo) return null;

    const emailAutor =
      abertoPor ||
      (user && typeof user === 'object' && user.email
        ? user.email
        : user && typeof user === 'object' && user.name
        ? user.name
        : 'jorgefelipedesouza@gmail.com');

    const agora = new Date();
    const agoraIso = agora.toISOString();

    const nova: ManutencaoCliente = {
      id: `man_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      clienteId,
      clienteNome: alvo.nome,
      numeroContrato: alvo.numeroContrato,
      motivo: motivo.trim(),
      dataHoraAbertura: agoraIso,
      status: 'aberta',
      abertoPor: emailAutor,
      endereco: alvo.endereco,
      telefone: alvo.telefone,
      diasAtrasoMomento: diasAtraso,
      valorDebitoMomento: valorDebito,
    };

    let updatedCli: Cliente | null = null;
    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === clienteId) {
          const listaAnterior = c.manutencoes || [];
          const historicoAnterior = c.historico || [];
          const novoHistItem: HistoricoClienteItem = {
            id: `hist_man_${nova.id}`,
            clienteId,
            tipo: 'manutencao',
            titulo: 'Ordem de Manutenção Aberta',
            descricao: `Manutenção solicitada: "${nova.motivo}". Aberto por ${emailAutor}.`,
            dataHora: agoraIso,
            usuarioNome: emailAutor,
            motivo: nova.motivo,
          };
          updatedCli = {
            ...c,
            manutencoes: [nova, ...listaAnterior],
            historico: [novoHistItem, ...historicoAnterior],
          };
          return updatedCli;
        }
        return c;
      })
    );

    if (updatedCli) {
      emitRealtimeSync('clientes', 'update', updatedCli);
    }

    registrarAuditoria(
      'Manutenção Solicitada',
      'Clientes',
      `Ordem de manutenção aberta para ${alvo.nome} (${alvo.numeroContrato}): "${nova.motivo}" por ${emailAutor}.`
    );

    return nova;
  };

  // Mensalidades
  const addMensalidade = (dados: Omit<Mensalidade, 'id'>) => {
    const nova: Mensalidade = {
      ...dados,
      id: `men_${Date.now()}`,
    };
    setMensalidades((prev) => [nova, ...prev]);
    emitRealtimeSync('mensalidades', 'create', nova);

    if (nova.status === 'pendente' || nova.status === 'atrasado') {
      setClientes((prev) =>
        prev.map((c) => {
          if (c.id === nova.clienteId) {
            const upd = { ...c, totalAberto: c.totalAberto + nova.valorFinal };
            emitRealtimeSync('clientes', 'update', upd);
            return upd;
          }
          return c;
        })
      );
    }
    registrarAuditoria('Fatura de TV Emitida', 'Mensalidades', `Ref: ${nova.referencia} - R$ ${nova.valorFinal.toFixed(2)} (${nova.clienteNome} - ${nova.numeroContrato})`);
    toast.success('Mensalidade de TV lançada!');
    return nova;
  };

  const updateMensalidade = (id: string, dados: Partial<Mensalidade>) => {
    setMensalidades((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          const upd = { ...m, ...dados };
          emitRealtimeSync('mensalidades', 'update', upd);
          return upd;
        }
        return m;
      })
    );
    registrarAuditoria('Fatura Editada', 'Mensalidades', `Título ${id} alterado.`);
    toast.info('Mensalidade atualizada.');
  };

  const verificarPixDuplicado = (endToEndId: string, ignorarMensalidadeId?: string): PixValidationResult => {
    return validarPixDuplicidade(endToEndId, ignorarMensalidadeId);
  };

  const calcularProximaReferencia = (referencia: string): string => {
    if (!referencia || !referencia.includes('/')) {
      const agora = new Date();
      agora.setMonth(agora.getMonth() + 1);
      const m = String(agora.getMonth() + 1).padStart(2, '0');
      return `${m}/${agora.getFullYear()}`;
    }
    const [mesStr, anoStr] = referencia.split('/');
    let mes = parseInt(mesStr, 10);
    let ano = parseInt(anoStr, 10);
    mes += 1;
    if (mes > 12) {
      mes = 1;
      ano += 1;
    }
    return `${String(mes).padStart(2, '0')}/${ano}`;
  };

  const calcularProximoVencimento = (vencimentoAtual: string, proximaReferencia: string): string => {
    const [proxMes, proxAno] = proximaReferencia.split('/').map(Number);
    let dia = 10;
    if (vencimentoAtual) {
      if (vencimentoAtual.includes('-')) {
        const parts = vencimentoAtual.split('-');
        dia = parseInt(parts[2], 10) || 10;
      } else if (vencimentoAtual.includes('/')) {
        const parts = vencimentoAtual.split('/');
        dia = parseInt(parts[0], 10) || 10;
      }
    }
    const ultimoDiaMes = new Date(proxAno, proxMes, 0).getDate();
    const diaAjustado = Math.min(dia, ultimoDiaMes);
    return `${proxAno}-${String(proxMes).padStart(2, '0')}-${String(diaAjustado).padStart(2, '0')}`;
  };

  const baixarMensalidade = (
    id: string,
    formaPagamentoOuOpcoes?: Mensalidade['formaPagamento'] | OpcoesBaixaMensalidade,
    valorPagoLegado?: number
  ): { sucesso: boolean; mensagem?: string } => {
    const men = mensalidades.find((m) => m.id === id);
    if (!men) {
      toast.error('Fatura não encontrada.');
      return { sucesso: false, mensagem: 'Fatura não encontrada.' };
    }

    const opcoes: OpcoesBaixaMensalidade =
      typeof formaPagamentoOuOpcoes === 'object' && formaPagamentoOuOpcoes !== null
        ? formaPagamentoOuOpcoes
        : {
            formaPagamento: (formaPagamentoOuOpcoes as Mensalidade['formaPagamento']) || 'PIX',
            valorPago: valorPagoLegado !== undefined ? valorPagoLegado : men.valorFinal,
            tipoAjuste: 'normal',
            dataPagamento: new Date().toISOString().split('T')[0],
          };

    const forma = opcoes.formaPagamento || 'PIX';
    const tipoAjuste = opcoes.tipoAjuste || 'normal';
    let finalVal = 0;
    let descontoConcedido: number | undefined = undefined;
    let isencaoConcedida = false;

    // 1. Validação de Desconto e Isenção com Justificativa Obrigatória
    if (tipoAjuste === 'isencao') {
      if (!opcoes.justificativa || !opcoes.justificativa.trim()) {
        toast.error('Justificativa obrigatória para isentar a mensalidade.');
        return { sucesso: false, mensagem: 'Justificativa obrigatória para isentar a mensalidade.' };
      }
      finalVal = 0;
      isencaoConcedida = true;
    } else if (tipoAjuste === 'desconto') {
      if (!opcoes.justificativa || !opcoes.justificativa.trim()) {
        toast.error('Justificativa obrigatória para conceder desconto.');
        return { sucesso: false, mensagem: 'Justificativa obrigatória para conceder desconto.' };
      }
      descontoConcedido = Math.max(0, Number(opcoes.valorDesconto || 0));
      finalVal = Math.max(0, Number((men.valorFinal - descontoConcedido).toFixed(2)));
    } else {
      // Pagamento normal
      finalVal = Number(opcoes.valorPago !== undefined ? opcoes.valorPago : men.valorFinal);
      if (isNaN(finalVal) || finalVal < 0) {
        toast.error('Informe um valor de pagamento válido.');
        return { sucesso: false, mensagem: 'Informe um valor de pagamento válido.' };
      }
    }

    // 2. Validação Estrita de Pagamentos PIX (EndToEndId Único e Prevenção de Duplicidades)
    let endToEndIdNormalizado: string | undefined = undefined;
    if (forma === 'PIX') {
      const rawId = opcoes.endToEndId || '';
      const validacaoPix = validarPixDuplicidade(rawId, id);

      if (!validacaoPix.valido) {
        const msg = validacaoPix.mensagemErro || 'Este Pix já foi registrado. Consulte o histórico de pagamentos antes de continuar.';
        toast.error(msg);
        return { sucesso: false, mensagem: msg };
      }

      endToEndIdNormalizado = validacaoPix.endToEndIdNormalizado;

      // Lock atômico instantâneo para impedir concorrência simultânea entre operadores
      const lock = atomicLockPixEndToEndId(endToEndIdNormalizado, {
        clienteNome: men.clienteNome,
        numeroContrato: men.numeroContrato,
        referencia: men.referencia,
        dataHoraRegistro: new Date().toLocaleString('pt-BR'),
        usuarioResponsavel: user && typeof user === 'object' ? user.name : 'Operador',
        valor: finalVal,
        mensalidadeId: id,
      });

      if (!lock.sucesso) {
        const msg = lock.erro || 'Este Pix já foi registrado. Consulte o histórico de pagamentos antes de continuar.';
        toast.error(msg);
        return { sucesso: false, mensagem: msg };
      }
    }

    // 3. Regra de Diferença aplicada na mensalidade do mês seguinte:
    // "Caso o valor do pagamento seja menor que o valor da mensalidade e não for aplicado nenhum desconto
    // ou isenção a diferença seja pra mais ou pra menos devera ser aplicada na próxima mensalidade do mês seguinte."
    let diferenca = 0;
    let proximaReferencia = '';
    if (tipoAjuste === 'normal') {
      diferenca = Number((men.valorFinal - finalVal).toFixed(2));
      if (Math.abs(diferenca) > 0.009) {
        proximaReferencia = calcularProximaReferencia(men.referencia);
      }
    }

    const dataPagamentoIso = opcoes.dataPagamento || new Date().toISOString().split('T')[0];
    const agoraTimestamp = new Date().toLocaleString('pt-BR');
    const usuarioNome = user && typeof user === 'object' ? user.name : 'Operador';
    const usuarioEmail = user && typeof user === 'object' ? user.telefone || user.email : 'operador@suatv.com.br';
    const idPagamento = `pag_${Date.now()}`;

    // 4. Criação do Registro de Pagamento para Histórico e Auditoria
    const novoRegistroPagamento: RegistroPagamento = {
      id: idPagamento,
      mensalidadeId: id,
      clienteId: men.clienteId,
      clienteNome: men.clienteNome,
      numeroContrato: men.numeroContrato,
      referencia: men.referencia,
      formaPagamento: forma,
      valorOriginal: men.valorOriginal,
      valorRecebido: finalVal,
      dataPagamento: dataPagamentoIso,
      dataHoraRecebimento: `${dataPagamentoIso} ${new Date().toLocaleTimeString('pt-BR')}`,
      dataHoraRegistro: agoraTimestamp,
      descontoConcedido,
      isencaoConcedida,
      justificativa: opcoes.justificativa,
      diferencaProximaMensalidade: Math.abs(diferenca) > 0.009 ? diferenca : undefined,
      endToEndId: endToEndIdNormalizado,
      usuarioResponsavel: usuarioNome,
      usuarioEmail,
    };

    setPagamentos((prev) => [novoRegistroPagamento, ...prev]);

    // 5. Atualização atômica das Mensalidades (Liquidação e Ajuste do Mês Seguinte se aplicável)
    setMensalidades((prev) => {
      let faturasAtualizadas = prev.map((m) => {
        if (m.id === id) {
          return {
            ...m,
            status: 'pago' as const,
            valorFinal: finalVal,
            formaPagamento: forma,
            dataPagamento: dataPagamentoIso,
            dataHoraRegistro: agoraTimestamp,
            dataHoraRecebimento: `${dataPagamentoIso} ${new Date().toLocaleTimeString('pt-BR')}`,
            usuarioResponsavel: usuarioNome,
            endToEndId: endToEndIdNormalizado,
            descontoAplicado: descontoConcedido,
            isencao: isencaoConcedida,
            justificativa: opcoes.justificativa,
            diferencaAplicadaProxima: Math.abs(diferenca) > 0.009 ? diferenca : undefined,
            pagamentoId: idPagamento,
          };
        }
        return m;
      });

      // Aplica a diferença na fatura do mês seguinte
      if (Math.abs(diferenca) > 0.009 && proximaReferencia) {
        const proxExistenteIndex = faturasAtualizadas.findIndex(
          (m) =>
            m.clienteId === men.clienteId &&
            m.referencia === proximaReferencia &&
            m.status !== 'pago' &&
            m.status !== 'cancelado'
        );

        const textoOrigem =
          diferenca > 0
            ? `Acréscimo de R$ ${diferenca.toFixed(2)} referente à diferença não paga da fatura ${men.referencia}`
            : `Crédito de R$ ${Math.abs(diferenca).toFixed(2)} referente ao pagamento a maior na fatura ${men.referencia}`;

        if (proxExistenteIndex >= 0) {
          // Atualiza a mensalidade existente
          const proxAlvo = faturasAtualizadas[proxExistenteIndex];
          const novoValorFinal = Math.max(0, Number((proxAlvo.valorFinal + diferenca).toFixed(2)));
          faturasAtualizadas[proxExistenteIndex] = {
            ...proxAlvo,
            valorFinal: novoValorFinal,
            diferencaOrigem: textoOrigem,
          };
        } else {
          // Cria a fatura do mês seguinte com a diferença aplicada
          const cli = clientes.find((c) => c.id === men.clienteId);
          const basePlano = cli?.valorMensalidadePlano || men.valorOriginal;
          const novoValorFinal = Math.max(0, Number((basePlano + diferenca).toFixed(2)));

          const novaFaturaProx: Mensalidade = {
            id: `men_${Date.now()}_prox`,
            clienteId: men.clienteId,
            clienteNome: men.clienteNome,
            numeroContrato: men.numeroContrato,
            planoTV: men.planoTV,
            referencia: proximaReferencia,
            valorOriginal: basePlano,
            valorFinal: novoValorFinal,
            vencimento: calcularProximoVencimento(men.vencimento, proximaReferencia),
            status: 'pendente',
            formaPagamento: forma,
            statusSinalVinculado: cli?.statusSinal || 'ativo',
            diferencaOrigem: textoOrigem,
          };
          faturasAtualizadas = [novaFaturaProx, ...faturasAtualizadas];
        }
      }

      emitRealtimeSync('mensalidades', 'replace', faturasAtualizadas);
      emitRealtimeSync('pagamentos', 'create', novoRegistroPagamento);
      return faturasAtualizadas;
    });

    // 6. Atualiza saldo devedor do cliente e sinal de TV
    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === men.clienteId) {
          const diferencaAjuste = Math.abs(diferenca) > 0.009 ? diferenca : 0;
          const novoAberto = Math.max(0, c.totalAberto - men.valorFinal + diferencaAjuste);
          const novoPago = c.totalPago + finalVal;
          const novoSinal: StatusSinalTV = novoAberto === 0 ? 'ativo' : c.statusSinal;

          const updatedCli = {
            ...c,
            totalAberto: novoAberto,
            totalPago: novoPago,
            status: (novoAberto === 0 ? 'adimplente' : c.status) as any,
            statusSinal: novoSinal,
          };
          emitRealtimeSync('clientes', 'update', updatedCli);
          return updatedCli;
        }
        return c;
      })
    );

    // 7. Atualiza saldo de recebedor caso vinculado
    if (men.recebedorId && finalVal > 0) {
      setRecebedores((prev) =>
        prev.map((r) => {
          if (r.id === men.recebedorId) {
            const upd = { ...r, saldoEstimado: r.saldoEstimado + finalVal };
            emitRealtimeSync('recebedores', 'update', upd);
            return upd;
          }
          return r;
        })
      );
    }

    // 8. Registro de Auditoria detalhado
    const acaoAuditoria =
      forma === 'PIX'
        ? 'Baixa de Fatura via PIX'
        : isencaoConcedida
        ? 'Isenção de Mensalidade'
        : descontoConcedido
        ? 'Baixa com Desconto'
        : `Baixa via ${forma}`;

    const detalhesAuditoria = [
      `Fatura Ref: ${men.referencia} liquidada por R$ ${finalVal.toFixed(2)} (Valor original: R$ ${men.valorOriginal.toFixed(2)}).`,
      `Cliente: ${men.clienteNome} (Contrato: ${men.numeroContrato}).`,
      `Forma: ${forma}.`,
      endToEndIdNormalizado ? `EndToEndId: ${endToEndIdNormalizado}.` : '',
      descontoConcedido ? `Desconto de R$ ${descontoConcedido.toFixed(2)}. Justificativa: "${opcoes.justificativa}".` : '',
      isencaoConcedida ? `Isenção integral concedida. Justificativa: "${opcoes.justificativa}".` : '',
      Math.abs(diferenca) > 0.009 ? `Diferença de R$ ${diferenca.toFixed(2)} transferida para a competência ${proximaReferencia}.` : '',
      `Operador responsável: ${usuarioNome}. Data/Hora: ${agoraTimestamp}.`,
    ]
      .filter(Boolean)
      .join(' ');

    registrarAuditoria(acaoAuditoria, 'Mensalidades', detalhesAuditoria);

    toast.success(
      isencaoConcedida
        ? 'Mensalidade isenta com sucesso!'
        : `Pagamento baixado com sucesso!`,
      {
        description:
          isencaoConcedida
            ? `Isenção registrada para ${men.clienteNome}.`
            : `R$ ${finalVal.toFixed(2)} via ${forma}. ${
                Math.abs(diferenca) > 0.009
                  ? `Diferença de R$ ${Math.abs(diferenca).toFixed(2)} ajustada para ${proximaReferencia}.`
                  : 'Sinal de TV liberado!'
              }`,
      }
    );

    return { sucesso: true };
  };

  const negociarDividaCliente = (params: ParametrosNegociacaoDivida): ResultadoNegociacaoDivida => {
    const cli = clientes.find((c) => c.id === params.clienteId);
    if (!cli) {
      toast.error('Assinante não encontrado para negociação.');
      return { sucesso: false, mensagem: 'Assinante não encontrado.' };
    }

    const formatBRLNeg = (val: number) =>
      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

    const forma = params.formaPagamento || 'PIX';
    const dataPagamentoIso = params.dataPagamento || obterHojeIso();
    const hojeIso = obterHojeIso();
    const agora = new Date();
    const agoraTimestamp = agora.toLocaleString('pt-BR');
    const usuarioNome = user && typeof user === 'object' ? user.name : 'Operador';
    const usuarioEmail = user && typeof user === 'object' ? user.telefone || user.email : 'operador@suatv.com.br';

    const faturasAlvo = mensalidades
      .filter((m) => params.faturaIds.includes(m.id) && m.status !== 'pago' && m.status !== 'cancelado')
      .sort((a, b) => normalizarDataIso(a.vencimento).localeCompare(normalizarDataIso(b.vencimento)));

    const totalDivida = Number(Number(params.valorTotalSelecionado || 0).toFixed(2));
    if (totalDivida <= 0) {
      toast.error('Não há valor em aberto válido para negociar.');
      return { sucesso: false, mensagem: 'Valor em aberto inválido.' };
    }

    let valorPagoNoAto = 0;
    let valorDescontoAplicado = 0;
    let qtdParcelas = 0;
    let parcelasValores: number[] = [];

    if (params.modo === 'quitacao_desconto') {
      valorDescontoAplicado = Math.max(0, Number(Number(params.valorDesconto || 0).toFixed(2)));
      if (valorDescontoAplicado > totalDivida) {
        toast.error('O desconto não pode ser maior que o total da dívida em aberto.');
        return { sucesso: false, mensagem: 'Desconto maior que o total em aberto.' };
      }
      if (valorDescontoAplicado > 0 && !params.justificativaDesconto?.trim()) {
        toast.error('Informe a justificativa do desconto concedido para quitação.');
        return { sucesso: false, mensagem: 'Justificativa do desconto é obrigatória.' };
      }
      valorPagoNoAto = Number(Math.max(0, totalDivida - valorDescontoAplicado).toFixed(2));
    } else {
      const entrada = Number(Number(params.valorEntrada || 0).toFixed(2));
      qtdParcelas = Math.floor(Number(params.quantidadeParcelas || 0));
      if (isNaN(entrada) || entrada <= 0) {
        toast.error('Informe um valor de entrada maior que zero (pago no ato da negociação).');
        return { sucesso: false, mensagem: 'Valor de entrada inválido.' };
      }
      if (entrada >= totalDivida) {
        toast.error('Se a entrada quita 100% da dívida, utilize a opção "Quitação Total com Desconto".');
        return { sucesso: false, mensagem: 'Valor de entrada igual ou superior ao total.' };
      }
      if (isNaN(qtdParcelas) || qtdParcelas < 1 || qtdParcelas > 24) {
        toast.error('Informe uma quantidade de parcelas entre 1x e 24x.');
        return { sucesso: false, mensagem: 'Quantidade de parcelas inválida.' };
      }
      valorPagoNoAto = entrada;
      const saldoRestante = Number((totalDivida - entrada).toFixed(2));
      const baseParcela = Math.floor((saldoRestante / qtdParcelas) * 100) / 100;
      const diffCents = Math.round((saldoRestante - baseParcela * qtdParcelas) * 100);
      parcelasValores = Array.from({ length: qtdParcelas }, (_, idx) =>
        Number((baseParcela + (idx < diffCents ? 0.01 : 0)).toFixed(2))
      );
    }

    const idFaturaPaga = `men_neg_${Date.now()}`;
    const idPagamento = `pag_neg_${Date.now()}`;

    const refsOrdenadas = faturasAlvo.map((f) => f.referencia).filter(Boolean);
    const refsResumo =
      refsOrdenadas.length === 0
        ? 'Saldo em aberto'
        : refsOrdenadas.length <= 3
        ? refsOrdenadas.join(', ')
        : `${refsOrdenadas[0]} a ${refsOrdenadas[refsOrdenadas.length - 1]} (${refsOrdenadas.length} faturas)`;

    let endToEndIdNormalizado: string | undefined = undefined;
    if (forma === 'PIX' && valorPagoNoAto > 0) {
      const validacaoPix = validarPixDuplicidade(params.endToEndId || '');
      if (!validacaoPix.valido) {
        const msg = validacaoPix.mensagemErro || 'Identificador Pix inválido ou já utilizado.';
        toast.error(msg);
        return { sucesso: false, mensagem: msg };
      }
      endToEndIdNormalizado = validacaoPix.endToEndIdNormalizado;
      const lock = atomicLockPixEndToEndId(endToEndIdNormalizado, {
        clienteNome: cli.nome,
        numeroContrato: cli.numeroContrato,
        referencia: params.modo === 'quitacao_desconto' ? `Quitação Negociada (${refsResumo})` : `Entrada Negociação (${refsResumo})`,
        dataHoraRegistro: agoraTimestamp,
        usuarioResponsavel: usuarioNome,
        valor: valorPagoNoAto,
        mensalidadeId: idFaturaPaga,
      });
      if (!lock.sucesso) {
        const msg = lock.erro || 'Este Pix já foi registrado.';
        toast.error(msg);
        return { sucesso: false, mensagem: msg };
      }
    }

    const referenciaPaga =
      params.modo === 'quitacao_desconto'
        ? `Quitação Negociada (${refsResumo})`
        : `Entrada Negociação (${refsResumo})`;

    const justificativaFinal =
      params.modo === 'quitacao_desconto'
        ? [
            params.justificativaDesconto?.trim() || 'Quitação total negociada',
            params.observacao?.trim() ? `Obs: ${params.observacao.trim()}` : '',
          ]
            .filter(Boolean)
            .join(' • ')
        : [
            `Entrada paga no ato (${formatBRLNeg(valorPagoNoAto)}) + ${qtdParcelas}x nas mensalidades a vencer`,
            params.observacao?.trim() ? `Obs: ${params.observacao.trim()}` : '',
          ]
            .filter(Boolean)
            .join(' • ');

    const novoRegistroPagamento: RegistroPagamento = {
      id: idPagamento,
      mensalidadeId: idFaturaPaga,
      clienteId: cli.id,
      clienteNome: cli.nome,
      numeroContrato: cli.numeroContrato,
      referencia: referenciaPaga,
      formaPagamento: forma,
      valorOriginal: totalDivida,
      valorRecebido: valorPagoNoAto,
      dataPagamento: dataPagamentoIso,
      dataHoraRecebimento: `${dataPagamentoIso} ${agora.toLocaleTimeString('pt-BR')}`,
      dataHoraRegistro: agoraTimestamp,
      descontoConcedido: valorDescontoAplicado > 0 ? valorDescontoAplicado : undefined,
      justificativa: justificativaFinal,
      endToEndId: endToEndIdNormalizado,
      usuarioResponsavel: usuarioNome,
      usuarioEmail,
    };

    const novaFaturaLiquidada: Mensalidade = {
      id: idFaturaPaga,
      clienteId: cli.id,
      clienteNome: cli.nome,
      numeroContrato: cli.numeroContrato,
      planoTV: cli.planoTV,
      referencia: referenciaPaga,
      valorOriginal: totalDivida,
      valorFinal: valorPagoNoAto,
      vencimento: faturasAlvo[0]?.vencimento || dataPagamentoIso,
      dataPagamento: dataPagamentoIso,
      dataHoraRegistro: agoraTimestamp,
      dataHoraRecebimento: `${dataPagamentoIso} ${agora.toLocaleTimeString('pt-BR')}`,
      status: 'pago',
      formaPagamento: forma,
      usuarioResponsavel: usuarioNome,
      endToEndId: endToEndIdNormalizado,
      descontoAplicado: valorDescontoAplicado > 0 ? valorDescontoAplicado : undefined,
      justificativa: justificativaFinal,
      diferencaOrigem:
        params.modo === 'quitacao_desconto'
          ? valorDescontoAplicado > 0
            ? `Quitação total com desconto de ${formatBRLNeg(valorDescontoAplicado)}`
            : `Quitação total negociada`
          : `Entrada da negociação • Restante parcelado em ${qtdParcelas}x`,
      pagamentoId: idPagamento,
    };

    const faturaIdsSet = new Set(faturasAlvo.map((f) => f.id));
    let faturasAtualizadas = mensalidades.map((m) => {
      if (faturaIdsSet.has(m.id)) {
        return {
          ...m,
          status: 'cancelado' as const,
          justificativa:
            params.modo === 'quitacao_desconto'
              ? `Substituída por quitação total negociada (${referenciaPaga})`
              : `Renegociada com entrada de ${formatBRLNeg(valorPagoNoAto)} + ${qtdParcelas}x`,
        };
      }
      return m;
    });

    const resumoParcelasTexto: string[] = [];

    if (params.modo === 'parcelamento') {
      // Faturas futuras "a vencer" já existentes do cliente que NÃO foram incluídas na negociação
      const aVencerExistentes = faturasAtualizadas
        .filter(
          (m) =>
            m.clienteId === cli.id &&
            m.status !== 'pago' &&
            m.status !== 'cancelado' &&
            normalizarDataIso(m.vencimento) > hojeIso
        )
        .sort((a, b) => normalizarDataIso(a.vencimento).localeCompare(normalizarDataIso(b.vencimento)));

      const diaVenc = cli.diaVencimento || 10;
      const pad = (n: number) => String(n).padStart(2, '0');

      // Determina o próximo mês/ano após uma referência MM/YYYY ou após hoje
      const avancarMes = (mes: number, ano: number) => {
        const proxMes = mes + 1 > 12 ? 1 : mes + 1;
        const proxAno = mes + 1 > 12 ? ano + 1 : ano;
        return { mes: proxMes, ano: proxAno };
      };

      const ultimaExistente = aVencerExistentes[aVencerExistentes.length - 1];
      let cursorMes = agora.getMonth() + 1;
      let cursorAno = agora.getFullYear();

      if (ultimaExistente && ultimaExistente.referencia.includes('/')) {
        const [uM, uA] = ultimaExistente.referencia.split('/').map(Number);
        if (!isNaN(uM) && !isNaN(uA)) {
          cursorMes = uM;
          cursorAno = uA;
        }
      }

      // Garante que ao gerar do zero após todas_abertas, não repita mês já pago hoje
      const novasParcelasMensalidades: Mensalidade[] = [];

      for (let i = 0; i < qtdParcelas; i++) {
        const valParcela = parcelasValores[i];
        const existente = aVencerExistentes[i];

        if (existente) {
          const novoValor = Number((existente.valorFinal + valParcela).toFixed(2));
          const notaParcela = `+ ${formatBRLNeg(valParcela)} (Parcela ${i + 1}/${qtdParcelas} negociação)`;
          faturasAtualizadas = faturasAtualizadas.map((m) =>
            m.id === existente.id
              ? {
                  ...m,
                  valorFinal: novoValor,
                  diferencaOrigem: m.diferencaOrigem ? `${m.diferencaOrigem} • ${notaParcela}` : notaParcela,
                }
              : m
          );
          resumoParcelasTexto.push(`${existente.referencia}: ${formatBRLNeg(novoValor)}`);
        } else {
          const prox = avancarMes(cursorMes, cursorAno);
          cursorMes = prox.mes;
          cursorAno = prox.ano;
          const ultimoDia = new Date(cursorAno, cursorMes, 0).getDate();
          const diaReal = Math.min(diaVenc, ultimoDia);
          const refNova = `${pad(cursorMes)}/${cursorAno}`;
          const vencNova = `${cursorAno}-${pad(cursorMes)}-${pad(diaReal)}`;

          const incluirMensalidadePlano =
            params.acrescentarMensalidadeMesSemFatura !== undefined
              ? Boolean(params.acrescentarMensalidadeMesSemFatura)
              : true;
          const baseMensal = incluirMensalidadePlano ? Number(cli.valorMensalidadePlano || 0) : 0;
          const valorFinalParcela = Number((baseMensal + valParcela).toFixed(2));

          const nota =
            baseMensal > 0
              ? `Mensalidade ${formatBRLNeg(baseMensal)} + Parcela ${i + 1}/${qtdParcelas} do acordo (${formatBRLNeg(valParcela)})`
              : `Parcela ${i + 1}/${qtdParcelas} do acordo (Entrada ${formatBRLNeg(valorPagoNoAto)})`;

          novasParcelasMensalidades.push({
            id: `men_neg_p_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 5)}`,
            clienteId: cli.id,
            clienteNome: cli.nome,
            numeroContrato: cli.numeroContrato,
            planoTV: cli.planoTV,
            referencia: refNova,
            valorOriginal: baseMensal > 0 ? baseMensal : valParcela,
            valorFinal: valorFinalParcela,
            vencimento: vencNova,
            status: 'pendente',
            formaPagamento: forma,
            statusSinalVinculado: cli.statusSinal,
            diferencaOrigem: nota,
          });
          resumoParcelasTexto.push(`${refNova}: ${formatBRLNeg(valorFinalParcela)}`);
        }
      }

      if (novasParcelasMensalidades.length > 0) {
        faturasAtualizadas = [...novasParcelasMensalidades, ...faturasAtualizadas];
      }
    }

    faturasAtualizadas = [novaFaturaLiquidada, ...faturasAtualizadas];

    // Calcula saldo restante em aberto real do assinante após a negociação
    const abertasRestantes = faturasAtualizadas.filter(
      (m) => m.clienteId === cli.id && m.status !== 'pago' && m.status !== 'cancelado'
    );
    const somaAbertasRestantes = Number(
      abertasRestantes.reduce((acc, m) => acc + Number(m.valorFinal || 0), 0).toFixed(2)
    );
    const possuiAtrasoRestante = abertasRestantes.some((m) => normalizarDataIso(m.vencimento) < hojeIso);

    setPagamentos((prev) => {
      const nextPag = [novoRegistroPagamento, ...prev];
      emitRealtimeSync('pagamentos', 'create', novoRegistroPagamento);
      return nextPag;
    });

    setMensalidades(() => {
      emitRealtimeSync('mensalidades', 'replace', faturasAtualizadas);
      return faturasAtualizadas;
    });

    const deveReativarSinal =
      somaAbertasRestantes === 0 ||
      (Boolean(params.reativarSinalCortado) && cli.statusSinal === 'bloqueado');

    const novoStatusSinal: StatusSinalTV =
      cli.statusSinal === 'cancelado'
        ? 'cancelado'
        : deveReativarSinal
        ? 'ativo'
        : cli.statusSinal;

    const novoHistoricoItem: HistoricoClienteItem = {
      id: `hist_neg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      clienteId: cli.id,
      tipo: 'negociacao',
      titulo:
        params.modo === 'quitacao_desconto'
          ? 'Quitação Total Negociada com Desconto'
          : `Negociação Parcelada (${qtdParcelas}x + Entrada)`,
      descricao:
        params.modo === 'quitacao_desconto'
          ? `Dívida de ${formatBRLNeg(totalDivida)} quitada à vista por ${formatBRLNeg(valorPagoNoAto)} via ${forma}${valorDescontoAplicado > 0 ? ` (desconto de ${formatBRLNeg(valorDescontoAplicado)})` : ''}.`
          : `Dívida de ${formatBRLNeg(totalDivida)} negociada com entrada de ${formatBRLNeg(valorPagoNoAto)} paga no ato (${forma}) e saldo de ${formatBRLNeg(totalDivida - valorPagoNoAto)} dividido em ${qtdParcelas}x nas mensalidades a vencer (${resumoParcelasTexto.join(' | ')}).`,
      motivo:
        params.modo === 'quitacao_desconto'
          ? params.justificativaDesconto?.trim() || 'Desconto para pagamento total em aberto'
          : 'Negociação de saldo em aberto com entrada + parcelamento',
      observacao: params.observacao?.trim() || undefined,
      dataHora: agora.toISOString(),
      usuarioNome,
    };

    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === cli.id) {
          const updatedCli: Cliente = {
            ...c,
            totalAberto: somaAbertasRestantes,
            totalPago: Number((c.totalPago + valorPagoNoAto).toFixed(2)),
            status: (somaAbertasRestantes === 0 || !possuiAtrasoRestante ? 'adimplente' : 'atrasado') as Cliente['status'],
            statusSinal: novoStatusSinal,
            historico: [novoHistoricoItem, ...(c.historico || [])],
          };
          emitRealtimeSync('clientes', 'update', updatedCli);
          return updatedCli;
        }
        return c;
      })
    );

    registrarAuditoria(
      params.modo === 'quitacao_desconto' ? 'Negociação: Quitação com Desconto' : 'Negociação: Parcelamento com Entrada',
      'Mensalidades',
      `Assinante ${cli.nome} (${cli.numeroContrato}): ${novoHistoricoItem.descricao}`
    );

    toast.success(
      params.modo === 'quitacao_desconto'
        ? 'Quitação total negociada com sucesso!'
        : 'Negociação registrada e entrada confirmada!',
      {
        description:
          params.modo === 'quitacao_desconto'
            ? `Valor recebido: ${formatBRLNeg(valorPagoNoAto)} via ${forma}.`
            : `Entrada de ${formatBRLNeg(valorPagoNoAto)} recebida e ${qtdParcelas} parcela(s) lançada(s) nas mensalidades a vencer.`,
      }
    );

    const recibo: ReciboPagamentoDados = {
      id: idPagamento,
      numeroContrato: cli.numeroContrato,
      clienteNome: cli.nome,
      clienteTelefone: cli.telefone || '',
      documento: cli.documento,
      enderecoCompleto: formatarEnderecoCompletoCliente(cli),
      referencia: referenciaPaga,
      dataPagamento: dataPagamentoIso,
      dataVencimento: novaFaturaLiquidada.vencimento,
      diaVencimentoCliente: cli.diaVencimento,
      valorPago: valorPagoNoAto,
      formaPagamento: forma,
      endToEndId: endToEndIdNormalizado,
      planoTV: cli.planoTV,
      observacao: justificativaFinal,
    };

    return { sucesso: true, recibo };
  };

  const cancelarMensalidade = (id: string, motivo?: string) => {
    const men = mensalidades.find((m) => m.id === id);
    if (!men) return;

    setMensalidades((prev) => {
      const updated = prev.map((m) => (m.id === id ? { ...m, status: 'cancelado' as const } : m));
      emitRealtimeSync('mensalidades', 'update', { id, status: 'cancelado' });
      return updated;
    });

    if (men.status === 'pendente' || men.status === 'atrasado') {
      setClientes((prev) =>
        prev.map((c) => {
          if (c.id === men.clienteId) {
            const upd = { ...c, totalAberto: Math.max(0, c.totalAberto - men.valorFinal) };
            emitRealtimeSync('clientes', 'update', upd);
            return upd;
          }
          return c;
        })
      );
    }

    registrarAuditoria('Fatura Cancelada', 'Mensalidades', `Cancelamento da fatura ${id}. Motivo: ${motivo || 'Sem motivo'}`);
    toast.warning('Fatura de TV cancelada.');
  };

  const desfazerBaixaMensalidade = (
    id: string,
    motivo?: string
  ): { sucesso: boolean; mensagem?: string } => {
    const men = mensalidades.find((m) => m.id === id);
    if (!men) {
      toast.error('Fatura não encontrada.');
      return { sucesso: false, mensagem: 'Fatura não encontrada.' };
    }

    if (men.status !== 'pago') {
      toast.error('Apenas faturas já quitadas/pagas podem ter a baixa desfeita.');
      return { sucesso: false, mensagem: 'Fatura não está paga.' };
    }

    const valorPagoBaixado = men.valorFinal;
    const valorOriginal = men.valorOriginal;
    const formaPagamentoBaixada = men.formaPagamento || 'PIX';
    const endToEndIdBaixado = men.endToEndId;
    const diferencaAplicada = men.diferencaAplicadaProxima;
    const proximaRef = calcularProximaReferencia(men.referencia);
    const usuarioNome = user && typeof user === 'object' ? user.name : 'Operador';
    const agoraTimestamp = new Date().toLocaleString('pt-BR');
    const hojeIso = new Date().toISOString().split('T')[0];
    const isVencida = men.vencimento < hojeIso;
    const novoStatus = isVencida ? ('atrasado' as const) : ('pendente' as const);

    // 1. Libera Lock do Pix caso exista
    if (endToEndIdBaixado) {
      removerLockPixEndToEndId(endToEndIdBaixado);
    }

    // 2. Remove o registro de pagamento associado
    setPagamentos((prev) => {
      const filtrados = prev.filter((p) => p.mensalidadeId !== id && p.id !== men.pagamentoId);
      emitRealtimeSync('pagamentos', 'replace', filtrados);
      return filtrados;
    });

    // 3. Atualiza mensalidades (desfaz a baixa e reverte ajuste da próxima fatura caso tenha ocorrido)
    setMensalidades((prev) => {
      let faturasAtualizadas = prev.map((m) => {
        if (m.id === id) {
          return {
            ...m,
            status: novoStatus,
            valorFinal: valorOriginal,
            dataPagamento: undefined,
            dataHoraRecebimento: undefined,
            dataHoraRegistro: undefined,
            formaPagamento: undefined,
            usuarioResponsavel: undefined,
            endToEndId: undefined,
            descontoAplicado: undefined,
            isencao: undefined,
            justificativa: undefined,
            diferencaAplicadaProxima: undefined,
            pagamentoId: undefined,
          };
        }
        return m;
      });

      // Se havia diferença aplicada na fatura do mês seguinte, reverte
      if (diferencaAplicada && Math.abs(diferencaAplicada) > 0.009) {
        faturasAtualizadas = faturasAtualizadas.map((m) => {
          if (m.clienteId === men.clienteId && m.referencia === proximaRef && m.status !== 'pago') {
            const valorRevertido = Math.max(0, Number((m.valorFinal - diferencaAplicada).toFixed(2)));
            return {
              ...m,
              valorFinal: valorRevertido,
              diferencaOrigem: undefined,
            };
          }
          return m;
        });
      }

      emitRealtimeSync('mensalidades', 'replace', faturasAtualizadas);
      return faturasAtualizadas;
    });

    // 4. Reverte o totalPago e totalAberto do cliente
    setClientes((prev) =>
      prev.map((c) => {
        if (c.id === men.clienteId) {
          const novoPago = Math.max(0, c.totalPago - valorPagoBaixado);
          const novoAberto = c.totalAberto + valorOriginal;
          const updatedCli = {
            ...c,
            totalPago: novoPago,
            totalAberto: novoAberto,
            status: (novoAberto > 0 ? 'atrasado' : c.status) as any,
          };
          emitRealtimeSync('clientes', 'update', updatedCli);
          return updatedCli;
        }
        return c;
      })
    );

    // 5. Reverte saldo do recebedor caso vinculado
    if (men.recebedorId && valorPagoBaixado > 0) {
      setRecebedores((prev) =>
        prev.map((r) => {
          if (r.id === men.recebedorId) {
            const upd = { ...r, saldoEstimado: Math.max(0, r.saldoEstimado - valorPagoBaixado) };
            emitRealtimeSync('recebedores', 'update', upd);
            return upd;
          }
          return r;
        })
      );
    }

    // 6. Registra no Histórico do Cliente
    addHistoricoCliente(men.clienteId, {
      tipo: 'observacao',
      titulo: 'Baixa de Mensalidade Desfeita',
      descricao: `A baixa da fatura Ref: ${men.referencia} de ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valorPagoBaixado)} foi desfeita por ${usuarioNome}.${motivo?.trim() ? ' Motivo: ' + motivo.trim() : ''} A fatura retornou ao status em aberto (${novoStatus === 'atrasado' ? 'em atraso' : 'pendente'}).`,
      motivo: 'Baixa Desfeita',
      observacao: motivo?.trim() || undefined,
      usuarioNome,
    });

    // 7. Registra na Auditoria Global
    registrarAuditoria(
      'Baixa Desfeita',
      'Mensalidades',
      `Baixa da fatura ${men.referencia} de ${men.clienteNome} (Contrato: ${men.numeroContrato}) no valor de R$ ${valorPagoBaixado.toFixed(2)} (${formaPagamentoBaixada}) foi desfeita por ${usuarioNome}.${motivo?.trim() ? ' Motivo: "' + motivo.trim() + '"' : ''}`
    );

    toast.success('Baixa desfeita com sucesso!', {
      description: `Fatura ${men.referencia} retornou para o status em aberto.`,
    });

    return { sucesso: true };
  };

  const gerarProximos12Meses = (): number => {
    const hoje = new Date();
    const novasFaturas: Mensalidade[] = [];
    let countGeradas = 0;

    clientes.forEach((cliente) => {
      if (cliente.status === 'inativo') return;

      for (let i = 0; i < 12; i++) {
        const d = new Date(hoje.getFullYear(), hoje.getMonth() + i, 10);
        const mes = String(d.getMonth() + 1).padStart(2, '0');
        const ano = d.getFullYear();
        const ref = `${mes}/${ano}`;
        const venc = `${ano}-${mes}-10`;

        // Verifica se já existe fatura nessa referência para esse cliente
        const jaExiste = mensalidades.some(
          (m) => m.clienteId === cliente.id && m.referencia === ref && m.status !== 'cancelado'
        ) || novasFaturas.some(
          (m) => m.clienteId === cliente.id && m.referencia === ref
        );

        if (!jaExiste) {
          novasFaturas.push({
            id: `men_gen_${Date.now()}_${cliente.id}_${i}`,
            clienteId: cliente.id,
            clienteNome: cliente.nome,
            numeroContrato: cliente.numeroContrato,
            planoTV: cliente.planoTV,
            referencia: ref,
            valorOriginal: cliente.valorMensalidadePlano,
            valorFinal: cliente.valorMensalidadePlano,
            vencimento: venc,
            status: 'pendente',
            formaPagamento: 'PIX',
            statusSinalVinculado: cliente.statusSinal,
          });
          countGeradas++;
        }
      }
    });

    if (countGeradas > 0) {
      setMensalidades((prev) => [...prev, ...novasFaturas]);
      emitRealtimeSync('mensalidades', 'batch_create', novasFaturas);
      registrarAuditoria(
        'Geração em Lote de Faturas',
        'Mensalidades',
        `Geradas ${countGeradas} novas faturas para os próximos 12 meses.`
      );
      toast.success(`${countGeradas} faturas geradas com sucesso para os próximos 12 meses!`);
    } else {
      toast.info('Todas as faturas dos próximos 12 meses já haviam sido geradas.');
    }

    return countGeradas;
  };

  // Lembretes & Agenda
  const addLembrete = (dados: Omit<LembreteAgenda, 'id' | 'dataCriacao' | 'status'>): LembreteAgenda => {
    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';
    const novo: LembreteAgenda = {
      ...dados,
      id: `lem_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      dataCriacao: new Date().toISOString(),
      status: 'pendente',
      criadoPor: dados.criadoPor || atendenteNome,
    };

    setLembretes((prev) => [novo, ...prev]);
    emitRealtimeSync('lembretes', 'create', novo);

    // Registra na Trilha de Auditoria
    registrarAuditoria(
      'Lembrete Agendado',
      'Clientes',
      `Agendamento "${novo.tipoEventoRotulo}" para ${novo.clienteNome} (${novo.dataAgendada}${novo.horaAgendada ? ' às ' + novo.horaAgendada : ''}): ${novo.descricao}`
    );

    // Registra no Histórico do Cliente
    const [ano, mes, dia] = novo.dataAgendada.split('-');
    const dataFormatada = dia && mes && ano ? `${dia}/${mes}/${ano}` : novo.dataAgendada;
    addHistoricoCliente(novo.clienteId, {
      tipo: 'lembrete',
      titulo: `Lembrete Agendado: ${novo.tipoEventoRotulo}`,
      descricao: `${novo.descricao} • Data agendada: ${dataFormatada}${novo.horaAgendada ? ' às ' + novo.horaAgendada : ''}.`,
      motivo: novo.tipoEventoRotulo,
      usuarioNome: atendenteNome,
    });

    toast.success('Lembrete agendado com sucesso!');
    return novo;
  };

  const marcarLembreteRealizado = (id: string, observacao?: string) => {
    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';
    const lembreteAlvo = lembretes.find((l) => l.id === id);
    if (!lembreteAlvo) return;

    const agoraIso = new Date().toISOString();
    let updatedLembrete: LembreteAgenda | null = null;
    setLembretes((prev) =>
      prev.map((l) => {
        if (l.id === id) {
          updatedLembrete = {
            ...l,
            status: 'realizado',
            dataConclusao: agoraIso,
            concluidoPor: atendenteNome,
            observacaoConclusao: observacao?.trim() || undefined,
          };
          return updatedLembrete;
        }
        return l;
      })
    );

    if (updatedLembrete) {
      emitRealtimeSync('lembretes', 'update', updatedLembrete);
    }

    registrarAuditoria(
      'Lembrete Realizado',
      'Clientes',
      `Lembrete "${lembreteAlvo.tipoEventoRotulo}" de ${lembreteAlvo.clienteNome} marcado como concluído por ${atendenteNome}.`
    );

    addHistoricoCliente(lembreteAlvo.clienteId, {
      tipo: 'lembrete',
      titulo: `Lembrete Concluído: ${lembreteAlvo.tipoEventoRotulo}`,
      descricao: `Compromisso realizado com sucesso.${observacao?.trim() ? ' Observação: ' + observacao.trim() : ''}`,
      motivo: lembreteAlvo.tipoEventoRotulo,
      observacao: observacao?.trim() || undefined,
      usuarioNome: atendenteNome,
    });

    toast.success('Compromisso marcado como realizado!');
  };

  const reagendarLembrete = (id: string, novaData: string, novaHora?: string, motivo?: string) => {
    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';
    const lembreteAlvo = lembretes.find((l) => l.id === id);
    if (!lembreteAlvo) return;

    const [aAnt, mAnt, dAnt] = lembreteAlvo.dataAgendada.split('-');
    const dataAntFormatada = dAnt && mAnt && aAnt ? `${dAnt}/${mAnt}/${aAnt}` : lembreteAlvo.dataAgendada;
    const [aNova, mNova, dNova] = novaData.split('-');
    const dataNovaFormatada = dNova && mNova && aNova ? `${dNova}/${mNova}/${aNova}` : novaData;

    let updatedLembrete: LembreteAgenda | null = null;
    setLembretes((prev) =>
      prev.map((l) => {
        if (l.id === id) {
          updatedLembrete = {
            ...l,
            dataAnteriorReagendada: l.dataAgendada,
            dataAgendada: novaData,
            horaAgendada: novaHora !== undefined ? novaHora : l.horaAgendada,
            dataReagendamento: new Date().toISOString(),
            motivoReagendamento: motivo?.trim() || undefined,
            status: 'reagendado',
          };
          return updatedLembrete;
        }
        return l;
      })
    );

    if (updatedLembrete) {
      emitRealtimeSync('lembretes', 'update', updatedLembrete);
    }

    registrarAuditoria(
      'Lembrete Reagendado',
      'Clientes',
      `Lembrete "${lembreteAlvo.tipoEventoRotulo}" de ${lembreteAlvo.clienteNome} reagendado de ${dataAntFormatada} para ${dataNovaFormatada}.`
    );

    addHistoricoCliente(lembreteAlvo.clienteId, {
      tipo: 'lembrete',
      titulo: `Lembrete Reagendado: ${lembreteAlvo.tipoEventoRotulo}`,
      descricao: `Compromisso reagendado de ${dataAntFormatada} para ${dataNovaFormatada}${novaHora ? ' às ' + novaHora : ''}.${motivo?.trim() ? ' Motivo: ' + motivo.trim() : ''}`,
      motivo: lembreteAlvo.tipoEventoRotulo,
      observacao: motivo?.trim() || undefined,
      usuarioNome: atendenteNome,
    });

    toast.success(`Compromisso reagendado para ${dataNovaFormatada}!`);
  };

  const cancelarLembrete = (id: string, motivo?: string) => {
    const atendenteNome = user && typeof user === 'object' ? user.name : 'Atendente';
    const lembreteAlvo = lembretes.find((l) => l.id === id);
    if (!lembreteAlvo) return;

    let updatedLembrete: LembreteAgenda | null = null;
    setLembretes((prev) =>
      prev.map((l) => {
        if (l.id === id) {
          updatedLembrete = {
            ...l,
            status: 'cancelado',
            observacaoConclusao: motivo?.trim() || undefined,
          };
          return updatedLembrete;
        }
        return l;
      })
    );

    if (updatedLembrete) {
      emitRealtimeSync('lembretes', 'update', updatedLembrete);
    }

    registrarAuditoria(
      'Lembrete Cancelado',
      'Clientes',
      `Lembrete "${lembreteAlvo.tipoEventoRotulo}" de ${lembreteAlvo.clienteNome} cancelado por ${atendenteNome}.`
    );

    addHistoricoCliente(lembreteAlvo.clienteId, {
      tipo: 'lembrete',
      titulo: `Lembrete Cancelado: ${lembreteAlvo.tipoEventoRotulo}`,
      descricao: `Compromisso cancelado.${motivo?.trim() ? ' Motivo: ' + motivo.trim() : ''}`,
      motivo: lembreteAlvo.tipoEventoRotulo,
      observacao: motivo?.trim() || undefined,
      usuarioNome: atendenteNome,
    });

    toast.info('Lembrete cancelado.');
  };

  const excluirLembrete = (id: string) => {
    setLembretes((prev) => prev.filter((l) => l.id !== id));
    emitRealtimeSync('lembretes', 'delete', id);
    toast.warning('Lembrete removido.');
  };

  // Recebedores
  const addRecebedor = (rec: Omit<Recebedor, 'id' | 'saldoEstimado'>) => {
    const novo: Recebedor = { ...rec, id: `rec_${Date.now()}`, saldoEstimado: 0 };
    setRecebedores((prev) => [...prev, novo]);
    emitRealtimeSync('recebedores', 'create', novo);
    registrarAuditoria('Novo Recebedor TV', 'Recebedores', `Conta ${novo.nome} adicionada.`);
    toast.success('Conta recebedora configurada!');
  };

  const updateRecebedor = (id: string, dados: Partial<Recebedor>) => {
    setRecebedores((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          const upd = { ...r, ...dados };
          emitRealtimeSync('recebedores', 'update', upd);
          return upd;
        }
        return r;
      })
    );
    toast.success('Conta recebedora atualizada.');
  };

  const toggleRecebedorAtivo = (id: string) => {
    setRecebedores((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          const upd = { ...r, ativo: !r.ativo };
          emitRealtimeSync('recebedores', 'update', upd);
          return upd;
        }
        return r;
      })
    );
  };

  // Serviços Técnicos (Instalação, Reativação, Ponto Adicional, Suporte, Outros)
  const addServicoComissao = (dados: Omit<ServicoComissao, 'id'>): ServicoComissao => {
    const novo: ServicoComissao = {
      ...dados,
      id: `serv_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    };
    setServicosComissao((prev) => [novo, ...prev]);
    emitRealtimeSync('servicosComissao', 'create', novo);

    const usuarioNomeAtual = user && typeof user === 'object' ? user.name : 'Atendente';
    const dataFormatadaBR = dados.dataServico?.includes('-')
      ? dados.dataServico.split('-').reverse().join('/')
      : dados.dataServico;

    if (dados.clienteId) {
      addHistoricoCliente(dados.clienteId, {
        tipo: 'servico_tecnico',
        titulo: `Serviço Técnico Lançado: ${dados.tipoServicoDescricao}`,
        descricao: `Serviço "${dados.tipoServicoDescricao}" registrado para o técnico ${dados.tecnicoNome} na data ${dataFormatadaBR}.`,
        observacao: dados.observacoes,
        usuarioNome: usuarioNomeAtual,
      });
    } else {
      registrarAuditoria(
        'Serviço Técnico Registrado',
        'Recebedores',
        `Serviço (${dados.tipoServicoDescricao}) registrado para o técnico ${dados.tecnicoNome}.`
      );
    }

    toast.success('Serviço técnico registrado com sucesso!');
    return novo;
  };

  const pagarComissao = (id: string) => {
    const hoje = new Date().toISOString().split('T')[0];
    setServicosComissao((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const upd = {
            ...s,
            status: 'pago' as const,
            dataPagamentoComissao: hoje,
          };
          emitRealtimeSync('servicosComissao', 'update', upd);
          return upd;
        }
        return s;
      })
    );
  };

  const excluirServicoComissao = (id: string, motivo?: string) => {
    const alvo = servicosComissao.find((s) => s.id === id);
    setServicosComissao((prev) => prev.filter((s) => s.id !== id));
    emitRealtimeSync('servicosComissao', 'delete', id);

    const usuarioNomeAtual = user && typeof user === 'object' ? user.name : 'Atendente';
    if (alvo) {
      const dataFormatadaBR = alvo.dataServico?.includes('-')
        ? alvo.dataServico.split('-').reverse().join('/')
        : alvo.dataServico;

      if (alvo.clienteId) {
        addHistoricoCliente(alvo.clienteId, {
          tipo: 'servico_tecnico',
          titulo: `Serviço Técnico Apagado: ${alvo.tipoServicoDescricao}`,
          descricao: `Lançamento de "${alvo.tipoServicoDescricao}" (Técnico: ${alvo.tecnicoNome}, Data: ${dataFormatadaBR}) removido da aba Serviços. Registro preservado no histórico.`,
          motivo: motivo?.trim() || 'Lançamento incorreto removido da aba de serviços',
          observacao: alvo.observacoes,
          usuarioNome: usuarioNomeAtual,
        });
      } else {
        registrarAuditoria(
          'Serviço Técnico Excluído',
          'Recebedores',
          `Serviço "${alvo.tipoServicoDescricao}" (Técnico: ${alvo.tecnicoNome}, Cliente: ${alvo.clienteNome}) removido. Motivo: ${motivo?.trim() || 'Lançamento incorreto'}.`
        );
      }
    }

    toast.info('Serviço removido da aba Serviços. As informações permanecem salvas no histórico.');
  };

  // CSV
  const importarClientesCSV = (csvText: string) => {
    const cleanText = (csvText || '').replace(/^\uFEFF/, '');
    const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length <= 1) {
      return {
        importados: 0,
        mensalidadesCriadas: 0,
        pagamentosRegistrados: 0,
        erros: ['Arquivo CSV vazio ou sem dados após cabeçalho.'],
      };
    }

    const separador = detectarSeparadorCSV(lines[0]);
    const cabecalhos = parseLinhaCSV(lines[0], separador);
    const cabecalhosNorm = cabecalhos.map((h) => removerAcentos(h).toLowerCase().replace(/\s+/g, ' ').trim());

    const acharColuna = (chaves: string[]) =>
      cabecalhosNorm.findIndex((h) => chaves.some((k) => h === k || h.startsWith(k + ' ')));

    const idxNome = acharColuna(['nome', 'cliente', 'assinante', 'titular']);
    const idxTelefone = acharColuna(['telefone', 'celular', 'contato', 'whatsapp', 'fone']);
    const idxEndereco = acharColuna(['endereco', 'logradouro', 'rua']);
    const idxNumero = acharColuna(['numero', 'num', 'nro', 'n']);
    const idxComplemento = acharColuna(['complemento', 'compl']);
    const idxBairro = acharColuna(['bairro', 'localidade']);
    const idxBloco = acharColuna(['bloco']);
    const idxVencimento = acharColuna(['vencimento', 'dia vencimento', 'diavencimento', 'dia_vencimento', 'venc']);
    const idxPlano = acharColuna(['plano', 'planotv', 'plano tv']);
    const idxValor = acharColuna([
      'valor da mensalidade',
      'valor mensalidade',
      'valormensal',
      'valor mensal',
      'valor_mensal',
      'valor',
    ]);
    const idxDataInstalacao = acharColuna([
      'data da instalacao',
      'data instalacao',
      'datainstalacao',
      'instalacao',
      'data_instalacao',
    ]);

    // Colunas opcionais / legado
    const idxContrato = acharColuna(['contrato', 'numerocontrato', 'numero contrato']);
    const idxDoc = acharColuna(['documento', 'cpf', 'cnpj', 'cpf/cnpj']);
    const idxPontos = acharColuna(['pontostv', 'pontos tv', 'pontos']);
    const idxCidade = acharColuna(['cidade', 'municipio']);
    const idxEstado = acharColuna(['estado', 'uf']);
    const idxEmail = acharColuna(['email', 'e-mail']);
    const idxCep = acharColuna(['cep']);

    // Colunas de pagamento por mês a partir de Março/2026
    const mesesColunas: Array<{
      index: number;
      titulo: string;
      mes: number;
      ano: number;
      referencia: string;
    }> = [];

    cabecalhos.forEach((h, index) => {
      const infoMes = extrairMesAnoCabecalhoCSV(h);
      if (infoMes) {
        mesesColunas.push({
          index,
          titulo: h,
          ...infoMes,
        });
      }
    });

    const isFormatoLegadoSemCabecalhoPadrao = idxNome === -1 && cabecalhos.length >= 4;
    const hojeIso = obterHojeIso();
    const usuarioObj = user && typeof user === 'object' ? user : null;
    const usuarioResp = usuarioObj?.name || 'Importação CSV';
    const usuarioEmail = usuarioObj?.email;
    const pad = (n: number) => String(n).padStart(2, '0');

    const novos: Cliente[] = [];
    const novasMensalidades: Mensalidade[] = [];
    const novosPagamentos: RegistroPagamento[] = [];
    const erros: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      const cols = parseLinhaCSV(line, separador);
      if (cols.length < 2) {
        erros.push(`Linha ${i + 1}: Quantidade de colunas insuficiente.`);
        continue;
      }

      const rawNome = idxNome >= 0 ? cols[idxNome] : isFormatoLegadoSemCabecalhoPadrao ? cols[1] : cols[0];
      if (!rawNome || !rawNome.trim()) {
        erros.push(`Linha ${i + 1}: Nome do assinante é obrigatório.`);
        continue;
      }

      const rawTelefone =
        idxTelefone >= 0 ? cols[idxTelefone] : isFormatoLegadoSemCabecalhoPadrao ? cols[3] : '';
      const rawEndereco = idxEndereco >= 0 ? cols[idxEndereco] : '';
      const rawNumero = idxNumero >= 0 ? cols[idxNumero] : '';
      const rawComplemento = idxComplemento >= 0 ? cols[idxComplemento] : '';
      const rawBairro = idxBairro >= 0 ? cols[idxBairro] : '';
      const rawBloco = idxBloco >= 0 ? cols[idxBloco] : '';
      const rawVencimento = idxVencimento >= 0 ? cols[idxVencimento] : '';
      const rawPlano =
        idxPlano >= 0 ? cols[idxPlano] : isFormatoLegadoSemCabecalhoPadrao ? cols[4] : 'Mensal';
      const rawValor =
        idxValor >= 0 ? cols[idxValor] : isFormatoLegadoSemCabecalhoPadrao ? cols[5] : '';
      const rawDataInst = idxDataInstalacao >= 0 ? cols[idxDataInstalacao] : '';

      const rawContrato =
        idxContrato >= 0 ? cols[idxContrato] : isFormatoLegadoSemCabecalhoPadrao ? cols[0] : '';
      const rawDoc =
        idxDoc >= 0 ? cols[idxDoc] : isFormatoLegadoSemCabecalhoPadrao ? cols[2] : '';
      const rawPontos =
        idxPontos >= 0 ? cols[idxPontos] : isFormatoLegadoSemCabecalhoPadrao ? cols[6] : '1';
      const rawCidade =
        idxCidade >= 0 ? cols[idxCidade] : isFormatoLegadoSemCabecalhoPadrao ? cols[7] : 'Nova Iguacu';
      const rawEstado =
        idxEstado >= 0 ? cols[idxEstado] : isFormatoLegadoSemCabecalhoPadrao ? cols[8] : 'RJ';
      const rawEmail = idxEmail >= 0 ? cols[idxEmail] : '';
      const rawCep = idxCep >= 0 ? cols[idxCep] : '';

      const contrato = rawContrato?.trim() || gerarNumeroContrato([...clientes, ...novos]);
      const nome = formatarTitleCase(rawNome);
      const digitosTel = (rawTelefone || '').replace(/\D/g, '');
      const telefone = digitosTel.length >= 10 ? formatarMascaraTelefone(rawTelefone) : (rawTelefone || '').trim();

      const logradouro = rawEndereco ? formatarTitleCase(rawEndereco) : '';
      const numero = (rawNumero || '').trim();
      const complemento = rawComplemento ? formatarTitleCase(rawComplemento) : '';
      const ruaCorumbaMatch = !rawBloco ? buscarRuaCorumba(logradouro, ruasCorumba) : null;
      const bairro = rawBairro
        ? formatarTitleCase(rawBairro)
        : rawBloco
        ? formatarTitleCase(rawBloco)
        : ruaCorumbaMatch
        ? formatarTitleCase(ruaCorumbaMatch.bloco)
        : '';
      const bloco = rawBloco
        ? removerAcentos(rawBloco).toUpperCase().trim()
        : ruaCorumbaMatch
        ? ruaCorumbaMatch.bloco
        : rawBairro
        ? removerAcentos(rawBairro).toUpperCase().trim()
        : '';
      const cidade = rawCidade ? formatarTitleCase(rawCidade) : 'Nova Iguacu';
      const estado = (rawEstado || 'RJ').trim().toUpperCase();

      const partesEndereco = [
        [logradouro, numero].filter(Boolean).join(', '),
        complemento,
        bloco ? `Bloco ${bloco}` : '',
        bairro,
      ].filter(Boolean);
      const enderecoCompleto =
        partesEndereco.length > 0 ? partesEndereco.join(' - ') : 'Endereço importado via planilha';

      const diaVencimento = parseDiaVencimentoCSV(rawVencimento);
      const { planoTV, valorMensal } = parsePlanoCSV(rawPlano, rawValor);

      let dataInstalacaoIso = parseDataPlanilhaIso(rawDataInst);
      if (!dataInstalacaoIso) {
        if (rawDataInst && rawDataInst.trim()) {
          erros.push(
            `Linha ${i + 1} (${nome}): Data de instalação inválida ("${rawDataInst}"), utilizada a data de hoje.`
          );
        }
        dataInstalacaoIso = hojeIso;
      }

      const [anoInst, mesInst] = dataInstalacaoIso.split('-').map(Number);
      const clienteId = `cli_tv_csv_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`;
      const doc = (rawDoc || '').trim();

      let totalPagoCliente = 0;
      let totalAbertoCliente = 0;
      let temFaturaAtrasada = false;

      mesesColunas.forEach((colMes, mIdx) => {
        const cellRaw = (cols[colMes.index] || '').trim();
        const cellNorm = removerAcentos(cellRaw).toLowerCase();

        const ultimoDia = new Date(colMes.ano, colMes.mes, 0).getDate();
        const diaReal = Math.min(diaVencimento, ultimoDia);
        const vencIso = `${colMes.ano}-${pad(colMes.mes)}-${pad(diaReal)}`;

        const isMesPosInstalacao =
          colMes.ano > anoInst || (colMes.ano === anoInst && colMes.mes >= mesInst);

        const palavrasEmAberto = [
          '',
          '-',
          'em aberto',
          'aberto',
          'pendente',
          'atrasado',
          'nao pago',
          'n/a',
          'na',
        ];
        const palavrasPago = ['pago', 'ok', 'sim', 'quitado'];

        let dataPagamentoIso = '';
        let pago = false;

        if (palavrasEmAberto.includes(cellNorm)) {
          pago = false;
        } else if (palavrasPago.includes(cellNorm)) {
          pago = true;
          dataPagamentoIso = vencIso;
        } else {
          const parsedData = parseDataPlanilhaIso(cellRaw);
          if (parsedData) {
            pago = true;
            dataPagamentoIso = parsedData;
          } else {
            erros.push(
              `Linha ${i + 1} (${nome}): Data de pagamento inválida na coluna "${colMes.titulo}" ("${cellRaw}"), considerada em aberto.`
            );
            pago = false;
          }
        }

        // Se está em aberto e é anterior à data de instalação, não gera cobrança retroativa indevida
        if (!pago && !isMesPosInstalacao) {
          return;
        }

        const menId = `men_csv_${Date.now()}_${i}_${mIdx}_${Math.random().toString(36).substring(2, 5)}`;

        if (pago) {
          totalPagoCliente = Number((totalPagoCliente + valorMensal).toFixed(2));
          const pagId = `pag_csv_${Date.now()}_${i}_${mIdx}_${Math.random().toString(36).substring(2, 5)}`;

          novasMensalidades.push({
            id: menId,
            clienteId,
            clienteNome: nome,
            numeroContrato: contrato,
            planoTV,
            referencia: colMes.referencia,
            valorOriginal: valorMensal,
            valorFinal: valorMensal,
            vencimento: vencIso,
            dataPagamento: dataPagamentoIso,
            status: 'pago',
            formaPagamento: 'PIX',
            recebedorId: recebedores[0]?.id,
            recebedorNome: recebedores[0]?.nome,
            statusSinalVinculado: 'ativo',
            dataHoraRegistro: new Date().toISOString(),
            dataHoraRecebimento: dataPagamentoIso,
            usuarioResponsavel: usuarioResp,
            pagamentoId: pagId,
          });

          novosPagamentos.push({
            id: pagId,
            mensalidadeId: menId,
            clienteId,
            clienteNome: nome,
            numeroContrato: contrato,
            referencia: colMes.referencia,
            formaPagamento: 'PIX',
            valorOriginal: valorMensal,
            valorRecebido: valorMensal,
            dataPagamento: dataPagamentoIso,
            dataHoraRecebimento: dataPagamentoIso,
            dataHoraRegistro: new Date().toISOString(),
            usuarioResponsavel: usuarioResp,
            usuarioEmail,
            observacoes: 'Pagamento importado via planilha CSV',
          });
        } else {
          const isAtrasada = vencIso < hojeIso;
          if (isAtrasada) {
            temFaturaAtrasada = true;
          }
          totalAbertoCliente = Number((totalAbertoCliente + valorMensal).toFixed(2));

          novasMensalidades.push({
            id: menId,
            clienteId,
            clienteNome: nome,
            numeroContrato: contrato,
            planoTV,
            referencia: colMes.referencia,
            valorOriginal: valorMensal,
            valorFinal: valorMensal,
            vencimento: vencIso,
            status: isAtrasada ? 'atrasado' : 'pendente',
            recebedorId: recebedores[0]?.id,
            recebedorNome: recebedores[0]?.nome,
            statusSinalVinculado: 'ativo',
          });
        }
      });

      novos.push({
        id: clienteId,
        numeroContrato: contrato,
        nome,
        documento: doc,
        tipoDocumento: doc.length > 14 ? 'CNPJ' : 'CPF',
        email: rawEmail?.trim().toLowerCase() || `${contrato.toLowerCase()}@assinante.com.br`,
        telefone,
        endereco: enderecoCompleto,
        bloco,
        logradouro,
        numero,
        complemento,
        bairro,
        cidade,
        estado,
        cep: rawCep?.trim() || '',
        planoTV,
        valorMensalidadePlano: valorMensal,
        pontosTV: parseInt(rawPontos || '1', 10) || 1,
        diaVencimento,
        statusSinal: 'ativo',
        dataInstalacao: dataInstalacaoIso,
        status: temFaturaAtrasada ? 'atrasado' : 'adimplente',
        totalAberto: totalAbertoCliente,
        totalPago: totalPagoCliente,
        dataCadastro: hojeIso,
      });
    }

    if (novos.length > 0) {
      setClientes((prev) => [...novos, ...prev]);
      emitRealtimeSync('clientes', 'batch_create', novos);

      if (novasMensalidades.length > 0) {
        setMensalidades((prev) => [...novasMensalidades, ...prev]);
        emitRealtimeSync('mensalidades', 'batch_create', novasMensalidades);
      }

      if (novosPagamentos.length > 0) {
        setPagamentos((prev) => [...novosPagamentos, ...prev]);
        emitRealtimeSync('pagamentos', 'batch_create', novosPagamentos);
      }

      registrarAuditoria(
        'Importação de Assinantes',
        'Importacao',
        `${novos.length} contratos de TV importados com ${novasMensalidades.length} mensalidades (${novosPagamentos.length} pagas).`
      );
      toast.success(`${novos.length} assinante(s) importado(s) com sucesso!`, {
        description: `${novasMensalidades.length} mensalidade(s) gerada(s) e ${novosPagamentos.length} pagamento(s) registrado(s).`,
      });
    }

    return {
      importados: novos.length,
      mensalidadesCriadas: novasMensalidades.length,
      pagamentosRegistrados: novosPagamentos.length,
      erros,
    };
  };

  const importarMensalidadesCSV = (csvText: string) => {
    const lines = csvText.split('\n').filter((l) => l.trim().length > 0);
    if (lines.length <= 1) {
      return { importados: 0, erros: ['Arquivo CSV vazio ou sem dados após cabeçalho.'] };
    }

    const novas: Mensalidade[] = [];
    const erros: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      const cols = line.split(';').length >= 3 ? line.split(';') : line.split(',');
      if (cols.length < 3) {
        erros.push(`Linha ${i + 1}: Faltam colunas.`);
        continue;
      }
      const ident = cols[0]?.trim();
      const referencia = cols[1]?.trim() || '10/2026';
      const valorStr = cols[2]?.trim().replace('R$', '').replace(/\./g, '').replace(',', '.');
      const vencimento = cols[3]?.trim() || new Date().toISOString().split('T')[0];
      const forma = (cols[4]?.trim() as Mensalidade['formaPagamento']) || 'PIX';

      const valor = parseFloat(valorStr);
      if (isNaN(valor) || valor <= 0) {
        erros.push(`Linha ${i + 1}: Valor inválido.`);
        continue;
      }

      const cliente = clientes.find(
        (c) => c.numeroContrato.toLowerCase() === ident.toLowerCase() || c.nome.toLowerCase().includes(ident.toLowerCase())
      );

      novas.push({
        id: `men_tv_csv_${Date.now()}_${i}`,
        clienteId: cliente ? cliente.id : 'cli_generic',
        clienteNome: cliente ? cliente.nome : ident,
        numeroContrato: cliente ? cliente.numeroContrato : gerarNumeroContrato(clientes),
        planoTV: cliente ? cliente.planoTV : 'Plano TV Assinatura',
        referencia,
        valorOriginal: valor,
        valorFinal: valor,
        vencimento,
        status: 'pendente',
        formaPagamento: forma,
        recebedorId: recebedores[0]?.id,
        recebedorNome: recebedores[0]?.nome,
        statusSinalVinculado: cliente?.statusSinal || 'ativo',
      });
    }

    if (novas.length > 0) {
      setMensalidades((prev) => [...novas, ...prev]);
      emitRealtimeSync('mensalidades', 'batch_create', novas);
      registrarAuditoria('Importação de Faturas TV', 'Importacao', `${novas.length} faturas de TV geradas.`);
      toast.success(`${novas.length} faturas de TV importadas com sucesso!`);
    }

    return { importados: novas.length, erros };
  };

  const exportarBackupJSON = () => {
    const backup = {
      exportadoEm: new Date().toISOString(),
      versao: '2.6.0-TV-Seguranca-Master-Setores',
      sistema: 'TV Cobrança & Gestão de Assinantes Pro',
      clientes,
      mensalidades,
      recebedores,
      auditoriaLogs,
      usuarios,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_tv_assinatura_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Backup exportado com sucesso!');
  };

  const restaurarBackupJSON = (jsonStr: string) => {
    try {
      const data = JSON.parse(jsonStr);
      if (!data.clientes || !data.mensalidades) {
        toast.error('Arquivo de backup inválido.');
        return false;
      }
      setClientes(data.clientes || []);
      setMensalidades(data.mensalidades || []);
      setRecebedores(data.recebedores || []);
      setAuditoriaLogs(data.auditoriaLogs || []);
      if (data.usuarios) setUsuarios(data.usuarios);

      sendServerBulkSync({
        clientes: data.clientes || [],
        mensalidades: data.mensalidades || [],
        recebedores: data.recebedores || [],
        auditoriaLogs: data.auditoriaLogs || [],
        usuarios: data.usuarios || usuarios,
      });

      toast.success('Dados de assinantes restaurados!');
      return true;
    } catch {
      toast.error('Erro ao ler arquivo de backup.');
      return false;
    }
  };

  const limparDadosClientes = (senhaMaster: string): { success: boolean; message?: string } => {
    if (!isMaster) {
      toast.error('Acesso restrito: Somente o usuário MASTER pode zerar o banco de dados do sistema.');
      return { success: false, message: 'Acesso negado. Somente o Master pode realizar esta ação.' };
    }

    if (!validarSenhaMaster(senhaMaster)) {
      toast.error('Senha do Master incorreta! Operação cancelada por segurança.');
      return { success: false, message: 'Senha do Master incorreta.' };
    }

    setClientes([]);
    setMensalidades([]);
    setServicosComissao([]);
    setAuditoriaLogs([]);
    localStorage.removeItem('gestao_tv_clientes_v2');
    localStorage.removeItem('gestao_tv_clientes');
    localStorage.removeItem('gestao_tv_mensalidades_v2');
    localStorage.removeItem('gestao_tv_mensalidades');
    localStorage.removeItem('gestao_tv_acordos_v2');
    localStorage.removeItem('gestao_tv_acordos');
    localStorage.removeItem('gestao_tv_acordos_v3');
    localStorage.removeItem('gestao_tv_comissoes_v2');
    localStorage.removeItem('gestao_tv_comissoes');
    localStorage.removeItem('gestao_tv_auditoria_v2');
    localStorage.removeItem('gestao_tv_auditoria');
    localStorage.setItem('gestao_tv_clientes_v3', JSON.stringify([]));
    localStorage.setItem('gestao_tv_mensalidades_v3', JSON.stringify([]));
    localStorage.setItem('gestao_tv_comissoes_v3', JSON.stringify([]));
    localStorage.setItem('gestao_tv_auditoria_v3', JSON.stringify([]));

    sendServerBulkSync({
      clientes: [],
      mensalidades: [],
      servicosComissao: [],
      auditoriaLogs: [],
    });

    toast.success('Banco de dados completamente zerado com sucesso pelo Master!');
    return { success: true };
  };

  const restaurarDadosIniciais = () => {
    // Ação segura
    if (isMaster) {
      const masterUser = localStorage.getItem('tv_master_credentials');
      const senha = masterUser ? JSON.parse(masterUser).senha : 'master';
      limparDadosClientes(senha);
    }
  };

  const cadastrarRuaCorumba = (nomeRua: string, bloco: BlocoCorumba) => {
    const ruaLimpa = formatarTitleCase(nomeRua || '');
    if (!ruaLimpa || ruaLimpa.length < 2) {
      return { success: false, message: 'Informe o nome da rua.' };
    }
    if (!BLOCOS_CORUMBA.includes(bloco)) {
      return { success: false, message: 'Selecione um bloco válido do Corumbá (1 a 7).' };
    }

    const normNova = normalizarNomeRua(ruaLimpa);
    const jaExiste = ruasCorumba.find((r) => normalizarNomeRua(r.rua) === normNova);
    if (jaExiste) {
      return {
        success: false,
        message: `A rua "${jaExiste.rua}" já está cadastrada no bloco ${jaExiste.bloco}.`,
        item: jaExiste,
      };
    }

    const novoItem: RuaCorumbaItem = {
      id: `rua_corumba_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      rua: ruaLimpa,
      bloco,
      custom: true,
    };

    setRuasCorumbaCustom((prev) => [...prev, novoItem]);
    emitRealtimeSync('ruasCorumba', 'create', novoItem);
    registrarAuditoria(
      'Nova Rua Cadastrada (Corumbá)',
      'Clientes',
      `Rua "${novoItem.rua}" vinculada ao bloco ${novoItem.bloco}.`
    );
    toast.success(`Rua "${novoItem.rua}" cadastrada em ${novoItem.bloco}!`);
    return { success: true, message: 'Rua cadastrada com sucesso!', item: novoItem };
  };

  const removerRuaCorumba = (id: string) => {
    const alvo = ruasCorumbaCustom.find((r) => r.id === id);
    if (!alvo) return;
    setRuasCorumbaCustom((prev) => prev.filter((r) => r.id !== id));
    emitRealtimeSync('ruasCorumba', 'delete', id);
    toast.info(`Rua "${alvo.rua}" removida das ruas personalizadas.`);
  };

  return (
    <DataContext.Provider
      value={{
        clientes,
        mensalidades,
        recebedores,
        auditoriaLogs,
        usuarios,
        servicosComissao,
        pagamentos,
        verificarPixDuplicado,
        addCliente,
        addClienteComFaturas,
        updateCliente,
        deleteCliente,
        getClienteById,
        desbloquearSinalConfianca,
        bloquearSinal,
        reativarSinal,
        addHistoricoCliente,
        abrirManutencaoCliente,
        addMensalidade,
        updateMensalidade,
        baixarMensalidade,
        desfazerBaixaMensalidade,
        cancelarMensalidade,
        gerarProximos12Meses,
        negociarDividaCliente,
        lembretes,
        addLembrete,
        marcarLembreteRealizado,
        reagendarLembrete,
        cancelarLembrete,
        excluirLembrete,
        addRecebedor,
        updateRecebedor,
        toggleRecebedorAtivo,
        addServicoComissao,
        pagarComissao,
        excluirServicoComissao,
        addUsuario,
        updateUsuario,
        alterarSenhaUsuario,
        deleteUsuario,
        toggleUsuarioAtivo,
        registrarAuditoria,
        importarClientesCSV,
        importarMensalidadesCSV,
        exportarBackupJSON,
        restaurarBackupJSON,
        restaurarDadosIniciais,
        limparDadosClientes,
        snapshotsDiarios,
        salvarBackupDiarioManual,
        ruasCorumba,
        cadastrarRuaCorumba,
        removerRuaCorumba,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
}
