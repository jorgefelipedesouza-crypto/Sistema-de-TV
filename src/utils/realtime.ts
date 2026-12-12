/**
 * Cliente WebSocket & Polling & BroadcastChannel para sincronização em tempo real entre todos os usuários
 * Sistema Dual-Sync: WebSocket Push de 0ms + Polling de alta velocidade (1.5s) como garantia à prova de falhas.
 */

export type RealtimeListener = (event: {
  type: 'init' | 'sync' | 'bulk-sync' | 'reset';
  entity?: string;
  action?: string;
  data?: any;
  senderId?: string;
  version?: number;
  timestamp?: number;
}) => void;

const listeners: Set<RealtimeListener> = new Set();
let socket: WebSocket | null = null;
let reconnectTimer: NodeJS.Timeout | null = null;
let heartbeatInterval: NodeJS.Timeout | null = null;
let pollingInterval: NodeJS.Timeout | null = null;
let broadcastChannel: BroadcastChannel | null = null;
export const clientSessionId = 'client_' + Math.random().toString(36).substring(2, 9);
let isOnline = false;
let currentKnownVersion = 0;
let isFetchingSync = false;

// Inicializa o BroadcastChannel se suportado pelo navegador
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  try {
    broadcastChannel = new BroadcastChannel('gestao_tv_realtime_channel');
    broadcastChannel.onmessage = (event) => {
      const payload = event.data;
      if (payload && payload.senderId !== clientSessionId) {
        if (payload.version && payload.version > currentKnownVersion) {
          currentKnownVersion = payload.version;
        }
        notifyListeners(payload);
      }
    };
  } catch (err) {
    console.warn('BroadcastChannel não disponível:', err);
  }
}

function notifyListeners(event: any) {
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch (e) {
      console.error('Erro no listener realtime:', e);
    }
  });
}

export function subscribeRealtime(listener: RealtimeListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isRealtimeConnected(): boolean {
  return isOnline;
}

export function getCurrentVersion(): number {
  return currentKnownVersion;
}

export function setKnownVersion(v: number) {
  if (v > currentKnownVersion) {
    currentKnownVersion = v;
  }
}

/**
 * Conecta o WebSocket com reconexão automática e heartbeat
 */
export function connectWebSocket() {
  if (typeof window === 'undefined') return;

  // Inicia o polling contínuo de background se ainda não iniciado
  startPollingCheck();

  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
    return;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws`;

  try {
    socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      isOnline = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      startHeartbeat();
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.senderId === clientSessionId) {
          // Ignora eco das próprias mensagens enviadas por este cliente
          return;
        }

        if (payload.version && typeof payload.version === 'number') {
          currentKnownVersion = Math.max(currentKnownVersion, payload.version);
        }

        notifyListeners(payload);
      } catch (e) {
        console.error('Erro ao decodificar mensagem do WebSocket:', e);
      }
    };

    socket.onclose = () => {
      isOnline = false;
      stopHeartbeat();
      socket = null;
      scheduleReconnect();
    };

    socket.onerror = () => {
      isOnline = false;
      if (socket) {
        try {
          socket.close();
        } catch {}
      }
    };
  } catch (err) {
    console.error('Erro ao abrir conexão WebSocket:', err);
    scheduleReconnect();
  }
}

function startHeartbeat() {
  stopHeartbeat();
  heartbeatInterval = setInterval(() => {
    if (socket && socket.readyState === WebSocket.OPEN) {
      try {
        socket.send(JSON.stringify({ type: 'ping', senderId: clientSessionId }));
      } catch {}
    }
  }, 10000);
}

function stopHeartbeat() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
}

function scheduleReconnect() {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectWebSocket();
  }, 2000);
}

/**
 * Checa a versão do banco no servidor via HTTP
 * Se houver alterações não sincronizadas, baixa o snapshot e atualiza o sistema
 */
export async function checkServerVersionAndSync() {
  if (isFetchingSync || typeof window === 'undefined') return;

  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    if (!res.ok) return;

    const data = await res.json();
    const serverVer = data.version || 0;

    // Se a versão do servidor for mais recente, atualiza os dados locais
    if (serverVer > currentKnownVersion) {
      isFetchingSync = true;
      const serverStore = await fetchServerStore();
      if (serverStore) {
        currentKnownVersion = serverStore.version || serverVer;
        notifyListeners({
          type: 'bulk-sync',
          data: serverStore,
          version: currentKnownVersion,
          senderId: 'server_poll',
          timestamp: Date.now(),
        });
      }
    }
  } catch (err) {
    // Falha silenciosa de rede transitória
  } finally {
    isFetchingSync = false;
  }
}

function startPollingCheck() {
  if (pollingInterval) return;

  // Checa versão a cada 1.8 segundos
  pollingInterval = setInterval(() => {
    checkServerVersionAndSync();
  }, 1800);

  // Sincroniza imediatamente quando a aba volta a ficar visível ou ganha foco
  if (typeof window !== 'undefined') {
    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkServerVersionAndSync();
        if (!socket || socket.readyState !== WebSocket.OPEN) {
          connectWebSocket();
        }
      }
    });

    window.addEventListener('focus', () => {
      checkServerVersionAndSync();
    });
  }
}

/**
 * Emite uma mutação (inclusão, alteração, baixa, exclusão) para o servidor e todos os usuários conectados
 */
export async function emitRealtimeSync(entity: string, action: string, data: any) {
  const payload = {
    type: 'sync',
    entity,
    action,
    data,
    senderId: clientSessionId,
    timestamp: Date.now(),
  };

  // 1. Notifica abas locais instantaneamente pelo BroadcastChannel
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage(payload);
    } catch {}
  }

  // 2. Envia via WebSocket se conectado para entrega imediata aos outros usuários
  if (socket && socket.readyState === WebSocket.OPEN) {
    try {
      socket.send(JSON.stringify(payload));
    } catch {}
  }

  // 3. Persiste no servidor via HTTP POST e obtém a versão atualizada
  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const resData = await res.json();
      if (resData.version) {
        currentKnownVersion = Math.max(currentKnownVersion, resData.version);
      }
    }
  } catch (e) {
    console.warn('Falha na sincronização HTTP do sync:', e);
  }
}

/**
 * Sincroniza um lote inteiro de dados para o servidor (ex: inicialização, restauração de backup)
 */
export async function sendServerBulkSync(fullStoreData: any) {
  try {
    const res = await fetch('/api/bulk-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: fullStoreData, senderId: clientSessionId }),
    });
    if (res.ok) {
      const resData = await res.json();
      if (resData.version) {
        currentKnownVersion = Math.max(currentKnownVersion, resData.version);
      }
      return true;
    }
  } catch (err) {
    console.error('Erro ao enviar bulk sync para o servidor:', err);
  }
  return false;
}

/**
 * Busca os dados consolidados do servidor
 */
export async function fetchServerStore(): Promise<any | null> {
  try {
    const res = await fetch('/api/data', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.version === 'number') {
        currentKnownVersion = Math.max(currentKnownVersion, data.version);
      }
      return data;
    }
  } catch (err) {
    console.warn('Não foi possível carregar dados do servidor:', err);
  }
  return null;
}
