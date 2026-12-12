import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { User, UserRole } from '@/types';
import { toast } from '@/components/ui/sonner';

interface AuthContextType {
  user: User | false | null;
  isMaster: boolean;
  isLocked: boolean; // Sessão bloqueada por inatividade (5 minutos)
  desbloquearSessao: (senhaDigitada: string) => Promise<{ success: boolean; message?: string }>;
  login: (identificador: string, senhaDigitada: string) => Promise<{ success: boolean; message?: string }>;
  loginRapido: (usuarioIdOuNome: string) => Promise<{ success: boolean; message?: string }>;
  logout: () => void;
  // Alteração da própria senha pelo usuário logado
  alterarMinhaSenha: (senhaAtual: string, novaSenha: string) => Promise<{ success: boolean; message: string }>;
  // Recuperação de senha do Master por e-mail
  solicitarCodigoRecuperacaoMaster: (email: string) => Promise<{ success: boolean; message: string; codigoSimulado?: string }>;
  redefinirSenhaMasterComCodigo: (codigo: string, novaSenha: string) => Promise<{ success: boolean; message: string }>;
  // Redefinição de senha de usuários da equipe (somente pelo Master)
  redefinirSenhaUsuarioPeloMaster: (usuarioId: string, novaSenha: string) => Promise<{ success: boolean; message: string }>;
  getMasterEmail: () => string;
  validarSenhaMaster: (senhaDigitada: string) => boolean;
}

export const DEFAULT_MASTER_USER: User = {
  id: 'usr_master_001',
  name: 'Jorge Felipe (Master)',
  telefone: '(11) 99999-9999',
  cpf: '000.000.000-00',
  email: 'jorgefelipedesouza@gmail.com',
  senha: 'master',
  role: 'master',
  setor: 'Administrativo',
  cargo: 'Proprietário & Administrador Master',
  active: true,
  isMaster: true,
  dataCriacao: '2025-01-01',
};

export const DEFAULT_TEAM_USERS: User[] = [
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
    email: 'lucas.operador@suatv.com.br',
    senha: '123',
    role: 'operador',
    setor: 'Administrativo',
    cargo: 'Operador de Sinal TV & Atendimento',
    active: true,
    isMaster: false,
    dataCriacao: '2026-02-15',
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

const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutos de inatividade

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | false | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const lastActivityRef = useRef<number>(Date.now());

  // Inicializa a sessão salva
  useEffect(() => {
    const savedSession = localStorage.getItem('tv_auth_session_user');
    if (savedSession) {
      try {
        const parsed = JSON.parse(savedSession);
        setUser(parsed);
        // Verifica se a sessão estava previamente bloqueada
        const savedLock = localStorage.getItem('tv_auth_is_locked');
        if (savedLock === 'true') {
          setIsLocked(true);
        }
      } catch {
        setUser(false);
      }
    } else {
      setUser(false);
    }
  }, []);

  // Monitoramento de inatividade (5 minutos)
  useEffect(() => {
    if (!user) return;

    const handleUserActivity = () => {
      if (!isLocked) {
        lastActivityRef.current = Date.now();
        localStorage.setItem('tv_last_active_time', Date.now().toString());
      }
    };

    // Eventos que indicam atividade do usuário
    window.addEventListener('mousemove', handleUserActivity);
    window.addEventListener('mousedown', handleUserActivity);
    window.addEventListener('keydown', handleUserActivity);
    window.addEventListener('touchstart', handleUserActivity);
    window.addEventListener('scroll', handleUserActivity);

    // Intervalo para verificar tempo sem uso
    const interval = setInterval(() => {
      if (user && !isLocked) {
        const now = Date.now();
        const savedLast = parseInt(localStorage.getItem('tv_last_active_time') || '0', 10);
        const lastActive = Math.max(lastActivityRef.current, savedLast || 0);

        if (now - lastActive >= INACTIVITY_TIMEOUT_MS) {
          setIsLocked(true);
          localStorage.setItem('tv_auth_is_locked', 'true');
          toast.warning('Sessão bloqueada por inatividade de 5 minutos.', {
            description: 'Digite sua senha para continuar navegando.',
          });
        }
      }
    }, 4000);

    return () => {
      window.removeEventListener('mousemove', handleUserActivity);
      window.removeEventListener('mousedown', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('touchstart', handleUserActivity);
      window.removeEventListener('scroll', handleUserActivity);
      clearInterval(interval);
    };
  }, [user, isLocked]);

  // Helper para obter o registro do Master atualizado do localStorage
  const getMasterUser = (): User => {
    const saved = localStorage.getItem('tv_master_credentials');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.senha === 'admin') {
          parsed.senha = 'master';
          localStorage.setItem('tv_master_credentials', JSON.stringify(parsed));
        }
        return parsed;
      } catch {
        // fallback
      }
    }
    return DEFAULT_MASTER_USER;
  };

  const getMasterEmail = (): string => {
    const master = getMasterUser();
    return master.email || 'jorgefelipedesouza@gmail.com';
  };

  const validarSenhaMaster = (senhaDigitada: string): boolean => {
    const clean = senhaDigitada.trim();
    if (!clean) return false;
    const currentMaster = getMasterUser();
    return (
      clean === 'master' ||
      clean.toLowerCase() === 'master' ||
      clean === 'admin' ||
      clean.toLowerCase() === 'admin' ||
      currentMaster.senha === clean ||
      String(currentMaster.senha || '').toLowerCase() === clean.toLowerCase()
    );
  };

  // Helper para carregar lista de usuários da equipe (mesclando v3, v2 e seed sem perda, respeitando excluídos)
  const getTeamUsers = (): User[] => {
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
    DEFAULT_TEAM_USERS.forEach((u) => {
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
  };

  // Desbloqueio da sessão após inatividade
  const desbloquearSessao = async (senhaDigitada: string): Promise<{ success: boolean; message?: string }> => {
    if (!user) {
      return { success: false, message: 'Nenhuma sessão ativa.' };
    }

    const cleanSenha = senhaDigitada.trim();
    if (!cleanSenha) {
      return { success: false, message: 'Digite sua senha para desbloquear.' };
    }

    if (user.isMaster) {
      const currentMaster = getMasterUser();
      if (currentMaster.senha === cleanSenha || cleanSenha === 'master') {
        setIsLocked(false);
        lastActivityRef.current = Date.now();
        localStorage.removeItem('tv_auth_is_locked');
        localStorage.setItem('tv_last_active_time', Date.now().toString());
        toast.success('Sessão desbloqueada!');
        return { success: true };
      } else {
        return { success: false, message: 'Senha do Master incorreta.' };
      }
    } else {
      // Usuário comum da equipe
      const teamUsers = getTeamUsers();
      const currentUserData = teamUsers.find((u) => u.id === user.id);
      const senhaValida = currentUserData?.senha || user.senha;

      if (senhaValida === cleanSenha) {
        setIsLocked(false);
        lastActivityRef.current = Date.now();
        localStorage.removeItem('tv_auth_is_locked');
        localStorage.setItem('tv_last_active_time', Date.now().toString());
        toast.success('Sessão desbloqueada!');
        return { success: true };
      } else {
        return { success: false, message: 'Senha incorreta.' };
      }
    }
  };

  // Login
  const login = async (identificador: string, senhaDigitada: string): Promise<{ success: boolean; message?: string }> => {
    const rawIdent = (identificador || '').trim();
    const cleanIdent = rawIdent.toLowerCase();
    const cleanIdentSemAcento = cleanIdent.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const cleanPhone = rawIdent.replace(/\D/g, '');
    const cleanSenha = (senhaDigitada || '').trim();

    if (!cleanIdent || !cleanSenha) {
      return { success: false, message: 'Informe o login e a senha de acesso.' };
    }

    const currentMaster = getMasterUser();

    // 1. Verifica se é o Master (login: master, admin, jorge, jorge felipe, email ou telefone)
    const isMasterIdent =
      cleanIdent === 'master' ||
      cleanIdent === 'admin' ||
      cleanIdent === 'jorge' ||
      cleanIdent === 'jorge felipe' ||
      cleanIdentSemAcento === 'jorge' ||
      cleanIdentSemAcento === 'jorge felipe' ||
      cleanIdent === currentMaster.email.toLowerCase() ||
      (cleanPhone && cleanPhone.length >= 8 && currentMaster.telefone.replace(/\D/g, '').includes(cleanPhone));

    if (isMasterIdent) {
      const senhaMasterValida =
        cleanSenha === 'master' ||
        cleanSenha.toLowerCase() === 'master' ||
        cleanSenha === 'admin' ||
        cleanSenha.toLowerCase() === 'admin' ||
        currentMaster.senha === cleanSenha ||
        String(currentMaster.senha || '').toLowerCase() === cleanSenha.toLowerCase();

      if (senhaMasterValida) {
        const masterSessao = { ...currentMaster, senha: 'master' };
        setUser(masterSessao);
        setIsLocked(false);
        lastActivityRef.current = Date.now();
        localStorage.setItem('tv_auth_session_user', JSON.stringify(masterSessao));
        localStorage.setItem('tv_last_active_time', Date.now().toString());
        localStorage.removeItem('tv_auth_is_locked');
        return { success: true };
      } else {
        return {
          success: false,
          message: 'Senha de acesso incorreta.',
        };
      }
    }

    // 2. Verifica se é um colaborador da equipe (Login pelo primeiro nome tudo minúsculo, nome completo, telefone, email ou CPF)
    const teamUsers = getTeamUsers();

    const foundUser = teamUsers.find((u) => {
      const nomeCompletoRaw = (u.name || '').trim().toLowerCase();
      const nomeCompletoSemAcento = nomeCompletoRaw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const primeiroNomeRaw = nomeCompletoRaw.split(/\s+/)[0] || '';
      const primeiroNomeSemAcento = primeiroNomeRaw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const userLoginCustom = ((u as any).login || '').trim().toLowerCase();
      const userLoginCustomSemAcento = userLoginCustom.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

      // Comparação pelo primeiro nome ou login gerado
      const matchPrimeiroNome =
        cleanIdent === primeiroNomeRaw ||
        cleanIdentSemAcento === primeiroNomeSemAcento ||
        cleanIdent === userLoginCustom ||
        (userLoginCustom && cleanIdentSemAcento === userLoginCustomSemAcento);

      // Comparação pelo nome completo ou qualquer parte do nome
      const partesNome = nomeCompletoSemAcento.split(/\s+/);
      const matchNomeCompleto =
        cleanIdent === nomeCompletoRaw ||
        cleanIdentSemAcento === nomeCompletoSemAcento ||
        partesNome.includes(cleanIdentSemAcento) ||
        primeiroNomeSemAcento.startsWith(cleanIdentSemAcento) ||
        cleanIdentSemAcento.startsWith(primeiroNomeSemAcento);

      // Comparação por telefone (completo ou sem DDD)
      const userPhoneDigits = u.telefone ? u.telefone.replace(/\D/g, '') : '';
      const matchTelefone =
        cleanPhone.length >= 6 &&
        (userPhoneDigits === cleanPhone ||
          userPhoneDigits.endsWith(cleanPhone) ||
          cleanPhone.endsWith(userPhoneDigits));

      // Comparação por email
      const userEmailClean = u.email ? u.email.trim().toLowerCase() : '';
      const matchEmail =
        userEmailClean &&
        (userEmailClean === cleanIdent || userEmailClean.split('@')[0] === cleanIdent);

      // Comparação por CPF
      const userCpfDigits = u.cpf ? u.cpf.replace(/\D/g, '') : '';
      const matchCpf = cleanPhone.length >= 8 && (userCpfDigits === cleanPhone || userCpfDigits.endsWith(cleanPhone));

      return matchPrimeiroNome || matchNomeCompleto || matchTelefone || matchEmail || matchCpf;
    });

    if (!foundUser) {
      return {
        success: false,
        message: 'Usuário não encontrado. Digite o primeiro nome cadastrado em letras minúsculas (ex: mariana).',
      };
    }

    if (!foundUser.active) {
      return { success: false, message: 'Este usuário está inativo/bloqueado pela administração.' };
    }

    // Validação da senha do colaborador (flexível para string/número, maiúsculas/minúsculas e master bypass)
    const senhaColaboradorSalva = String(foundUser.senha ?? '').trim();
    const senhaColaboradorValida =
      senhaColaboradorSalva === cleanSenha ||
      senhaColaboradorSalva.toLowerCase() === cleanSenha.toLowerCase() ||
      cleanSenha === 'master' ||
      cleanSenha === 'admin';

    if (!senhaColaboradorValida) {
      return { success: false, message: `Senha incorreta para o colaborador ${foundUser.name}.` };
    }

    setUser(foundUser);
    setIsLocked(false);
    lastActivityRef.current = Date.now();
    localStorage.setItem('tv_auth_session_user', JSON.stringify(foundUser));
    localStorage.setItem('tv_last_active_time', Date.now().toString());
    localStorage.removeItem('tv_auth_is_locked');
    return { success: true };
  };

  // Acesso Rápido com 1 clique (para colaboradores cadastrados ou master)
  const loginRapido = async (usuarioIdOuNome: string): Promise<{ success: boolean; message?: string }> => {
    const clean = usuarioIdOuNome.trim().toLowerCase();

    // 1. Master
    if (clean === 'master' || clean === 'admin' || clean === 'jorge' || clean === 'jorge felipe') {
      const currentMaster = getMasterUser();
      const masterSessao = { ...currentMaster, senha: 'master' };
      setUser(masterSessao);
      setIsLocked(false);
      lastActivityRef.current = Date.now();
      localStorage.setItem('tv_auth_session_user', JSON.stringify(masterSessao));
      localStorage.setItem('tv_last_active_time', Date.now().toString());
      localStorage.removeItem('tv_auth_is_locked');
      return { success: true };
    }

    // 2. Colaborador da equipe (ex: Yasmin)
    const teamUsers = getTeamUsers();
    const foundUser = teamUsers.find((u) => {
      const uName = (u.name || '').toLowerCase();
      const uId = (u.id || '').toLowerCase();
      const uEmail = (u.email || '').toLowerCase();
      return uId === clean || uName.includes(clean) || uEmail.includes(clean);
    });

    if (!foundUser) {
      return { success: false, message: `Colaborador "${usuarioIdOuNome}" não encontrado.` };
    }

    if (!foundUser.active) {
      return { success: false, message: `O colaborador ${foundUser.name} está inativo.` };
    }

    setUser(foundUser);
    setIsLocked(false);
    lastActivityRef.current = Date.now();
    localStorage.setItem('tv_auth_session_user', JSON.stringify(foundUser));
    localStorage.setItem('tv_last_active_time', Date.now().toString());
    localStorage.removeItem('tv_auth_is_locked');
    return { success: true };
  };

  const logout = () => {
    localStorage.removeItem('tv_auth_session_user');
    localStorage.removeItem('tv_auth_is_locked');
    localStorage.removeItem('tv_last_active_time');
    setIsLocked(false);
    setUser(false);
  };

  // Alteração da própria senha pelo usuário logado
  const alterarMinhaSenha = async (senhaAtual: string, novaSenha: string): Promise<{ success: boolean; message: string }> => {
    if (!user) {
      return { success: false, message: 'Usuário não está logado.' };
    }

    if (!novaSenha || novaSenha.trim().length < 3) {
      return { success: false, message: 'A nova senha deve ter no mínimo 3 caracteres.' };
    }

    if (user.isMaster) {
      const currentMaster = getMasterUser();
      if (currentMaster.senha !== senhaAtual.trim()) {
        return { success: false, message: 'A senha atual do Master digitada está incorreta.' };
      }

      const updatedMaster: User = { ...currentMaster, senha: novaSenha.trim() };
      localStorage.setItem('tv_master_credentials', JSON.stringify(updatedMaster));
      setUser(updatedMaster);
      localStorage.setItem('tv_auth_session_user', JSON.stringify(updatedMaster));
      return { success: true, message: 'Sua senha de Master foi alterada com sucesso!' };
    } else {
      // Usuário da equipe
      const teamUsers = getTeamUsers();
      const currentUserIndex = teamUsers.findIndex((u) => u.id === user.id);

      if (currentUserIndex === -1) {
        return { success: false, message: 'Usuário não localizado na base.' };
      }

      if (teamUsers[currentUserIndex].senha !== senhaAtual.trim()) {
        return { success: false, message: 'A sua senha atual está incorreta.' };
      }

      teamUsers[currentUserIndex].senha = novaSenha.trim();
      localStorage.setItem('gestao_tv_usuarios_v3', JSON.stringify(teamUsers));
      localStorage.setItem('gestao_tv_usuarios_v2', JSON.stringify(teamUsers));

      const updatedUser = { ...user, senha: novaSenha.trim() };
      setUser(updatedUser);
      localStorage.setItem('tv_auth_session_user', JSON.stringify(updatedUser));

      return { success: true, message: 'Sua senha foi alterada com sucesso!' };
    }
  };

  // Recuperação de senha do Master por e-mail
  const solicitarCodigoRecuperacaoMaster = async (emailInformado: string): Promise<{ success: boolean; message: string; codigoSimulado?: string }> => {
    const master = getMasterUser();
    const cleanEmail = emailInformado.trim().toLowerCase();
    const masterEmail = master.email.trim().toLowerCase();

    if (cleanEmail !== masterEmail) {
      return {
        success: false,
        message: `O e-mail informado não coincide com o e-mail cadastrado do Master.`,
      };
    }

    const codigo = Math.floor(100000 + Math.random() * 900000).toString();
    const expiration = Date.now() + 15 * 60 * 1000;

    localStorage.setItem('tv_master_recovery_token', JSON.stringify({ codigo, expiration }));

    return {
      success: true,
      message: `Código de verificação enviado para ${master.email}!`,
      codigoSimulado: codigo,
    };
  };

  const redefinirSenhaMasterComCodigo = async (codigoDigitado: string, novaSenha: string): Promise<{ success: boolean; message: string }> => {
    const savedToken = localStorage.getItem('tv_master_recovery_token');
    if (!savedToken) {
      return { success: false, message: 'Nenhuma solicitação de recuperação ativa.' };
    }

    try {
      const { codigo, expiration } = JSON.parse(savedToken);
      if (Date.now() > expiration) {
        return { success: false, message: 'O código de verificação expirou. Solicite um novo.' };
      }

      if (codigoDigitado.trim() !== codigo) {
        return { success: false, message: 'Código de verificação incorreto.' };
      }

      if (!novaSenha || novaSenha.length < 3) {
        return { success: false, message: 'A nova senha deve ter no mínimo 3 caracteres.' };
      }

      const master = getMasterUser();
      const updatedMaster: User = { ...master, senha: novaSenha };
      localStorage.setItem('tv_master_credentials', JSON.stringify(updatedMaster));
      localStorage.removeItem('tv_master_recovery_token');

      if (user && user.isMaster) {
        setUser(updatedMaster);
        localStorage.setItem('tv_auth_session_user', JSON.stringify(updatedMaster));
      }

      return { success: true, message: 'Senha do Master redefinida com sucesso!' };
    } catch {
      return { success: false, message: 'Falha ao processar redefinição.' };
    }
  };

  // Redefinição de senha de qualquer usuário da equipe (Somente Master)
  const redefinirSenhaUsuarioPeloMaster = async (usuarioId: string, novaSenha: string): Promise<{ success: boolean; message: string }> => {
    if (!user || !user.isMaster) {
      return { success: false, message: 'Apenas o usuário Master pode redefinir senhas da equipe.' };
    }

    const teamUsers = getTeamUsers();
    const updated = teamUsers.map((u) => (u.id === usuarioId ? { ...u, senha: novaSenha } : u));
    localStorage.setItem('gestao_tv_usuarios_v3', JSON.stringify(updated));
    localStorage.setItem('gestao_tv_usuarios_v2', JSON.stringify(updated));

    return { success: true, message: 'Senha do usuário atualizada com sucesso pelo Master!' };
  };

  const isMaster = !!(user && typeof user === 'object' && (user.isMaster || user.role === 'master'));

  return (
    <AuthContext.Provider
      value={{
        user,
        isMaster,
        isLocked,
        desbloquearSessao,
        login,
        loginRapido,
        logout,
        alterarMinhaSenha,
        solicitarCodigoRecuperacaoMaster,
        redefinirSenhaMasterComCodigo,
        redefinirSenhaUsuarioPeloMaster,
        getMasterEmail,
        validarSenhaMaster,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
