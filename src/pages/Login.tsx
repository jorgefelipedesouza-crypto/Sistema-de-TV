import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import {
  Tv,
  Lock,
  User as UserIcon,
  ArrowRight,
  Shield,
  Mail,
  AlertCircle,
  X,
  Zap,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';

export default function Login() {
  // Campos em branco por padrão para qualquer usuário que acessar
  const [identificador, setIdentificador] = useState('');
  const [senha, setSenha] = useState('');
  const [loading, setLoading] = useState(false);
  const [erroLogin, setErroLogin] = useState('');

  // Estados do Modal de Recuperação de Senha por E-mail
  const [modalRecuperacaoOpen, setModalRecuperacaoOpen] = useState(false);
  const [emailRecuperacao, setEmailRecuperacao] = useState('');
  const [etapaRecuperacao, setEtapaRecuperacao] = useState<'solicitar' | 'validar'>('solicitar');
  const [codigoDigitado, setCodigoDigitado] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [codigoExibidoSimulado, setCodigoExibidoSimulado] = useState('');
  const [loadingRecuperacao, setLoadingRecuperacao] = useState(false);

  useScrollLock(modalRecuperacaoOpen);

  const { login, loginRapido, solicitarCodigoRecuperacaoMaster, redefinirSenhaMasterComCodigo } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroLogin('');
    setLoading(true);

    try {
      const res = await login(identificador, senha);
      if (res.success) {
        toast.success('Autenticação realizada com sucesso!');
        navigate('/');
      } else {
        setErroLogin(res.message || 'Credenciais inválidas.');
        toast.error(res.message || 'Credenciais inválidas.');
      }
    } catch {
      setErroLogin('Erro inesperado no login.');
    } finally {
      setLoading(false);
    }
  };

  const handleSolicitarCodigo = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingRecuperacao(true);
    try {
      const res = await solicitarCodigoRecuperacaoMaster(emailRecuperacao);
      if (res.success) {
        setEtapaRecuperacao('validar');
        setCodigoExibidoSimulado(res.codigoSimulado || '');
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    } finally {
      setLoadingRecuperacao(false);
    }
  };

  const handleRedefinirSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingRecuperacao(true);
    try {
      const res = await redefinirSenhaMasterComCodigo(codigoDigitado, novaSenha);
      if (res.success) {
        toast.success(res.message);
        setModalRecuperacaoOpen(false);
        setEtapaRecuperacao('solicitar');
        setSenha(novaSenha);
      } else {
        toast.error(res.message);
      }
    } finally {
      setLoadingRecuperacao(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 selection:bg-blue-600 selection:text-white relative">
      <div className="w-full max-w-md relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#0B132B] text-white shadow-md shadow-slate-900/10 mb-3">
            <Tv className="w-6 h-6 text-blue-400" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            TV Telecom &amp; Assinaturas
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Sistema de Gestão &amp; Cobrança de Assinantes
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-xl space-y-4">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-slate-700" />
              <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Acesso ao Sistema</span>
            </div>
          </div>

          {erroLogin && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{erroLogin}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Login / Usuário
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={identificador}
                  onChange={(e) => setIdentificador(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900 font-medium"
                  placeholder="Primeiro nome em minúsculo (ex: mariana)"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Colaboradores: digite seu primeiro nome em letras minúsculas.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">Senha de Acesso</label>
                <button
                  type="button"
                  onClick={() => {
                    setModalRecuperacaoOpen(true);
                    setEtapaRecuperacao('solicitar');
                    setEmailRecuperacao('');
                  }}
                  className="text-xs text-blue-600 hover:text-blue-800 font-medium hover:underline cursor-pointer"
                >
                  Esqueceu sua senha?
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg pl-10 pr-4 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:border-slate-900 font-medium"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#0B132B] hover:bg-slate-900 text-white font-semibold text-xs transition-colors shadow-2xs active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                'Validando credenciais...'
              ) : (
                <>
                  Entrar no Sistema <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Seção de Acesso Rápido para Colaborador */}
          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                Acesso Rápido
              </span>
              <span className="text-[10px] text-purple-700 bg-purple-50 font-bold px-2 py-0.5 rounded-full border border-purple-200">
                1-Clique
              </span>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setIdentificador('yasmin');
                setSenha('123');
                setErroLogin('');
                setLoading(true);
                try {
                  const res = await loginRapido('yasmin');
                  if (res.success) {
                    toast.success('Bem-vinda, Yasmin!', {
                      description: 'Autenticação realizada com sucesso (Operadora de Cobrança).',
                    });
                    navigate('/');
                  } else {
                    setErroLogin(res.message || 'Erro ao autenticar como Yasmin.');
                    toast.error(res.message || 'Erro ao autenticar como Yasmin.');
                  }
                } catch {
                  setErroLogin('Erro inesperado no acesso rápido.');
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full group flex items-center justify-between p-3 rounded-2xl bg-gradient-to-r from-purple-50 via-purple-50/80 to-indigo-50/60 hover:from-purple-100 hover:to-indigo-100 border border-purple-200/90 hover:border-purple-300 transition-all text-left cursor-pointer shadow-xs hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center font-black text-sm shadow-sm group-hover:scale-105 transition-transform">
                  Y
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <strong className="text-xs font-black text-slate-900 group-hover:text-purple-900 transition-colors">
                      Yasmin
                    </strong>
                    <span className="px-1.5 py-0.2 rounded-md bg-purple-100 text-purple-800 font-bold text-[10px]">
                      Operadora
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 group-hover:text-purple-700 font-medium">
                    Operadora de Cobrança &amp; Atendimento
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 text-white text-xs font-bold shadow-xs group-hover:bg-purple-700 transition-all">
                <span>Entrar</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Modal de Recuperação de Senha por E-mail */}
      {modalRecuperacaoOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 pt-5 pb-3 shrink-0">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-blue-600" />
                Recuperação de Senha
              </h3>
              <button onClick={() => setModalRecuperacaoOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">

            {etapaRecuperacao === 'solicitar' ? (
              <form onSubmit={handleSolicitarCodigo} className="space-y-4">
                <p className="text-slate-600 leading-relaxed">
                  Informe o e-mail cadastrado do administrador para receber o código de segurança e redefinir o acesso.
                </p>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">E-mail Cadastrado</label>
                  <input
                    type="email"
                    required
                    value={emailRecuperacao}
                    onChange={(e) => setEmailRecuperacao(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 font-semibold"
                    placeholder="seuemail@exemplo.com"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalRecuperacaoOpen(false)}
                    className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 font-bold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={loadingRecuperacao}
                    className="px-5 py-2 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm"
                  >
                    {loadingRecuperacao ? 'Enviando...' : 'Enviar Código'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleRedefinirSenha} className="space-y-4">
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-1">
                  <p className="text-blue-900 font-bold">Código enviado!</p>
                  <p className="text-slate-600 text-[11px]">
                    Verifique sua caixa de entrada no e-mail <strong>{emailRecuperacao}</strong>.
                  </p>
                  {codigoExibidoSimulado && (
                    <div className="mt-2 pt-2 border-t border-blue-200 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Código de verificação:</span>
                      <span className="font-mono font-black text-blue-700 text-sm tracking-widest bg-white px-2 py-0.5 rounded border border-blue-300">
                        {codigoExibidoSimulado}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Código de 6 Dígitos</label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={codigoDigitado}
                    onChange={(e) => setCodigoDigitado(e.target.value)}
                    placeholder="Ex: 749201"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 font-mono font-bold tracking-widest text-center"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Nova Senha</label>
                  <input
                    type="password"
                    required
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    placeholder="Digite sua nova senha"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 font-semibold"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEtapaRecuperacao('solicitar')}
                    className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 font-bold"
                  >
                    Voltar
                  </button>
                  <button
                    type="submit"
                    disabled={loadingRecuperacao}
                    className="px-5 py-2 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm"
                  >
                    {loadingRecuperacao ? 'Salvando...' : 'Salvar Nova Senha'}
                  </button>
                </div>
              </form>
            )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
