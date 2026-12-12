import React, { useState } from 'react';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { User, UserRole, UserSetor } from '@/types';
import {
  UserCheck,
  Plus,
  Shield,
  CheckCircle,
  XCircle,
  X,
  Edit2,
  Trash2,
  KeyRound,
  Lock,
  Phone,
  Crown,
  Briefcase,
  Building2,
  DollarSign,
  AlertTriangle,
  Eye,
  EyeOff,
  ShieldAlert,
  Copy,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { useScrollLock } from '@/utils/scrollLock';

export default function Usuarios() {
  const {
    usuarios,
    addUsuario,
    updateUsuario,
    alterarSenhaUsuario,
    deleteUsuario,
    toggleUsuarioAtivo,
    limparDadosClientes,
  } = useData();
  const { user: currentUser, isMaster } = useAuth();

  const [busca, setBusca] = useState('');
  const [filtroSetor, setFiltroSetor] = useState<string>('todos');
  const [mostrarSenhas, setMostrarSenhas] = useState(true);

  const [modalNovoOpen, setModalNovoOpen] = useState(false);
  const [modalSenhaOpen, setModalSenhaOpen] = useState<User | null>(null);
  const [modalEditarOpen, setModalEditarOpen] = useState<User | null>(null);
  const [usuarioParaExcluir, setUsuarioParaExcluir] = useState<User | null>(null);

  // Estados para o fluxo exclusivo do MASTER de zeração do banco de dados (2 popups + senha)
  const [etapaZerar, setEtapaZerar] = useState<0 | 1 | 2 | 3>(0);
  const [senhaMasterConfirmacao, setSenhaMasterConfirmacao] = useState('');
  const [mostrarSenhaMaster, setMostrarSenhaMaster] = useState(false);
  const [erroSenhaMaster, setErroSenhaMaster] = useState('');
  const [loadingZerar, setLoadingZerar] = useState(false);

  useScrollLock(
    Boolean(
      modalNovoOpen ||
        modalSenhaOpen ||
        modalEditarOpen ||
        usuarioParaExcluir ||
        etapaZerar > 0
    )
  );

  // Form states para Novo Usuário
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [setor, setSetor] = useState<UserSetor>('Administrativo');
  const [cargo, setCargo] = useState('Operador de Cobrança & Sinal TV');

  // Form states para Redefinição de Senha
  const [novaSenha, setNovaSenha] = useState('');

  // Form states para Edição
  const [editNome, setEditNome] = useState('');
  const [editTelefone, setEditTelefone] = useState('');
  const [editCpf, setEditCpf] = useState('');
  const [editSetor, setEditSetor] = useState<UserSetor>('Administrativo');
  const [editCargo, setEditCargo] = useState('');

  const openNovoModal = () => {
    setNome('');
    setTelefone('');
    setCpf('');
    setSenha('');
    setSetor('Administrativo');
    setCargo('Operador de Cobrança & Sinal TV');
    setModalNovoOpen(true);
  };

  const openEditarModal = (usr: User) => {
    setModalEditarOpen(usr);
    setEditNome(usr.name);
    setEditTelefone(usr.telefone);
    setEditCpf(usr.cpf);
    setEditSetor(usr.setor || 'Administrativo');
    setEditCargo(usr.cargo);
  };

  const handleSalvarNovo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !telefone.trim() || !cpf.trim() || !senha.trim()) {
      toast.error('Preencha todos os campos obrigatórios (Nome, Telefone, CPF e Senha).');
      return;
    }

    const sucesso = addUsuario({
      name: nome,
      telefone,
      cpf,
      senha,
      setor,
      role: setor === 'Financeiro' ? 'financeiro' : 'operador',
      cargo: cargo.trim() || (setor === 'Financeiro' ? 'Analista Financeiro' : 'Operador Administrativo'),
    });

    if (sucesso) {
      setModalNovoOpen(false);
    }
  };

  const handleSalvarEdicao = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalEditarOpen) return;

    updateUsuario(modalEditarOpen.id, {
      name: editNome,
      telefone: editTelefone,
      cpf: editCpf,
      setor: editSetor,
      role: editSetor === 'Financeiro' ? 'financeiro' : 'operador',
      cargo: editCargo,
    });

    setModalEditarOpen(null);
  };

  const handleConfirmarRedefinicaoSenha = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalSenhaOpen) return;

    if (!novaSenha || novaSenha.trim().length < 3) {
      toast.error('A nova senha deve ter no mínimo 3 caracteres.');
      return;
    }

    const sucesso = alterarSenhaUsuario(modalSenhaOpen.id, novaSenha);
    if (sucesso) {
      setModalSenhaOpen(null);
      setNovaSenha('');
    }
  };

  const handleConfirmarZerarBanco = (e: React.FormEvent) => {
    e.preventDefault();
    setErroSenhaMaster('');

    if (!senhaMasterConfirmacao.trim()) {
      setErroSenhaMaster('Informe a sua senha de Master para prosseguir.');
      return;
    }

    setLoadingZerar(true);
    try {
      const res = limparDadosClientes(senhaMasterConfirmacao);
      if (res.success) {
        setEtapaZerar(0);
        setSenhaMasterConfirmacao('');
        setErroSenhaMaster('');
      } else {
        setErroSenhaMaster(res.message || 'Senha do Master incorreta.');
      }
    } catch {
      setErroSenhaMaster('Erro ao processar zeração. Verifique a senha digitada.');
    } finally {
      setLoadingZerar(false);
    }
  };

  const usuariosFiltrados = usuarios.filter((u) => {
    const matchBusca =
      u.name.toLowerCase().includes(busca.toLowerCase()) ||
      u.telefone.includes(busca) ||
      u.cpf.includes(busca);

    if (filtroSetor === 'todos') return matchBusca;
    return matchBusca && u.setor === filtroSetor;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <UserCheck className="w-6 h-6 text-blue-600" />
            Gestão de Usuários &amp; Setores
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Área exclusiva do Administrador Master para cadastro por setor (Administrativo ou Financeiro).
          </p>
        </div>

        <button
          onClick={openNovoModal}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm shadow-blue-500/25 transition-all"
        >
          <Plus className="w-4 h-4" />
          + Novo Colaborador
        </button>
      </div>

      {/* Explanatory Banner */}
      <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 text-blue-950 text-xs flex items-center gap-3 shadow-2xs">
        <Shield className="w-5 h-5 text-blue-700 shrink-0" />
        <div>
          <p className="font-extrabold text-blue-900">Operação Integrada: Administrativo, Financeiro &amp; Master</p>
          <p className="text-blue-800 text-[11px] mt-0.5 leading-relaxed">
            Todos os setores executam o mesmo serviço na empresa (gestão de assinantes, cobrança de TV e sinais). O <strong>Master</strong> diferencia-se pelo <strong>anonimato total na auditoria (sem rastros)</strong> e pelo <strong>poder exclusivo de redefinir senhas de qualquer usuário</strong>.
          </p>
        </div>
      </div>

      {/* Master Profile Card */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center text-yellow-300">
            <Crown className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base">Jorge Felipe</span>
              <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-yellow-400 text-slate-950">
                MASTER
              </span>
            </div>
            <p className="text-xs text-blue-200 mt-0.5">
              Login: <strong className="text-white font-mono">master</strong> &bull; Senha: <strong className="text-white font-mono">master</strong> &bull; E-mail de Recuperação:{' '}
              <span className="text-blue-100 underline">jorgefelipedesouza@gmail.com</span>
            </p>
          </div>
        </div>

        <div className="text-xs text-blue-200 bg-white/10 px-3.5 py-2 rounded-xl border border-white/10">
          <span className="text-white font-bold block">Controle Total do Master:</span>
          <span className="text-[11px]">Cadastro por setor, redefinição de senhas e modo invisível na auditoria.</span>
        </div>
      </div>

      {/* Card de Compartilhamento do Endereço do Sistema */}
      <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-slate-900 text-sm">Endereço Web de Acesso ao Sistema</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Online
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Envie este link para qualquer colaborador abrir no navegador do celular, tablet ou computador.
          </p>
          <div className="mt-1 font-mono text-xs text-blue-700 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 inline-block font-bold select-all">
            {typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://ais-pre-aqxcrjbkoavsfae2lfsqkl-27466048964.us-east1.run.app'}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const url = window.location.origin || 'https://ais-pre-aqxcrjbkoavsfae2lfsqkl-27466048964.us-east1.run.app';
              navigator.clipboard.writeText(url);
              toast.success('Link de acesso copiado!');
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            Copiar Link
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              typeof window !== 'undefined' && window.location.origin ? window.location.origin : 'https://ais-pre-aqxcrjbkoavsfae2lfsqkl-27466048964.us-east1.run.app'
            )}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            Enviar no WhatsApp
          </a>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'todos', label: 'Todos os Usuários' },
            { id: 'Administrativo', label: 'Setor Administrativo' },
            { id: 'Financeiro', label: 'Setor Financeiro' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFiltroSetor(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                filtroSetor === tab.id
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setMostrarSenhas(!mostrarSenhas)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-700 hover:text-slate-900 border border-slate-200 transition-all shadow-2xs self-start md:self-auto cursor-pointer"
        >
          {mostrarSenhas ? <EyeOff className="w-3.5 h-3.5 text-slate-500" /> : <Eye className="w-3.5 h-3.5 text-slate-500" />}
          {mostrarSenhas ? 'Ocultar Senhas' : 'Ver Senhas Cadastradas'}
        </button>
      </div>

      {/* Team Users Table (Light Theme) */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3.5 px-4 font-bold">Colaborador</th>
                <th className="py-3.5 px-4 font-bold">Login de Acesso</th>
                <th className="py-3.5 px-4 font-bold">Senha de Acesso</th>
                <th className="py-3.5 px-4 font-bold">Telefone</th>
                <th className="py-3.5 px-4 font-bold">CPF</th>
                <th className="py-3.5 px-4 font-bold">Setor</th>
                <th className="py-3.5 px-4 font-bold">Status</th>
                <th className="py-3.5 px-4 font-bold text-right">Ações do Master</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usuariosFiltrados.map((u) => {
                const isCurrent = currentUser && typeof currentUser === 'object' && currentUser.id === u.id;
                const primeiroNomeLogin = u.name.trim().split(/\s+/)[0].toLowerCase();
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span>{u.name}</span>
                        {isCurrent && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                            Você
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-400 font-normal">{u.cargo}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-mono text-xs font-bold text-blue-900 bg-blue-50 px-2.5 py-1 rounded border border-blue-200">
                        {primeiroNomeLogin}
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        {mostrarSenhas ? (
                          <span className="font-mono text-xs font-bold text-amber-950 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                            {u.senha}
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-slate-400">••••••</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(String(u.senha));
                            toast.success(`Senha de ${u.name.trim().split(/\s+/)[0]} copiada!`);
                          }}
                          title="Copiar senha"
                          className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-mono text-xs">{u.telefone}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                      {u.cpf}
                    </td>

                    <td className="py-3.5 px-4">
                      {u.setor === 'Financeiro' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <DollarSign className="w-3 h-3 text-emerald-600" /> Financeiro
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
                          <Briefcase className="w-3 h-3 text-blue-600" /> Administrativo
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {u.active ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          <CheckCircle className="w-3.5 h-3.5" /> Ativo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                          <XCircle className="w-3.5 h-3.5" /> Bloqueado
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {isMaster ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setModalSenhaOpen(u);
                              setNovaSenha('');
                            }}
                            title="Redefinir senha deste usuário"
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-all"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Alterar Senha
                          </button>

                          <button
                            onClick={() => toggleUsuarioAtivo(u.id)}
                            className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1"
                          >
                            {u.active ? 'Bloquear' : 'Ativar'}
                          </button>

                          <button
                            onClick={() => openEditarModal(u)}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                            title="Editar Dados"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setUsuarioParaExcluir(u)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                            title={`Excluir Colaborador ${u.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Sem permissão</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Zona Crítica: Zerar Banco de Dados do Sistema (Exclusivo para o Master) */}
      {isMaster && (
        <div className="p-5 bg-rose-50/70 border-2 border-rose-200 rounded-2xl shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-rose-100 border border-rose-300 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm text-rose-950">
                    Zona de Segurança Máxima &bull; Zerar Banco de Dados do Sistema
                  </h3>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-600 text-white tracking-wide">
                    Poder Exclusivo Master
                  </span>
                </div>
                <p className="text-xs text-rose-800/90 mt-1 leading-relaxed max-w-3xl">
                  Permite resetar e apagar permanentemente todas as informações de clientes, mensalidades, faturas, contratos e ordens técnicas do sistema, deixando o banco zerado como novo. Por segurança, requer <strong>dois alertas obrigatórios de ciência e a sua senha de acesso do Master</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setErroSenhaMaster('');
                setSenhaMasterConfirmacao('');
                setEtapaZerar(1);
              }}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-rose-600/30 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              Zerar Banco de Dados
            </button>
          </div>
        </div>
      )}

      {/* Modal: Cadastro de Novo Usuário com Setor */}
      {modalNovoOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 pt-5 pb-3 shrink-0">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-blue-600" />
                  Cadastrar Novo Usuário
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Escolha o setor de atuação do colaborador.
                </p>
              </div>
              <button onClick={() => setModalNovoOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarNovo} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-3.5">
                {/* Escolha do Setor: Administrativo ou Financeiro */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5">
                    Setor do Usuário *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSetor('Administrativo');
                        setCargo('Operador Administrativo & Sinais TV');
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        setor === 'Administrativo'
                          ? 'bg-blue-50 border-blue-400 text-blue-900 font-bold shadow-2xs'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-blue-600" />
                        <span className="font-extrabold text-xs">Administrativo</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 font-normal">
                        Contratos, clientes, assinaturas e comandos de sinal
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSetor('Financeiro');
                        setCargo('Analista Financeiro & Baixas');
                      }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        setor === 'Financeiro'
                          ? 'bg-emerald-50 border-emerald-400 text-emerald-900 font-bold shadow-2xs'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-emerald-600" />
                        <span className="font-extrabold text-xs">Financeiro</span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 font-normal">
                        Faturas, baixas, PIX, contas e relatórios
                      </p>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Nome Completo *</label>
                  <input
                    type="text"
                    required
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex: Mariana Duarte"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 font-semibold"
                  />
                  <p className="text-[11px] text-blue-700 mt-1 font-semibold">
                    Login de acesso gerado:{' '}
                    <span className="font-mono bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 text-blue-900 font-bold">
                      {nome.trim().split(/\s+/)[0]?.toLowerCase() || 'primeironome'}
                    </span>{' '}
                    (primeiro nome em letras minúsculas)
                  </p>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Telefone / WhatsApp *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={telefone}
                      onChange={(e) => setTelefone(e.target.value)}
                      placeholder="(11) 98888-7777"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">CPF *</label>
                  <input
                    type="text"
                    required
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    placeholder="000.000.000-00"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    Senha Criada para o Novo Usuário *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      placeholder="Mínimo 3 caracteres"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3.5 py-2 text-sm text-slate-900 font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Cargo / Descrição da Função</label>
                  <input
                    type="text"
                    value={cargo}
                    onChange={(e) => setCargo(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 font-medium"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setModalNovoOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-500/25 cursor-pointer"
                >
                  Cadastrar Usuário
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Redefinição de Senha do Usuário pelo Master */}
      {modalSenhaOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 pt-5 pb-3 shrink-0">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-blue-600" />
                Redefinir Senha do Usuário
              </h3>
              <button onClick={() => setModalSenhaOpen(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 text-xs space-y-1">
                <p className="font-bold text-slate-900">{modalSenhaOpen.name}</p>
                <p className="text-slate-600">
                  Login de Acesso:{' '}
                  <strong className="font-mono text-blue-700">
                    {modalSenhaOpen.name.trim().split(/\s+/)[0].toLowerCase()}
                  </strong>
                </p>
                <p className="text-[11px] text-blue-900">
                  Como Master, você define a nova senha que o colaborador utilizará para entrar no sistema.
                </p>
              </div>

              <form onSubmit={handleConfirmarRedefinicaoSenha} className="space-y-4">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Nova Senha para este Usuário *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={novaSenha}
                      onChange={(e) => setNovaSenha(e.target.value)}
                      placeholder="Digite a nova senha do colaborador"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3.5 py-2.5 text-sm text-slate-900 font-semibold"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalSenhaOpen(null)}
                    className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm cursor-pointer"
                  >
                    Atualizar Senha
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edição de Usuário */}
      {modalEditarOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 pt-5 pb-3 shrink-0">
              <h3 className="text-base font-extrabold text-slate-900">Editar Colaborador</h3>
              <button onClick={() => setModalEditarOpen(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarEdicao} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Setor</label>
                  <select
                    value={editSetor}
                    onChange={(e) => setEditSetor(e.target.value as UserSetor)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 font-semibold"
                  >
                    <option value="Administrativo">Administrativo</option>
                    <option value="Financeiro">Financeiro</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Nome Completo</label>
                  <input
                    type="text"
                    required
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Telefone / WhatsApp</label>
                  <input
                    type="text"
                    required
                    value={editTelefone}
                    onChange={(e) => setEditTelefone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">CPF</label>
                  <input
                    type="text"
                    required
                    value={editCpf}
                    onChange={(e) => setEditCpf(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-sm text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Cargo</label>
                  <input
                    type="text"
                    value={editCargo}
                    onChange={(e) => setEditCargo(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => setModalEditarOpen(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm cursor-pointer"
                >
                  Salvar Alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Confirmação de Exclusão de Colaborador */}
      {usuarioParaExcluir && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 pt-5 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Excluir Colaborador
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Confirmação de remoção de acesso
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUsuarioParaExcluir(null)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
              <div className="p-3.5 bg-rose-50 rounded-2xl border border-rose-200 space-y-1.5 text-rose-950">
                <p className="font-semibold text-sm">
                  Tem certeza que deseja excluir o colaborador{' '}
                  <strong className="font-black text-rose-900">{usuarioParaExcluir.name}</strong>?
                </p>
                <div className="text-xs text-rose-800 space-y-0.5 pt-1">
                  <p>
                    &bull; Login de acesso: <strong className="font-mono">{usuarioParaExcluir.name.trim().split(/\s+/)[0].toLowerCase()}</strong>
                  </p>
                  <p>
                    &bull; Telefone: <strong>{usuarioParaExcluir.telefone}</strong>
                  </p>
                  <p>
                    &bull; Setor: <strong>{usuarioParaExcluir.setor || 'Geral'}</strong>
                  </p>
                </div>
              </div>

              <p className="text-slate-500 text-xs leading-relaxed">
                Esta ação removerá o colaborador da lista e revogará seu acesso ao sistema. O histórico e operações anteriores continuarão preservados.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
              <button
                type="button"
                onClick={() => setUsuarioParaExcluir(null)}
                className="px-4 py-2 rounded-xl text-slate-600 bg-slate-100 hover:bg-slate-200 font-bold transition-colors cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteUsuario(usuarioParaExcluir.id);
                  setUsuarioParaExcluir(null);
                }}
                className="px-5 py-2 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-sm transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Sim, Excluir Colaborador</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* POPUP 1: Alerta de Exclusão Total e Irreversibilidade     */}
      {/* ========================================================= */}
      {etapaZerar === 1 && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-rose-200 rounded-3xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-rose-100 px-6 pt-5 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black text-rose-600 uppercase tracking-widest block">
                    Alerta de Segurança 1 de 2 &bull; Irreversibilidade
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Apagar Todos os Dados do Sistema
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setEtapaZerar(0)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-5">
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 space-y-2.5">
                <div className="flex items-center gap-2 font-black text-rose-900 text-sm">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  ATENÇÃO: AÇÃO 100% IRREVERSÍVEL!
                </div>
                <p className="text-xs leading-relaxed text-rose-900/90">
                  Esta operação irá apagar permanentemente do banco de dados <strong>todos os clientes</strong>, mensalidades, faturas, contratos, serviços técnicos e históricos do sistema.
                </p>
                <div className="p-2.5 rounded-xl bg-rose-100/80 text-[11px] font-bold text-rose-900 border border-rose-200">
                  ⚠️ Uma vez executada, esta ação não pode ser desfeita e nenhum dado poderá ser recuperado.
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed font-medium">
                Caso deseje manter um histórico para auditoria, recomendamos fazer o <strong>Backup JSON</strong> no menu lateral antes de prosseguir.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
              <button
                type="button"
                onClick={() => setEtapaZerar(0)}
                className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancelar Operação
              </button>
              <button
                type="button"
                onClick={() => setEtapaZerar(2)}
                className="px-5 py-2.5 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-sm shadow-rose-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Compreendo e Quero Continuar</span>
                <span className="text-xs opacity-75">&rarr;</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* POPUP 2: Confirmação de Ciência e Certeza da Ação         */}
      {/* ========================================================= */}
      {etapaZerar === 2 && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border border-amber-300 rounded-3xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-amber-100 px-6 pt-5 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <span className="text-[10px] font-black text-amber-700 uppercase tracking-widest block">
                    Alerta de Segurança 2 de 2 &bull; Ciência e Certeza
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Você tem Plena Ciência e Certeza?
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setEtapaZerar(0)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-5">
              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950 space-y-2">
                <p className="font-extrabold text-xs text-amber-900">
                  Por favor, confirme se você tem ciência completa:
                </p>
                <p className="text-xs leading-relaxed text-amber-900/90">
                  Você confirma que tem <strong>plena ciência, consciência e absoluta certeza</strong> de que deseja apagar todos os registros do sistema para deixá-lo novo?
                </p>
                <ul className="list-disc list-inside space-y-1 text-[11px] text-amber-800/90 pt-1 font-medium">
                  <li>A lista de assinantes será zerada;</li>
                  <li>Todas as cobranças e histórico financeiro serão apagados;</li>
                  <li>Os relatórios de inadimplência e serviços voltarão ao início.</li>
                </ul>
              </div>

              <p className="text-xs text-slate-500 font-medium">
                Ao avançar, o sistema exigirá a sua <strong>senha de acesso de Master</strong> para autenticar a exclusão.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
              <button
                type="button"
                onClick={() => setEtapaZerar(0)}
                className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Desistir e Manter Dados
              </button>
              <button
                type="button"
                onClick={() => {
                  setErroSenhaMaster('');
                  setSenhaMasterConfirmacao('');
                  setEtapaZerar(3);
                }}
                className="px-5 py-2.5 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-sm shadow-rose-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>Sim, Tenho Certeza e Desejo Prosseguir</span>
                <span className="text-xs opacity-75">&rarr;</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* POPUP 3: Confirmação Obrigatória com Senha do MASTER     */}
      {/* ========================================================= */}
      {etapaZerar === 3 && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="bg-white border-2 border-rose-400 rounded-3xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden my-auto text-xs shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 pt-5 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-yellow-400 flex items-center justify-center">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black text-rose-600 uppercase tracking-widest block">
                    Validação Master &bull; Senha de Acesso
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Confirme com a Senha do Master
                  </h3>
                </div>
              </div>
              <button
                onClick={() => {
                  setEtapaZerar(0);
                  setSenhaMasterConfirmacao('');
                  setErroSenhaMaster('');
                }}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmarZerarBanco} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-4">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed text-[11px]">
                  Para executar a zeração permanente do sistema, informe a <strong>sua senha de acesso do Master</strong> abaixo:
                </div>

                <div>
                  <label className="block text-slate-800 font-bold mb-1.5">
                    Senha do Master *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={mostrarSenhaMaster ? 'text' : 'password'}
                      required
                      autoFocus
                      value={senhaMasterConfirmacao}
                      onChange={(e) => {
                        setSenhaMasterConfirmacao(e.target.value);
                        setErroSenhaMaster('');
                      }}
                      placeholder="Digite sua senha de acesso..."
                      className="w-full bg-slate-50 border border-slate-300 focus:border-rose-500 rounded-xl pl-9 pr-10 py-2.5 text-sm text-slate-900 font-semibold focus:outline-none focus:ring-1 focus:ring-rose-500 shadow-2xs"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarSenhaMaster(!mostrarSenhaMaster)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {mostrarSenhaMaster ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {erroSenhaMaster && (
                    <p className="text-rose-600 text-[11px] font-bold mt-1.5 flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {erroSenhaMaster}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-white shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEtapaZerar(0);
                    setSenhaMasterConfirmacao('');
                    setErroSenhaMaster('');
                  }}
                  className="px-4 py-2.5 rounded-xl font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loadingZerar}
                  className="px-5 py-2.5 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 shadow-sm shadow-rose-600/30 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  {loadingZerar ? 'Zerando...' : 'Confirmar e Zerar Sistema'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
