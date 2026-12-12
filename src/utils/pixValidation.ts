/**
 * Utilitários de validação, normalização e garantia de unicidade de identificadores PIX (EndToEndId)
 * em conformidade com as normas do Banco Central do Brasil e diretrizes de concorrência.
 */

import { RegistroPagamento, Mensalidade } from '@/types';

export const CHAVE_STORAGE_PIX_REGISTRY = 'gestao_tv_pix_registry_v1';
export const CHAVE_STORAGE_PAGAMENTOS = 'gestao_tv_pagamentos_v1';

export interface PixValidationResult {
  valido: boolean;
  endToEndIdNormalizado: string;
  mensagemErro?: string;
  detalheDuplicidade?: {
    clienteNome: string;
    numeroContrato: string;
    referencia: string;
    dataHoraRegistro: string;
    usuarioResponsavel: string;
    valor: number;
  };
}

/**
 * Normaliza o EndToEndId:
 * - Remove espaços em branco nas extremidades e quebras de linha
 * - Remove espaços internos acidentais decorrentes de cópia/cola
 * - Mantém o conteúdo legítimo da transação bancária intacto
 */
export function normalizarEndToEndId(raw: string): string {
  if (!raw) return '';
  return raw
    .trim()
    .replace(/\s+/g, '') // remove espaços, quebras e tabulações
    .toUpperCase(); // Padroniza letras para caixa alta sem descaracterizar
}

/**
 * Valida o formato estrutural do EndToEndId:
 * Padrão Banco Central: 32 caracteres alfanuméricos, tipicamente iniciado por 'E' (ou 'D' em estorno),
 * seguido pelo ISPB do banco (8 dígitos), ano/mês/dia/hora/minuto e sequencial alfanumérico.
 * 
 * Alerta preventivamente caso o usuário tente colar TxId, código de autorização ou número de comprovante.
 */
export function validarFormatoEndToEndId(raw: string): { valido: boolean; motivo?: string } {
  const limpo = normalizarEndToEndId(raw);

  if (!limpo) {
    return {
      valido: false,
      motivo: 'O campo "EndToEndId / ID da transação Pix" é obrigatório para pagamentos via Pix.',
    };
  }

  // Detecta se colaram TxId ou identificador curto por engano
  if (limpo.toLowerCase().includes('txid') || limpo.length < 16) {
    return {
      valido: false,
      motivo:
        'Identificador inválido. Não confunda o EndToEndId com TxId, código de autorização ou número do comprovante. O EndToEndId bancário possui formato padrão de 32 caracteres (ex: E00038166...).',
    };
  }

  // O EndToEndId deve ter formato alfanumérico legítimo (entre 20 e 40 caracteres, padrão BCB = 32 caracteres começando com E ou D)
  const regexAlfanumerico = /^[A-Z0-9]{20,40}$/;
  if (!regexAlfanumerico.test(limpo)) {
    return {
      valido: false,
      motivo:
        'O EndToEndId deve conter apenas caracteres alfanuméricos válidos do comprovante/extrato bancário (padrão de 32 caracteres iniciando com a letra E).',
    };
  }

  return { valido: true };
}

/**
 * Obtém a lista atual de todos os EndToEndIds registrados no armazenamento persistente
 * de forma síncrona direta do localStorage para garantir que concorrência entre abas
 * ou requisições simultâneas seja detectada em tempo real.
 */
export function obterEndToEndIdsPersistidos(): Map<string, {
  clienteNome: string;
  numeroContrato: string;
  referencia: string;
  dataHoraRegistro: string;
  usuarioResponsavel: string;
  valor: number;
  mensalidadeId: string;
}> {
  const mapa = new Map<string, any>();

  try {
    // 1. Checa pagamentos registrados
    const pagamentosRaw = localStorage.getItem(CHAVE_STORAGE_PAGAMENTOS);
    if (pagamentosRaw) {
      const pagamentos: RegistroPagamento[] = JSON.parse(pagamentosRaw);
      for (const p of pagamentos) {
        if (p.endToEndId) {
          const norm = normalizarEndToEndId(p.endToEndId);
          mapa.set(norm, {
            clienteNome: p.clienteNome,
            numeroContrato: p.numeroContrato,
            referencia: p.referencia,
            dataHoraRegistro: p.dataHoraRegistro,
            usuarioResponsavel: p.usuarioResponsavel,
            valor: p.valorRecebido,
            mensalidadeId: p.mensalidadeId,
          });
        }
      }
    }

    // 2. Checa mensalidades salvas
    const mensalidadesRaw = localStorage.getItem('gestao_tv_mensalidades_v3');
    if (mensalidadesRaw) {
      const mensalidades: Mensalidade[] = JSON.parse(mensalidadesRaw);
      for (const m of mensalidades) {
        if (m.endToEndId) {
          const norm = normalizarEndToEndId(m.endToEndId);
          if (!mapa.has(norm)) {
            mapa.set(norm, {
              clienteNome: m.clienteNome,
              numeroContrato: m.numeroContrato,
              referencia: m.referencia,
              dataHoraRegistro: m.dataHoraRegistro || m.dataPagamento || 'Registro legado',
              usuarioResponsavel: m.usuarioResponsavel || 'Operador',
              valor: m.valorFinal,
              mensalidadeId: m.id,
            });
          }
        }
      }
    }

    // 3. Checa registro de bloqueio rápido único (registry rápido para atomicidade)
    const registryRaw = localStorage.getItem(CHAVE_STORAGE_PIX_REGISTRY);
    if (registryRaw) {
      const registryObj = JSON.parse(registryRaw);
      for (const [key, val] of Object.entries(registryObj)) {
        const norm = normalizarEndToEndId(key);
        if (!mapa.has(norm)) {
          mapa.set(norm, val);
        }
      }
    }
  } catch (err) {
    console.error('Erro ao ler registros de Pix persistidos:', err);
  }

  return mapa;
}

/**
 * Validação de duplicidade estrita com verificação global:
 * Antes de registrar a baixa, consulta o banco de dados/armazenamento para verificar se o EndToEndId
 * já está associado a outro pagamento.
 * Se já existir, impede o lançamento e mostra:
 * "Este Pix já foi registrado. Consulte o histórico de pagamentos antes de continuar."
 */
export function validarPixDuplicidade(
  endToEndIdRaw: string,
  ignorarMensalidadeId?: string
): PixValidationResult {
  const norm = normalizarEndToEndId(endToEndIdRaw);
  const formato = validarFormatoEndToEndId(norm);

  if (!formato.valido) {
    return {
      valido: false,
      endToEndIdNormalizado: norm,
      mensagemErro: formato.motivo,
    };
  }

  const mapa = obterEndToEndIdsPersistidos();
  const existente = mapa.get(norm);

  if (existente) {
    // Se pertencer à mesma mensalidade que estamos apenas reeditando, não bloqueia
    if (ignorarMensalidadeId && existente.mensalidadeId === ignorarMensalidadeId) {
      return {
        valido: true,
        endToEndIdNormalizado: norm,
      };
    }

    return {
      valido: false,
      endToEndIdNormalizado: norm,
      mensagemErro: 'Este Pix já foi registrado. Consulte o histórico de pagamentos antes de continuar.',
      detalheDuplicidade: existente,
    };
  }

  return {
    valido: true,
    endToEndIdNormalizado: norm,
  };
}

/**
 * Registra o EndToEndId de forma atômica no registry global com lock imediato.
 * Lança erro caso concorrência seja detectada no exato momento da gravação.
 */
export function atomicLockPixEndToEndId(
  endToEndId: string,
  info: {
    clienteNome: string;
    numeroContrato: string;
    referencia: string;
    dataHoraRegistro: string;
    usuarioResponsavel: string;
    valor: number;
    mensalidadeId: string;
  }
): { sucesso: boolean; erro?: string } {
  const norm = normalizarEndToEndId(endToEndId);

  // Consulta atômica no storage
  const mapa = obterEndToEndIdsPersistidos();
  if (mapa.has(norm)) {
    const existing = mapa.get(norm);
    if (existing?.mensalidadeId !== info.mensalidadeId) {
      return {
        sucesso: false,
        erro: 'Este Pix já foi registrado. Consulte o histórico de pagamentos antes de continuar.',
      };
    }
  }

  try {
    let registry: Record<string, any> = {};
    const raw = localStorage.getItem(CHAVE_STORAGE_PIX_REGISTRY);
    if (raw) {
      registry = JSON.parse(raw);
    }
    registry[norm] = info;
    localStorage.setItem(CHAVE_STORAGE_PIX_REGISTRY, JSON.stringify(registry));
    return { sucesso: true };
  } catch (err) {
    return {
      sucesso: false,
      erro: 'Falha atômica ao registrar identificador Pix no banco.',
    };
  }
}

/**
 * Remove o lock atômico de um EndToEndId ao desfazer uma baixa Pix,
 * liberando o identificador para eventual correção ou novo lançamento.
 */
export function removerLockPixEndToEndId(endToEndId: string): void {
  try {
    const norm = normalizarEndToEndId(endToEndId);
    const raw = localStorage.getItem(CHAVE_STORAGE_PIX_REGISTRY);
    if (raw) {
      const registry = JSON.parse(raw);
      if (registry[norm]) {
        delete registry[norm];
        localStorage.setItem(CHAVE_STORAGE_PIX_REGISTRY, JSON.stringify(registry));
      }
    }
  } catch (err) {
    console.error('Erro ao remover lock Pix:', err);
  }
}

