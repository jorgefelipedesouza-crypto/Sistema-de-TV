import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Tv,
  LayoutDashboard,
  Users,
  Receipt,
  Landmark,
  BarChart3,
  FileSpreadsheet,
  ShieldCheck,
  UserCheck,
  LogOut,
  Menu,
  X,
  Database,
  Download,
  RotateCcw,
  Signal,
  Lock,
  KeyRound,
  Shield,
  ArrowRight,
  Eye,
  EyeOff,
  Share2,
  Wrench,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';
import { obterSituacaoMensalidade } from '@/utils/mensalidadeUtils';
import { toast } from '@/components/ui/sonner';
import ConfigCard from '@/components/ConfigCard';
import { useScrollLock } from '@/utils/scrollLock';

export default function Layout() {
  const { user, logout, isMaster, isLocked, desbloquearSessao, alterarMinhaSenha } = useAuth();
  const { exportarBackupJSON, restaurarDadosIniciais, mensalidades, clientes } = useData();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [location.pathname]);

  const searchParams = new URLSearchParams(location.search);
  const statusParam = searchParams.get('status');
  const isMensalidadesPath = location.pathname === '/mensalidades';
  const isMainMensalidadesActive = isMensalidadesPath && (!statusParam || statusParam === 'a_vencer_e_vencidas' || statusParam === 'abertas');
  const isAVencerActive = isMensalidadesPath && statusParam === 'a_vencer';
  const isVencidasActive = isMensalidadesPath && (statusParam === 'em_atraso' || statusParam === 'vencidas');

  // Estados para o Bloqueio de 5 minutos por Inatividade
  const [senhaDesbloqueio, setSenhaDesbloqueio] = useState('');
  const [erroDesbloqueio, setErroDesbloqueio] = useState('');
  const [loadingDesbloqueio, setLoadingDesbloqueio] = useState(false);

  // Estados para "Alterar Minha Senha"
  const [modalMinhaSenhaOpen, setModalMinhaSenhaOpen] = useState(false);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmaNovaSenha, setConfirmaNovaSenha] = useState('');
  const [loadingMinhaSenha, setLoadingMinhaSenha] = useState(false);

  const currentUser = user && typeof user === 'object' ? user : null;
  useScrollLock(Boolean((isLocked && currentUser) || (modalMinhaSenhaOpen && currentUser)));

  // Contagem de alertas e mensalidades na coluna do lado esquerdo (Sidebar)
  const totalSinalBloqueado = clientes.filter((c) => c.statusSinal === 'bloqueado').length;
  const mensalidadesAVencer = mensalidades.filter((m) => {
    if (m.status === 'pago' || m.status === 'cancelado') return false;
    const s = obterSituacaoMensalidade(m);
    return s.tipo === 'em_dia' || s.tipo === 'vence_hoje';
  }).length;

  const mensalidadesVencidas = mensalidades.filter((m) => {
    if (m.status === 'pago' || m.status === 'cancelado') return false;
    const s = obterSituacaoMensalidade(m);
    return s.tipo === 'em_atraso';
  }).length;

  const totalAVencerEVencidas = mensalidadesAVencer + mensalidadesVencidas;

  const allNavItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Clientes', path: '/clientes', icon: Users },
    { name: 'Mensalidades', path: '/mensalidades', icon: Receipt },
    { name: 'Serviços Técnicos', path: '/recebedores', icon: Wrench, masterOnly: false },
    { name: 'Relatórios', path: '/relatorios', icon: BarChart3 },
    { name: 'Importar planilha', path: '/importacao', icon: FileSpreadsheet, masterOnly: true },
    { name: 'Auditoria', path: '/auditoria', icon: ShieldCheck, masterOnly: true },
    { name: 'Usuários', path: '/usuarios', icon: UserCheck, masterOnly: true },
  ];

  // Opções exclusivas do MASTER: importar planilha, auditoria e usuários
  const navItems = allNavItems.filter((item) => !item.masterOnly || isMaster);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleDesbloquearSessao = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroDesbloqueio('');
    setLoadingDesbloqueio(true);
    try {
      const res = await desbloquearSessao(senhaDesbloqueio);
      if (res.success) {
        setSenhaDesbloqueio('');
      } else {
        setErroDesbloqueio(res.message || 'Senha incorreta.');
      }
    } finally {
      setLoadingDesbloqueio(false);
    }
  };

  const handleSalvarMinhaSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senhaAtual.trim() || !novaSenha.trim()) {
      toast.error('Preencha os campos obrigatórios.');
      return;
    }
    if (novaSenha !== confirmaNovaSenha) {
      toast.error('A confirmação da nova senha não confere.');
      return;
    }

    setLoadingMinhaSenha(true);
    try {
      const res = await alterarMinhaSenha(senhaAtual, novaSenha);
      if (res.success) {
        toast.success(res.message);
        setModalMinhaSenhaOpen(false);
        setSenhaAtual('');
        setNovaSenha('');
        setConfirmaNovaSenha('');
      } else {
        toast.error(res.message);
      }
    } finally {
      setLoadingMinhaSenha(false);
    }
  };

  return (
    <div className="h-dvh max-h-dvh overflow-hidden bg-slate-50 text-slate-800 flex flex-col md:flex-row antialiased selection:bg-blue-600 selection:text-white relative">
      {/* Mobile Header */}
      <header className="shrink-0 md:hidden flex items-center justify-between p-3.5 bg-white border-b border-slate-200 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center font-bold text-white shadow-2xs">
            <Tv className="w-4 h-4 text-blue-400" />
          </div>
          <div>
            <h1 className="text-xs font-bold text-slate-900 tracking-tight">TV Telecom Cobrança</h1>
            <p className="text-[10px] text-slate-500 font-medium">
              Painel Operacional
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              const url = window.location.origin || 'https://ais-dev-aqxcrjbkoavsfae2lfsqkl-27466048964.us-east1.run.app';
              navigator.clipboard.writeText(url);
              toast.success('Link de acesso copiado!');
            }}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 transition-colors shadow-2xs cursor-pointer"
            title="Copiar link de acesso ao sistema"
          >
            <Share2 className="w-3.5 h-3.5 text-blue-600" />
            <span className="hidden sm:inline">Copiar Link</span>
          </button>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors shadow-2xs cursor-pointer"
            title="Sair do sistema"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-600" />
            <span>Sair</span>
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:text-slate-900 cursor-pointer"
            aria-label="Abrir menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 h-full w-64 shrink-0 bg-[#0B132B] border-r border-[#1B2539] flex flex-col overflow-hidden transition-transform duration-200 text-white shadow-xl ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header (fixo no topo da barra lateral) */}
        <div className="shrink-0 px-4 pt-4 pb-3 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 px-1">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white shadow-xs">
              <Tv className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight leading-none">
                Gestão TV
              </h2>
              <span className="text-[11px] text-slate-400 font-medium">Assinantes &amp; Cobrança</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label="Fechar menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Área rolável da barra lateral com barra de rolagem visível */}
        <div className="flex-1 min-h-0 overflow-y-scroll sidebar-scrollbar overscroll-contain p-4 pt-3 flex flex-col">
          {/* Navigation Items */}
          <nav className="space-y-1 shrink-0 pb-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              if (item.name === 'Mensalidades') {
                return (
                  <div key={item.path} className="space-y-0.5">
                    <NavLink
                      to="/mensalidades?status=a_vencer_e_vencidas"
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-all ${
                        isMainMensalidadesActive
                          ? 'bg-[#1E293B] text-white font-semibold shadow-xs'
                          : isMensalidadesPath
                          ? 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0 opacity-80" />
                        <span>{item.name}</span>
                      </div>
                      <span
                        className="bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono text-[10px] font-bold px-1.5 py-0.2 rounded"
                        title="Total de mensalidades a vencer e vencidas"
                      >
                        {totalAVencerEVencidas}
                      </span>
                    </NavLink>

                    {/* Subitens da coluna do lado esquerdo em Mensalidades: apenas a vencer e vencidas */}
                    <div className="pl-6 pr-1 py-0.5 space-y-0.5">
                      <NavLink
                        to="/mensalidades?status=a_vencer"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-2 py-1 rounded-md text-[11px] transition-colors ${
                          isAVencerActive
                            ? 'text-white font-bold bg-white/10'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                          A Vencer
                        </span>
                        <span className="font-mono text-[10px] text-sky-300 font-semibold">
                          {mensalidadesAVencer}
                        </span>
                      </NavLink>

                      <NavLink
                        to="/mensalidades?status=em_atraso"
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-2 py-1 rounded-md text-[11px] transition-colors ${
                          isVencidasActive
                            ? 'text-white font-bold bg-white/10'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                          Vencidas
                        </span>
                        <span className="font-mono text-[10px] text-rose-300 font-semibold">
                          {mensalidadesVencidas}
                        </span>
                      </NavLink>
                    </div>
                  </div>
                );
              }

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-all ${
                      isActive
                        ? 'bg-[#1E293B] text-white font-semibold shadow-xs'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0 opacity-80" />
                  <span>{item.name}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Footer da Barra Lateral com Perfil e Botão Sair para Todos os Usuários */}
          <div className="shrink-0 pt-3 mt-auto border-t border-slate-800 space-y-2 pb-1">
            <div className="px-2.5 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-white block truncate leading-tight">
                  {currentUser ? currentUser.name : 'Jorge Felipe'}
                </span>
                <span className="text-[10px] text-slate-400 block truncate">
                  {currentUser ? `${currentUser.setor || 'Administração'} • ${currentUser.isMaster ? 'Master' : 'Colaborador'}` : 'Administração'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSenhaAtual('');
                  setNovaSenha('');
                  setConfirmaNovaSenha('');
                  setModalMinhaSenhaOpen(true);
                  setMobileMenuOpen(false);
                }}
                title="Alterar minha senha de acesso"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const url = window.location.origin || 'https://ais-dev-aqxcrjbkoavsfae2lfsqkl-27466048964.us-east1.run.app';
                navigator.clipboard.writeText(url);
                toast.success('Link de acesso copiado com sucesso!');
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-all shadow-xs cursor-pointer"
              title="Copiar link de acesso ao sistema"
            >
              <Share2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Copiar Link de Acesso</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-600 border border-rose-500/30 hover:border-rose-600 text-rose-300 hover:text-white text-xs font-bold transition-all shadow-xs cursor-pointer group"
              title="Encerrar sessão e sair do sistema"
            >
              <LogOut className="w-4 h-4 text-rose-400 group-hover:text-white transition-colors" />
              <span>Sair do Sistema</span>
            </button>

            <div className="text-[10px] text-slate-500 font-mono px-1 text-center">
              v1.0 &bull; America/São_Paulo
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#F8FAFC]">
        {/* Top Header */}
        <header className="hidden md:flex shrink-0 items-center justify-between h-14 px-8 bg-white border-b border-slate-200 shadow-2xs z-30">
          <div>
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block leading-none">
              Painel Operacional
            </span>
            <h2 className="text-sm font-bold text-slate-900 mt-1 leading-none">
              Gestão de Assinantes
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                const url = window.location.origin || 'https://ais-dev-aqxcrjbkoavsfae2lfsqkl-27466048964.us-east1.run.app';
                navigator.clipboard.writeText(url);
                toast.success('Link de acesso copiado com sucesso!');
              }}
              title="Copiar link de acesso ao sistema"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-blue-600" />
              Copiar Link
            </button>

            <button
              onClick={() => {
                setSenhaAtual('');
                setNovaSenha('');
                setConfirmaNovaSenha('');
                setModalMinhaSenhaOpen(true);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-2xs"
            >
              <KeyRound className="w-3.5 h-3.5 text-blue-600" />
              Minha Senha
            </button>

            <div className="text-right pl-1">
              <span className="text-xs font-bold text-slate-900 block leading-tight">
                {currentUser ? `${currentUser.name} - ${currentUser.setor || 'Administração'}` : 'Jorge - Administração'}
              </span>
              <span className="text-[10px] text-slate-400 block leading-tight">
                {currentUser ? currentUser.setor || 'Administração' : 'Administração'}
              </span>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 hover:text-rose-800 transition-colors shadow-2xs cursor-pointer"
              title="Encerrar sessão e sair do sistema"
            >
              <LogOut className="w-4 h-4 text-rose-600" />
              <span>Sair</span>
            </button>
          </div>
        </header>

        {/* Dynamic Route View com barra de rolagem lateral sempre visível em todas as abas */}
        <div
          ref={mainScrollRef}
          data-main-scroll="true"
          className="flex-1 min-h-0 overflow-y-scroll main-scrollbar overscroll-contain"
        >
          <main className="p-4 md:p-8 max-w-7xl w-full mx-auto pb-12">
            <Outlet />
          </main>
        </div>
      </div>

      {/* BLOQUEIO DE TELA POR INATIVIDADE DE 5 MINUTOS */}
      {isLocked && currentUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-sm max-h-[92vh] overflow-y-auto custom-scrollbar my-auto p-6 shadow-2xl text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto text-amber-600 shadow-sm">
              <Lock className="w-8 h-8" />
            </div>

            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                Sessão Bloqueada
              </span>
              <h3 className="text-lg font-black text-slate-900 mt-2">Sem uso por mais de 5 minutos</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Por segurança, confirme sua senha para continuar navegando como{' '}
                <strong className="text-slate-800">{currentUser.name}</strong>.
              </p>
            </div>

            {erroDesbloqueio && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {erroDesbloqueio}
              </div>
            )}

            <form onSubmit={handleDesbloquearSessao} className="space-y-3 pt-1">
              <div>
                <input
                  type="password"
                  required
                  autoFocus
                  value={senhaDesbloqueio}
                  onChange={(e) => setSenhaDesbloqueio(e.target.value)}
                  placeholder="Digite sua senha"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-center text-sm text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={loadingDesbloqueio}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/25 transition-all"
              >
                {loadingDesbloqueio ? 'Desbloqueando...' : 'Desbloquear Acesso'}
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100">
              <button
                onClick={handleLogout}
                className="text-xs text-slate-500 hover:text-rose-600 font-bold transition-colors"
              >
                Trocar de Usuário / Sair
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CADA USUÁRIO PODE ALTERAR SUA PRÓPRIA SENHA */}
      {modalMinhaSenhaOpen && currentUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 pt-5 pb-3 shrink-0">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-blue-600" />
                Alterar Minha Senha de Acesso
              </h3>
              <button onClick={() => setModalMinhaSenhaOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-6 py-4 space-y-4">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-0.5">
                <p className="text-xs font-bold text-slate-800">{currentUser.name}</p>
                <p className="text-[11px] text-slate-500">
                  Login: <strong className="font-mono text-blue-700">{currentUser.telefone || currentUser.email}</strong>
                </p>
              </div>

              <form onSubmit={handleSalvarMinhaSenha} className="space-y-3.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Senha Atual *</label>
                  <input
                    type="password"
                    required
                    value={senhaAtual}
                    onChange={(e) => setSenhaAtual(e.target.value)}
                    placeholder="Digite sua senha atual"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Nova Senha *</label>
                  <input
                    type="password"
                    required
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    placeholder="Mínimo 3 caracteres"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Confirmar Nova Senha *</label>
                  <input
                    type="password"
                    required
                    value={confirmaNovaSenha}
                    onChange={(e) => setConfirmaNovaSenha(e.target.value)}
                    placeholder="Repita a nova senha"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-semibold"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalMinhaSenhaOpen(false)}
                    className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={loadingMinhaSenha}
                    className="px-5 py-2 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm cursor-pointer"
                  >
                    {loadingMinhaSenha ? 'Salvando...' : 'Salvar Nova Senha'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
