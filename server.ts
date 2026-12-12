import express from 'express';
import http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'db.json');

// Garante que o diretório data exista
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface StoreData {
  version: number;
  clientes: any[];
  mensalidades: any[];
  acordos: any[];
  recebedores: any[];
  servicosComissao: any[];
  pagamentos: any[];
  lembretes: any[];
  ruasCorumba: any[];
  auditoriaLogs: any[];
  usuarios: any[];
  usuariosExcluidos: string[];
}

const DEFAULT_STORE: StoreData = {
  version: 1,
  clientes: [],
  mensalidades: [],
  acordos: [],
  recebedores: [],
  servicosComissao: [],
  pagamentos: [],
  lembretes: [],
  ruasCorumba: [],
  auditoriaLogs: [],
  usuarios: [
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
  ],
  usuariosExcluidos: [],
};

// Carrega dados do disco
function loadStore(): StoreData {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_STORE,
        ...parsed,
        version: typeof parsed.version === 'number' ? parsed.version : 1,
        usuarios: Array.isArray(parsed.usuarios) && parsed.usuarios.length > 0 ? parsed.usuarios : DEFAULT_STORE.usuarios,
        usuariosExcluidos: Array.isArray(parsed.usuariosExcluidos) ? parsed.usuariosExcluidos : [],
      };
    }
  } catch (err) {
    console.error('Erro ao ler banco de dados do disco:', err);
  }
  return { ...DEFAULT_STORE };
}

let store: StoreData = loadStore();

// Salva dados no disco de forma assíncrona/atômica
let saveTimeout: NodeJS.Timeout | null = null;
function persistStoreDebounced() {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(store, null, 2), 'utf-8');
    } catch (err) {
      console.error('Erro ao salvar db.json:', err);
    }
  }, 200);
}

function persistStoreSync() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(store, null, 2), 'utf-8');
  } catch (err) {
    console.error('Erro ao salvar db.json imediatamente:', err);
  }
}

// Inicializa arquivo se ainda não existir
if (!fs.existsSync(DB_FILE)) {
  persistStoreSync();
}

const app = express();
app.use(express.json({ limit: '50mb' }));

const server = http.createServer(app);

// Servidor WebSocket para atualizações em tempo real instantâneas
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(data: any, excludeWs?: WebSocket) {
  const message = typeof data === 'string' ? data : JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && client !== excludeWs) {
      client.send(message);
    }
  });
}

wss.on('connection', (ws) => {
  // Ao conectar, envia os dados consolidados do servidor com a versão atual
  ws.send(JSON.stringify({ type: 'init', data: store, version: store.version, timestamp: Date.now() }));

  ws.on('message', (messageRaw) => {
    try {
      const msg = JSON.parse(messageRaw.toString());

      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', version: store.version, timestamp: Date.now() }));
        return;
      }

      if (msg.type === 'sync') {
        const { entity, action, data, senderId } = msg;
        applyMutation(entity, action, data);
        persistStoreDebounced();
        // Propaga para todos os outros clientes conectados
        broadcast({ type: 'sync', entity, action, data, senderId, version: store.version, timestamp: Date.now() }, ws);
        return;
      }

      if (msg.type === 'bulk-sync') {
        const { data, senderId } = msg;
        if (data && typeof data === 'object') {
          store = { ...store, ...data, version: (store.version || 1) + 1 };
          persistStoreDebounced();
          broadcast({ type: 'bulk-sync', data: store, senderId, version: store.version, timestamp: Date.now() }, ws);
        }
        return;
      }
    } catch (err) {
      console.error('Erro ao processar mensagem do WebSocket:', err);
    }
  });

  ws.on('error', (err) => {
    console.error('WebSocket client error:', err);
  });
});

// Atualiza dados na memória do servidor e incrementa versão
function applyMutation(entity: string, action: string, data: any) {
  if (!entity || !action) return;

  store.version = (store.version || 1) + 1;

  if (action === 'replace') {
    (store as any)[entity] = data;
    return;
  }

  const list = (store as any)[entity];
  if (!Array.isArray(list)) return;

  if (action === 'create') {
    const item = data;
    const exists = list.some((x: any) => x && x.id === item.id);
    if (!exists) {
      (store as any)[entity] = [...list, item];
    } else {
      (store as any)[entity] = list.map((x: any) => (x.id === item.id ? { ...x, ...item } : x));
    }
  } else if (action === 'update') {
    const { id, ...changes } = data;
    (store as any)[entity] = list.map((x: any) => (x.id === id ? { ...x, ...changes } : x));
  } else if (action === 'delete') {
    const id = typeof data === 'string' ? data : data?.id;
    (store as any)[entity] = list.filter((x: any) => x.id !== id);
    if (entity === 'usuarios' && id) {
      if (!store.usuariosExcluidos.includes(id)) {
        store.usuariosExcluidos.push(id);
      }
    }
    // Exclusão completa em cascata para cliente: remove faturas, acordos, lembretes, comissões e pagamentos
    if (entity === 'clientes' && id) {
      const cliAlvo = Array.isArray(store.clientes) ? store.clientes.find((c: any) => c && c.id === id) : null;
      const contratoAlvo = cliAlvo?.numeroContrato;
      if (Array.isArray(store.mensalidades)) {
        store.mensalidades = store.mensalidades.filter((m: any) => m && m.clienteId !== id && (!contratoAlvo || m.numeroContrato !== contratoAlvo));
      }
      if (Array.isArray(store.acordos)) {
        store.acordos = store.acordos.filter((a: any) => a && a.clienteId !== id && (!contratoAlvo || a.numeroContrato !== contratoAlvo));
      }
      if (Array.isArray(store.lembretes)) {
        store.lembretes = store.lembretes.filter((l: any) => l && l.clienteId !== id && (!contratoAlvo || l.numeroContrato !== contratoAlvo));
      }
      if (Array.isArray(store.servicosComissao)) {
        store.servicosComissao = store.servicosComissao.filter((s: any) => s && s.clienteId !== id && (!contratoAlvo || s.numeroContrato !== contratoAlvo));
      }
      if (Array.isArray(store.pagamentos)) {
        store.pagamentos = store.pagamentos.filter((p: any) => p && p.clienteId !== id && (!contratoAlvo || p.numeroContrato !== contratoAlvo));
      }
    }
  } else if (action === 'batch_create') {
    if (Array.isArray(data)) {
      const currentMap = new Map(list.map((item: any) => [item.id, item]));
      data.forEach((item: any) => {
        if (item && item.id) currentMap.set(item.id, item);
      });
      (store as any)[entity] = Array.from(currentMap.values());
    }
  }
}

// Rotas da API REST
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    version: store.version,
    connections: wss.clients.size,
    clientes: store.clientes.length,
    mensalidades: store.mensalidades.length,
    timestamp: Date.now(),
  });
});

app.get('/api/version', (req, res) => {
  res.json({
    version: store.version || 1,
    timestamp: Date.now(),
  });
});

app.get('/api/data', (req, res) => {
  res.json(store);
});

app.post('/api/sync', (req, res) => {
  const { entity, action, data, senderId } = req.body;
  if (entity && action) {
    applyMutation(entity, action, data);
    persistStoreDebounced();
    broadcast({ type: 'sync', entity, action, data, senderId, version: store.version, timestamp: Date.now() });
    res.json({ success: true, version: store.version });
  } else {
    res.status(400).json({ error: 'entity e action são obrigatórios.' });
  }
});

app.post('/api/bulk-sync', (req, res) => {
  const { data, senderId } = req.body;
  if (data && typeof data === 'object') {
    store = { ...store, ...data, version: (store.version || 1) + 1 };
    persistStoreSync();
    broadcast({ type: 'bulk-sync', data: store, senderId, version: store.version, timestamp: Date.now() });
    res.json({ success: true, version: store.version });
  } else {
    res.status(400).json({ error: 'Dados inválidos' });
  }
});

app.post('/api/reset', (req, res) => {
  store.clientes = [];
  store.mensalidades = [];
  store.acordos = [];
  store.servicosComissao = [];
  store.auditoriaLogs = [];
  store.version = (store.version || 1) + 1;
  persistStoreSync();
  broadcast({ type: 'reset', version: store.version, timestamp: Date.now() });
  res.json({ success: true, version: store.version, message: 'Banco de dados zerado com sucesso.' });
});

// Configuração do Vite em Desenvolvimento ou Servir Estáticos em Produção
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  server.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`[Servidor TV Cobrança] Rodando na porta ${PORT} com WebSocket ativado em /ws`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});
