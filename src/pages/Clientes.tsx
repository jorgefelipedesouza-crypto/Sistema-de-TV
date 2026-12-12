import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '@/context/DataContext';
import { Cliente, StatusSinalTV } from '@/types';
import {
  Search,
  Plus,
  Download,
  X,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  Home,
  User,
  ShieldAlert,
  ArrowRight,
  Clock,
  Check,
  Trash2,
} from 'lucide-react';
import { toast } from '@/components/ui/sonner';
import { obterDiasAtrasoCliente } from '@/utils/mensalidadeUtils';
import {
  formatarTitleCase,
  removerAcentos,
  validarNomeSobrenome,
  formatarMascaraTelefone,
  validarTelefoneCompleto,
  validarEmail,
  calcularMesesRetroativos,
  MesRetroativoItem,
  nomesIguais,
  enderecosIguais,
  telefonesIguais,
  emailsIguais,
  gerarNumeroContrato,
} from '@/utils/clienteValidation';
import ModalConfirmarInstalacao, { DadosConfirmacaoInstalacao } from '@/components/ModalConfirmarInstalacao';
import ModalRuasCorumba from '@/components/ModalRuasCorumba';
import {
  BLOCOS_CORUMBA,
  BlocoCorumba,
  buscarRuaCorumba,
  isBlocoCorumba,
  sugerirRuasCorumba,
} from '@/utils/corumbaRuas';
import { useScrollLock } from '@/utils/scrollLock';

const OPCOES_BLOCOS = [
  'HAIVA',
  'B AMARAL',
  'PAPELANDIA',
  'JD CACHOEIRA',
  'ADRIANOPOLIS',
  'CORUMBA 1',
  'CORUMBA 2',
  'CORUMBA 3',
  'CORUMBA 4',
  'CORUMBA 5',
  'CORUMBA 6',
  'CORUMBA 7',
];

export default function Clientes() {
  const {
    clientes,
    mensalidades,
    addCliente,
    addClienteComFaturas,
    updateCliente,
    deleteCliente,
    addServicoComissao,
    servicosComissao,
    usuarios,
    ruasCorumba,
    cadastrarRuaCorumba,
  } = useData();
  const navigate = useNavigate();

  const [busca, setBusca] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<string>('todos');
  const [modalOpen, setModalOpen] = useState(false);
  const [clienteEditando, setClienteEditando] = useState<Cliente | null>(null);
  const [clienteParaExcluir, setClienteParaExcluir] = useState<Cliente | null>(null);

  // Form states para o modal "Nova instalação"
  const [nome, setNome] = useState('');
  const [cpf, setCpf] = useState('');
  const [bloco, setBloco] = useState('');
  const [telefone, setTelefone] = useState('');
  const [email, setEmail] = useState('');

  // Endereço (Cidade sempre Nova Iguacu, UF sempre RJ, Bairro sempre o bloco)
  const [logradouro, setLogradouro] = useState('');
  const [numero, setNumero] = useState('');
  const [complemento, setComplemento] = useState('');
  const [bairro, setBairro] = useState('');
  const [cidade, setCidade] = useState('Nova Iguacu');
  const [uf, setUf] = useState('RJ');
  const [cep, setCep] = useState('');

  // Plano (Sempre Mensal)
  const [plano, setPlano] = useState('Mensal');
  const [valorMensal, setValorMensal] = useState('0');
  const [diaVencimento, setDiaVencimento] = useState('10');
  const [dataInstalacao, setDataInstalacao] = useState(new Date().toISOString().split('T')[0]);
  const [observacoes, setObservacoes] = useState('');
  const [numeroContratoForm, setNumeroContratoForm] = useState('');

  // Estados de Controle de Duplicidade
  const [duplicidadeModal, setDuplicidadeModal] = useState<{
    tipo: 'nome' | 'endereco' | 'telefone' | 'email';
    cliente: Cliente;
    titulo: string;
    descricao: string;
  } | null>(null);
  const [duplicidadeNomeConfirmada, setDuplicidadeNomeConfirmada] = useState(false);
  const [duplicidadeTelefoneConfirmada, setDuplicidadeTelefoneConfirmada] = useState(false);
  const [duplicidadeEmailConfirmada, setDuplicidadeEmailConfirmada] = useState(false);
  const [duplicidadeEnderecoConfirmada, setDuplicidadeEnderecoConfirmada] = useState(false);
  const [complementoObrigatorio, setComplementoObrigatorio] = useState(false);

  // Estados de Pagamento Retroativo
  const [modalRetroativoOpen, setModalRetroativoOpen] = useState(false);
  const [mesesRetroativos, setMesesRetroativos] = useState<MesRetroativoItem[]>([]);
  const [payloadClientePendente, setPayloadClientePendente] = useState<any | null>(null);

  // Estados de Confirmação de Instalação (Taxa e Técnico Instalador)
  const [modalConfirmarInstalacaoOpen, setModalConfirmarInstalacaoOpen] = useState(false);
  const [dadosInstalacaoPendente, setDadosInstalacaoPendente] = useState<any | null>(null);

  // Estados de preenchimento automático de Bloco (exclusivo para Corumbá 1 a 7) e cadastro de nova rua
  const [blocoAutoPreenchido, setBlocoAutoPreenchido] = useState(false);
  const [sugestoesRuasAbertas, setSugestoesRuasAbertas] = useState(false);
  const [cadastroNovaRuaAberto, setCadastroNovaRuaAberto] = useState(false);
  const [novaRuaNome, setNovaRuaNome] = useState('');
  const [novaRuaBloco, setNovaRuaBloco] = useState<BlocoCorumba>('CORUMBA 1');
  const [modalRuasCorumbaOpen, setModalRuasCorumbaOpen] = useState(false);

  // Trava rolagem do fundo quando qualquer modal estiver aberto
  useScrollLock(
    Boolean(
      modalOpen ||
      modalConfirmarInstalacaoOpen ||
      duplicidadeModal ||
      modalRetroativoOpen ||
      clienteParaExcluir ||
      modalRuasCorumbaOpen
    )
  );

  const openNovaInstalacao = (cliente?: Cliente) => {
    // Reseta flags de controle
    setDuplicidadeModal(null);
    setDuplicidadeNomeConfirmada(false);
    setDuplicidadeTelefoneConfirmada(false);
    setDuplicidadeEmailConfirmada(false);
    setDuplicidadeEnderecoConfirmada(false);
    setComplementoObrigatorio(false);
    setModalRetroativoOpen(false);
    setMesesRetroativos([]);
    setPayloadClientePendente(null);
    setModalConfirmarInstalacaoOpen(false);
    setDadosInstalacaoPendente(null);
    setBlocoAutoPreenchido(false);
    setSugestoesRuasAbertas(false);
    setCadastroNovaRuaAberto(false);
    setNovaRuaNome('');
    setNovaRuaBloco('CORUMBA 1');

    if (cliente) {
      setClienteEditando(cliente);
      setNumeroContratoForm(cliente.numeroContrato || '');
      setNome(cliente.nome || '');
      setCpf(cliente.documento || '');
      setBloco(cliente.bloco || 'HAIVA');
      setTelefone(formatarMascaraTelefone(cliente.telefone || ''));
      setEmail(cliente.email || '');

      setLogradouro(cliente.logradouro || cliente.endereco || '');
      setNumero(cliente.numero || '');
      setComplemento(cliente.complemento || '');
      setBairro(cliente.bairro || cliente.bloco || 'HAIVA');
      setCidade('Nova Iguacu');
      setUf('RJ');
      setCep(cliente.cep || '');

      setPlano('Mensal');
      setValorMensal(cliente.valorMensalidadePlano ? cliente.valorMensalidadePlano.toString() : '0');
      setDiaVencimento(cliente.diaVencimento ? cliente.diaVencimento.toString() : '10');
      setDataInstalacao(cliente.dataInstalacao || new Date().toISOString().split('T')[0]);
      setObservacoes(cliente.observacoes || '');
    } else {
      setClienteEditando(null);
      // Gera número de contrato aleatório seguindo o padrão numérico que inicia em 01
      setNumeroContratoForm(gerarNumeroContrato(clientes));
      setNome('');
      setCpf('');
      setBloco('');
      setTelefone('');
      setEmail('');

      setLogradouro('');
      setNumero('');
      setComplemento('');
      setBairro('');
      setCidade('Nova Iguacu');
      setUf('RJ');
      setCep('');

      setPlano('Mensal');
      setValorMensal('0');
      setDiaVencimento('10');
      setDataInstalacao(new Date().toISOString().split('T')[0]);
      setObservacoes('');
    }
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setClienteEditando(null);
    setDuplicidadeModal(null);
    setDuplicidadeNomeConfirmada(false);
    setDuplicidadeTelefoneConfirmada(false);
    setDuplicidadeEmailConfirmada(false);
    setDuplicidadeEnderecoConfirmada(false);
    setComplementoObrigatorio(false);
    setModalRetroativoOpen(false);
    setModalConfirmarInstalacaoOpen(false);
    setDadosInstalacaoPendente(null);
    setBlocoAutoPreenchido(false);
    setSugestoesRuasAbertas(false);
    setCadastroNovaRuaAberto(false);
  };

  // Quando o bloco muda, o bairro é automaticamente o mesmo que o bloco
  const handleBlocoChange = (novoBloco: string) => {
    setBloco(novoBloco);
    setBlocoAutoPreenchido(false);
    if (novoBloco) {
      setBairro(formatarTitleCase(novoBloco));
    } else {
      setBairro('');
    }
    if (novoBloco && !isBlocoCorumba(novoBloco)) {
      setSugestoesRuasAbertas(false);
      setCadastroNovaRuaAberto(false);
    }
  };

  // Preenchimento automático do Bloco apenas para ruas do Corumbá (1 a 7)
  const handleLogradouroChange = (novoLogradouro: string) => {
    setLogradouro(novoLogradouro);

    // Se o usuário selecionou manualmente outro bloco que não seja Corumbá, mantém preenchimento manual
    const blocoManualNaoCorumba = Boolean(bloco && !isBlocoCorumba(bloco) && !blocoAutoPreenchido);
    if (blocoManualNaoCorumba) {
      return;
    }

    setSugestoesRuasAbertas(true);
    const match = buscarRuaCorumba(novoLogradouro, ruasCorumba);
    if (match) {
      setBloco(match.bloco);
      setBairro(formatarTitleCase(match.bloco));
      setBlocoAutoPreenchido(true);
      setCadastroNovaRuaAberto(false);
    } else if (blocoAutoPreenchido) {
      setBloco('');
      setBairro('');
      setBlocoAutoPreenchido(false);
    }
  };

  const handleSelecionarRuaCorumba = (ruaNome: string, blocoCorumba: BlocoCorumba) => {
    setLogradouro(ruaNome);
    setBloco(blocoCorumba);
    setBairro(formatarTitleCase(blocoCorumba));
    setBlocoAutoPreenchido(true);
    setSugestoesRuasAbertas(false);
    setCadastroNovaRuaAberto(false);
  };

  const handleSalvarNovaRuaInline = () => {
    const res = cadastrarRuaCorumba(novaRuaNome || logradouro, novaRuaBloco);
    if (!res.success) {
      toast.error(res.message);
      if (res.item) {
        handleSelecionarRuaCorumba(res.item.rua, res.item.bloco);
      }
      return;
    }
    if (res.item) {
      handleSelecionarRuaCorumba(res.item.rua, res.item.bloco);
    }
    setCadastroNovaRuaAberto(false);
  };

  const handleSalvar = (e: React.FormEvent) => {
    e.preventDefault();
    executarValidacaoESalvar({
      ignorarNome: duplicidadeNomeConfirmada,
      ignorarTelefone: duplicidadeTelefoneConfirmada,
      ignorarEmail: duplicidadeEmailConfirmada,
      ignorarEndereco: duplicidadeEnderecoConfirmada,
    });
  };

  const executarValidacaoESalvar = (permissoes: {
    ignorarNome: boolean;
    ignorarTelefone: boolean;
    ignorarEmail: boolean;
    ignorarEndereco: boolean;
  }) => {
    // 1. REGRA: Nome completo (no mínimo nome e sobrenome)
    if (!validarNomeSobrenome(nome)) {
      toast.error('Informe no mínimo nome e sobrenome (não é aceito apenas um nome) *');
      return;
    }

    // 2. REGRA: Email é obrigatório e válido
    if (!email.trim() || !validarEmail(email)) {
      toast.error('Informe um endereço de e-mail válido (obrigatório) *');
      return;
    }

    // 3. REGRA: Telefone obrigatório e formatado no padrão (xx) xxxxx-xxxx
    if (!validarTelefoneCompleto(telefone)) {
      toast.error('Informe o telefone completo com DDD no formato (xx) xxxxx-xxxx *');
      return;
    }

    // 4. REGRA: Bloco obrigatório
    if (!bloco.trim()) {
      toast.error('Selecione o Bloco *');
      return;
    }

    // 5. REGRA: Logradouro e Número obrigatórios
    if (!logradouro.trim()) {
      toast.error('Informe o Logradouro *');
      return;
    }
    if (!numero.trim()) {
      toast.error('Informe o Número *');
      return;
    }

    // 6. REGRA: Se a duplicidade de endereço foi acionada, o complemento se torna obrigatório
    if (complementoObrigatorio && !complemento.trim()) {
      toast.error('Como já existe instalação neste endereço, o Complemento é obrigatório (ex: Casa 2, Apto 101, Fundos) *');
      return;
    }

    const valorNum = parseFloat(valorMensal);
    if (isNaN(valorNum) || valorNum <= 0) {
      toast.error('Informe o Valor mensal (R$) válido *');
      return;
    }

    const diaVencNum = parseInt(diaVencimento);
    if (isNaN(diaVencNum) || diaVencNum < 1 || diaVencNum > 31) {
      toast.error('Informe um Dia de vencimento válido (entre 1 e 31) *');
      return;
    }

    if (!dataInstalacao.trim()) {
      toast.error('Informe a Data de instalação *');
      return;
    }

    // =========================================================================
    // PADRONIZAÇÃO DE SALVAMENTO:
    // Primeira letra maiúscula e o resto minúsculo (Title Case) para TODOS os campos
    // Sem acentos em nenhum nome do sistema
    // =========================================================================
    const nomePadronizado = formatarTitleCase(nome);
    const logradouroPadronizado = formatarTitleCase(logradouro);
    const numeroPadronizado = numero.trim();
    const complementoPadronizado = complemento.trim() ? formatarTitleCase(complemento) : '';
    const blocoPadronizado = bloco.trim();
    const bairroPadronizado = formatarTitleCase(bloco); // Bairro sempre o mesmo que o bloco
    const cidadePadronizada = 'Nova Iguacu'; // Fixo e sem acentos
    const ufPadronizada = 'RJ'; // Fixo
    const planoPadronizado = 'Mensal'; // Fixo
    const telefonePadronizado = formatarMascaraTelefone(telefone);
    const emailPadronizado = email.trim().toLowerCase();
    const observacoesPadronizada = observacoes.trim();

    const enderecoCompleto = `${logradouroPadronizado}, ${numeroPadronizado}${
      complementoPadronizado ? ' - ' + complementoPadronizado : ''
    } - Bloco ${blocoPadronizado} - ${bairroPadronizado}`;

    const cpfLimpo = cpf.trim();
    const tipoDoc = cpfLimpo.length > 14 ? 'CNPJ' : 'CPF';

    // =========================================================================
    // VERIFICAÇÕES DE DUPLICIDADE (apenas ao cadastrar novo ou alterar)
    // =========================================================================

    // 1. DUPLICIDADE POR NOME
    if (!permissoes.ignorarNome) {
      const clienteMesmoNome = clientes.find(
        (c) => c.id !== clienteEditando?.id && nomesIguais(c.nome, nomePadronizado)
      );
      if (clienteMesmoNome) {
        setDuplicidadeModal({
          tipo: 'nome',
          cliente: clienteMesmoNome,
          titulo: 'Duplicidade de Nome: Assinante Já Cadastrado',
          descricao: `Identificamos que já existe um assinante cadastrado com o nome "${clienteMesmoNome.nome}". O cadastro foi temporariamente bloqueado para verificação. Confira os dados cadastrados abaixo e clique em "Continuar" para permitir o cadastro.`,
        });
        return;
      }
    }

    // 2. DUPLICIDADE POR TELEFONE
    if (!permissoes.ignorarTelefone) {
      const clienteMesmoTelefone = clientes.find(
        (c) => c.id !== clienteEditando?.id && telefonesIguais(c.telefone, telefonePadronizado)
      );
      if (clienteMesmoTelefone) {
        setDuplicidadeModal({
          tipo: 'telefone',
          cliente: clienteMesmoTelefone,
          titulo: 'Duplicidade de Telefone: Número Já Pertence a Outro Cliente',
          descricao: `O número de telefone ${telefonePadronizado} já pertence ao cliente "${clienteMesmoTelefone.nome}". Confira os dados cadastrados abaixo e clique em "Continuar" para permitir o cadastro.`,
        });
        return;
      }
    }

    // 3. DUPLICIDADE POR E-MAIL
    if (!permissoes.ignorarEmail) {
      const clienteMesmoEmail = clientes.find(
        (c) => c.id !== clienteEditando?.id && emailsIguais(c.email, emailPadronizado)
      );
      if (clienteMesmoEmail) {
        setDuplicidadeModal({
          tipo: 'email',
          cliente: clienteMesmoEmail,
          titulo: 'Duplicidade de E-mail: E-mail Já Pertence a Outro Cliente',
          descricao: `O endereço de e-mail ${emailPadronizado} já pertence ao cliente "${clienteMesmoEmail.nome}". Confira os dados cadastrados abaixo e clique em "Continuar" para permitir o cadastro.`,
        });
        return;
      }
    }

    // 4. DUPLICIDADE POR ENDEREÇO (Logradouro e Número)
    if (!permissoes.ignorarEndereco) {
      const clienteMesmoEndereco = clientes.find(
        (c) =>
          c.id !== clienteEditando?.id &&
          enderecosIguais(
            c.logradouro || c.endereco,
            c.numero || '',
            logradouroPadronizado,
            numeroPadronizado
          )
      );
      if (clienteMesmoEndereco) {
        setDuplicidadeModal({
          tipo: 'endereco',
          cliente: clienteMesmoEndereco,
          titulo: 'Já Possui uma Instalação Cadastrada Neste Endereço!',
          descricao: `Já existe uma instalação no endereço ${logradouroPadronizado}, Nº ${numeroPadronizado} registrada para o cliente "${clienteMesmoEndereco.nome}".`,
        });
        return;
      }
    }

    // Se já passou a confirmação de endereço, garante que o complemento existe
    if (complementoObrigatorio && !complementoPadronizado) {
      toast.error('Para instalar no mesmo endereço, o Complemento é obrigatório (ex: Casa 2, Apto 101, Fundos) *');
      return;
    }

    // =========================================================================
    // DADOS PRONTOS PARA PERSISTÊNCIA
    // =========================================================================
    const payloadCliente = {
      nome: nomePadronizado,
      documento: cpfLimpo,
      tipoDocumento: tipoDoc,
      email: emailPadronizado,
      telefone: telefonePadronizado,
      bloco: blocoPadronizado,
      logradouro: logradouroPadronizado,
      numero: numeroPadronizado,
      complemento: complementoPadronizado,
      bairro: bairroPadronizado,
      endereco: enderecoCompleto,
      cidade: cidadePadronizada,
      estado: ufPadronizada,
      cep: cep.trim(),
      planoTV: planoPadronizado,
      valorMensalidadePlano: valorNum,
      pontosTV: 1,
      diaVencimento: diaVencNum,
      statusSinal: (clienteEditando?.statusSinal || 'ativo') as StatusSinalTV,
      dataInstalacao,
      observacoes: observacoesPadronizada,
      status: (clienteEditando?.status || 'adimplente') as Cliente['status'],
    };

    // =========================================================================
    // REGRA: DATA DE INSTALAÇÃO RETROATIVA
    // Se a data de instalação for de mês anterior à data atual, abre modal para
    // preencher a data de pagamento de cada um dos meses retroativos
    // =========================================================================
    if (!clienteEditando) {
      const mesesRetro = calcularMesesRetroativos(dataInstalacao, diaVencNum);
      if (mesesRetro.length > 0) {
        setPayloadClientePendente(payloadCliente);
        setMesesRetroativos(mesesRetro);
        setModalRetroativoOpen(true);
        return;
      }

      // Nova instalação: abre a janela de confirmação de instalação com a taxa e proporcional
      setDadosInstalacaoPendente(payloadCliente);
      setModalConfirmarInstalacaoOpen(true);
      return;
    }

    // Se estiver editando, salva imediatamente
    executarSalvarFinal(payloadCliente, []);
  };

  const handleConfirmarInstalacaoFinal = (dadosConfirmacao: DadosConfirmacaoInstalacao) => {
    if (!dadosInstalacaoPendente) return;

    const contratoGerado = numeroContratoForm || gerarNumeroContrato(clientes);

    // Gera mensalidades do mês atual em diante (12 meses com valor integral do plano)
    const anoAtual = new Date().getFullYear();
    const mesAtual = new Date().getMonth() + 1; // 1 a 12
    const diaVencNum = dadosInstalacaoPendente.diaVencimento || 10;
    const valorPlano = dadosInstalacaoPendente.valorMensalidadePlano || 0;

    const faturas: Array<{
      referencia: string;
      dataVencimento: string;
      status: 'pendente' | 'pago';
      valor: number;
    }> = [];

    let curAno = anoAtual;
    let curMes = mesAtual;

    for (let i = 0; i < 12; i++) {
      const pad = (n: number) => String(n).padStart(2, '0');
      const ultimoDiaDoMes = new Date(curAno, curMes, 0).getDate();
      const diaReal = Math.min(diaVencNum, ultimoDiaDoMes);
      const dataVencIso = `${curAno}-${pad(curMes)}-${pad(diaReal)}`;
      const ref = `${pad(curMes)}/${curAno}`;

      faturas.push({
        referencia: ref,
        dataVencimento: dataVencIso,
        status: 'pendente',
        valor: valorPlano,
      });

      curMes++;
      if (curMes > 12) {
        curMes = 1;
        curAno++;
      }
    }

    const novoCliente = addClienteComFaturas(
      {
        numeroContrato: contratoGerado,
        taxaInstalacao: dadosConfirmacao.taxaInstalacao,
        tecnicoInstalador: dadosConfirmacao.tecnicoNome,
        ...dadosInstalacaoPendente,
      },
      faturas
    );

    // Registra o serviço técnico de instalação realizado pelo técnico
    addServicoComissao({
      tecnicoNome: dadosConfirmacao.tecnicoNome,
      clienteId: novoCliente.id,
      clienteNome: novoCliente.nome,
      numeroContrato: contratoGerado,
      tipoServico: 'instalacao',
      tipoServicoDescricao: `Instalação de TV - Contrato ${contratoGerado} (${dadosInstalacaoPendente.planoTV})`,
      dataServico: dadosInstalacaoPendente.dataInstalacao,
      observacoes: `Instalação realizada pelo técnico ${dadosConfirmacao.tecnicoNome}. Taxa de instalação: R$ ${dadosConfirmacao.taxaInstalacao.toFixed(2)}.`,
    });

    setModalConfirmarInstalacaoOpen(false);
    closeModal();
    toast.success('Instalação confirmada com sucesso!', {
      description: `Contrato ${contratoGerado} ativo. Instalador registrado: ${dadosConfirmacao.tecnicoNome}. Mensalidades geradas do mês atual em diante.`,
    });
  };

  const executarSalvarFinal = (payload: any, faturasRetroativas: MesRetroativoItem[]) => {
    if (clienteEditando) {
      updateCliente(clienteEditando.id, payload);
      toast.success('Instalação atualizada com sucesso!');
    } else {
      const faturasMapeadas = faturasRetroativas.map((f) => ({
        referencia: f.referencia,
        dataVencimento: f.dataVencimento,
        dataPagamento: f.status === 'pago' ? f.dataPagamento : undefined,
        status: f.status,
        valor: payload.valorMensalidadePlano,
      }));

      // Adiciona também as mensalidades do mês atual em diante (12 meses)
      const anoAtual = new Date().getFullYear();
      const mesAtual = new Date().getMonth() + 1;
      const diaVencNum = payload.diaVencimento || 10;
      let curAno = anoAtual;
      let curMes = mesAtual;
      for (let i = 0; i < 12; i++) {
        const pad = (n: number) => String(n).padStart(2, '0');
        const ultimoDiaDoMes = new Date(curAno, curMes, 0).getDate();
        const diaReal = Math.min(diaVencNum, ultimoDiaDoMes);
        const ref = `${pad(curMes)}/${curAno}`;
        if (!faturasMapeadas.some((fm) => fm.referencia === ref)) {
          faturasMapeadas.push({
            referencia: ref,
            dataVencimento: `${curAno}-${pad(curMes)}-${pad(diaReal)}`,
            dataPagamento: undefined,
            status: 'pendente',
            valor: payload.valorMensalidadePlano,
          });
        }
        curMes++;
        if (curMes > 12) {
          curMes = 1;
          curAno++;
        }
      }

      // Gera número de contrato aleatório seguindo padrão numérico que inicia em 01
      const contratoGerado =
        numeroContratoForm || gerarNumeroContrato(clientes);

      addClienteComFaturas(
        {
          numeroContrato: contratoGerado,
          ...payload,
        },
        faturasMapeadas
      );
    }

    closeModal();
  };

  // Ação para continuar cadastro ignorando duplicidade de Nome, Telefone ou E-mail
  const handleContinuarDuplicidade = (tipo: 'nome' | 'telefone' | 'email') => {
    const novasPermissoes = {
      ignorarNome: duplicidadeNomeConfirmada,
      ignorarTelefone: duplicidadeTelefoneConfirmada,
      ignorarEmail: duplicidadeEmailConfirmada,
      ignorarEndereco: duplicidadeEnderecoConfirmada,
    };

    if (tipo === 'nome') {
      setDuplicidadeNomeConfirmada(true);
      novasPermissoes.ignorarNome = true;
    } else if (tipo === 'telefone') {
      setDuplicidadeTelefoneConfirmada(true);
      novasPermissoes.ignorarTelefone = true;
    } else if (tipo === 'email') {
      setDuplicidadeEmailConfirmada(true);
      novasPermissoes.ignorarEmail = true;
    }

    setDuplicidadeModal(null);
    toast.success('Permissão confirmada. Continuando o cadastro...');
    executarValidacaoESalvar(novasPermissoes);
  };

  // Ação 1 na duplicidade de endereço: Cadastrar novo cliente (complemento se torna obrigatório)
  const handleDecisaoDuplicidadeEnderecoNovo = () => {
    setDuplicidadeEnderecoConfirmada(true);
    setComplementoObrigatorio(true);
    setDuplicidadeModal(null);

    if (!complemento.trim()) {
      toast.info('Atenção: Informe o Complemento da residência para diferenciar este cadastro (ex: Casa 2, Apto 101, Fundos).');
    } else {
      toast.success('Complemento preenchido. Continuando com o cadastro...');
      executarValidacaoESalvar({
        ignorarNome: duplicidadeNomeConfirmada,
        ignorarTelefone: duplicidadeTelefoneConfirmada,
        ignorarEmail: duplicidadeEmailConfirmada,
        ignorarEndereco: true,
      });
    }
  };

  // Ação 2 na duplicidade de endereço: Cancelar cadastro
  const handleDecisaoDuplicidadeCancelar = () => {
    setDuplicidadeModal(null);
    closeModal();
    toast.info('Cadastro cancelado devido à duplicidade de endereço.');
  };

  // Confirmação de pagamentos retroativos
  const handleConfirmarRetroativos = () => {
    if (!payloadClientePendente) return;
    executarSalvarFinal(payloadClientePendente, mesesRetroativos);
    setModalRetroativoOpen(false);
  };

  const hoje = new Date();

  // Filtragem de clientes
  const clientesFiltrados = clientes.filter((c) => {
    const termo = busca.toLowerCase();
    const matchBusca =
      c.nome.toLowerCase().includes(termo) ||
      c.documento.includes(termo) ||
      c.endereco.toLowerCase().includes(termo) ||
      (c.logradouro && c.logradouro.toLowerCase().includes(termo)) ||
      c.numeroContrato.toLowerCase().includes(termo) ||
      (c.telefone && c.telefone.includes(termo));

    if (!matchBusca) return false;

    if (filtroStatus === 'todos') return true;
    if (filtroStatus === 'ativo') return c.statusSinal === 'ativo';
    if (filtroStatus === 'cortado') return c.statusSinal === 'bloqueado';
    if (filtroStatus === 'confianca') return c.statusSinal === 'desbloqueio_confianca';
    if (filtroStatus === 'inativo') return c.status === 'inativo' || c.statusSinal === 'cancelado';

    return true;
  });

  const formatBRL = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Assinantes &amp; Contratos
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Cadastro, controle de sinal de TV e faturas da base ativa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setModalRuasCorumbaOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
          >
            <MapPin className="w-4 h-4 text-blue-600" />
            Ruas do Corumbá
          </button>
          <button
            type="button"
            onClick={() => openNovaInstalacao()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0B132B] hover:bg-slate-900 text-white font-semibold text-xs shadow-2xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova Instalação
          </button>
        </div>
      </div>

      {/* Barra de Filtros & Busca */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, contrato, telefone, CPF ou endereço..."
              className="w-full bg-white border border-slate-200 focus:border-slate-400 rounded-lg pl-10 pr-4 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-400 shadow-2xs font-medium"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto text-xs bg-slate-100 p-1 rounded-lg">
            {[
              { id: 'todos', label: 'Todos' },
              { id: 'ativo', label: 'Sinal Ativo' },
              { id: 'cortado', label: 'Sinal Bloqueado' },
              { id: 'confianca', label: 'Confiança' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltroStatus(f.id)}
                className={`px-3 py-1.5 rounded-md font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  filtroStatus === f.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tabela de Clientes */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">ASSINANTE / CONTRATO</th>
                <th className="py-3 px-4">LOCALIDADE / BLOCO</th>
                <th className="py-3 px-4">CONTATO</th>
                <th className="py-3 px-4">VENCIMENTO / VALOR MENSAL</th>
                <th className="py-3 px-4">MENSALIDADES</th>
                <th className="py-3 px-4">SITUAÇÃO</th>
                <th className="py-3 px-4 text-right">AÇÕES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clientesFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <User className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    Nenhum cliente encontrado. Clique em <strong>Nova Instalação</strong> para cadastrar.
                  </td>
                </tr>
              ) : (
                clientesFiltrados.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 text-xs">{c.nome}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {c.numeroContrato} &bull; {c.documento ? `CPF: ${c.documento}` : 'Sem CPF'}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 font-medium">{c.logradouro}, Nº {c.numero}</div>
                      <div className="text-[11px] text-slate-500">
                        Bloco: <strong className="text-slate-800">{c.bloco}</strong> &bull; {c.bairro}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <div className="text-slate-800 font-semibold">{c.telefone}</div>
                      <div className="text-[11px] text-slate-400 font-sans">{c.email || '—'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">Dia {c.diaVencimento}</div>
                      <div className="text-[11px] text-slate-700 font-mono font-bold">
                        {formatBRL(c.valorMensalidadePlano)}<span className="font-sans font-normal text-slate-400 text-[10px]">/mês</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {c.totalAberto > 0 ? (
                        <div className="space-y-1">
                          <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-[11px] font-mono block w-fit">
                            {formatBRL(c.totalAberto)} em aberto
                          </span>
                          {(() => {
                            const diasAtraso = obterDiasAtrasoCliente(mensalidades, c.id);
                            if (diasAtraso <= 0) return null;
                            return (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded font-mono">
                                <Clock className="w-3 h-3 text-rose-600 shrink-0" />
                                {diasAtraso === 1 ? '1 dia em atraso' : `${diasAtraso} dias em atraso`}
                              </span>
                            );
                          })()}
                        </div>
                      ) : (
                        <span className="text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                          Em dia ({formatBRL(c.totalPago)} pago)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {c.statusSinal === 'ativo' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          Ativo
                        </span>
                      )}
                      {c.statusSinal === 'bloqueado' && (
                        <div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600" />
                            Cortado
                          </span>
                          {c.motivoStatus && (
                            <span className="text-[10px] text-rose-800/80 block mt-0.5 font-medium truncate max-w-[140px]" title={c.motivoStatus}>
                              {c.motivoStatus}
                            </span>
                          )}
                        </div>
                      )}
                      {c.statusSinal === 'desbloqueio_confianca' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                          Regular
                        </span>
                      )}
                      {c.statusSinal === 'cancelado' && (
                        <div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                            Cancelado
                          </span>
                          {c.motivoStatus && (
                            <span className="text-[10px] text-slate-500 block mt-0.5 font-medium truncate max-w-[140px]" title={c.motivoStatus}>
                              {c.motivoStatus}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/clientes/${c.id}`)}
                          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors cursor-pointer"
                        >
                          Exibir detalhes
                        </button>
                        <button
                          type="button"
                          onClick={() => openNovaInstalacao(c)}
                          className="px-2.5 py-1 rounded bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 transition-colors cursor-pointer"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setClienteParaExcluir(c)}
                          title="Excluir assinante"
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: FORMULÁRIO DE NOVA INSTALAÇÃO / EDIÇÃO                           */}
      {/* ========================================================================= */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-xs my-auto">
            {/* Header do Modal */}
            <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-slate-100 shrink-0">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold text-slate-900">
                    {clienteEditando ? 'Editar instalação' : 'Nova instalação'}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-700 font-mono font-bold text-[11px]">
                    Contrato: {numeroContratoForm}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Campos com asterisco (<span className="text-rose-500 font-bold">*</span>) são de preenchimento obrigatório. Contrato gerado automaticamente no padrão numérico iniciado em 01.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conteúdo Rolável do Formulário */}
            <form onSubmit={handleSalvar} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-6 py-4 space-y-3.5">
              {/* Nome * (Mínimo nome e sobrenome, sem acentos, primeira letra maiúscula) */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-800 font-semibold">
                    Nome Completo <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <span className="text-[10px] text-slate-400">
                    Mínimo nome e sobrenome &bull; Sem acentos
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Carlos Eduardo Silva"
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs font-medium"
                />
              </div>

              {/* CPF (Não obrigatório) | Telefone * | E-mail * */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-slate-800 font-semibold">
                      CPF
                    </label>
                    <span className="text-[10px] text-slate-400">Opcional</span>
                  </div>
                  <input
                    type="text"
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    placeholder="000.000.000-00"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    Telefone <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={telefone}
                    onChange={(e) => setTelefone(formatarMascaraTelefone(e.target.value))}
                    placeholder="(21) 98888-7777"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    E-mail <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="cliente@exemplo.com"
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                  />
                </div>
              </div>

              {/* SEÇÃO ENDEREÇO E BLOCO */}
              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    ENDEREÇO &amp; BLOCO
                  </span>
                  <span className="text-[10px] text-blue-600 font-semibold">
                    Corumbá: bloco automático pela rua
                  </span>
                </div>

                {/* Logradouro * (com busca automática para ruas do Corumbá) */}
                {(() => {
                  const blocoManualNaoCorumba = Boolean(
                    bloco && !isBlocoCorumba(bloco) && !blocoAutoPreenchido
                  );
                  const ruaCorumbaMatch = !blocoManualNaoCorumba
                    ? buscarRuaCorumba(logradouro, ruasCorumba)
                    : null;
                  const sugestoes = !blocoManualNaoCorumba
                    ? sugerirRuasCorumba(logradouro, ruasCorumba, bloco)
                    : [];

                  return (
                    <div className="mb-3 relative">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-slate-800 font-semibold">
                          Logradouro (Rua / Avenida / Travessa) <span className="text-rose-500 font-bold">*</span>
                        </label>
                        {!blocoManualNaoCorumba && (
                          <button
                            type="button"
                            onClick={() => {
                              setNovaRuaNome(logradouro.trim());
                              setNovaRuaBloco(
                                isBlocoCorumba(bloco) ? (bloco as BlocoCorumba) : 'CORUMBA 1'
                              );
                              setCadastroNovaRuaAberto((prev) => !prev);
                              setSugestoesRuasAbertas(false);
                            }}
                            className="text-[10px] font-bold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            Cadastrar nova rua (Corumbá)
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        required
                        value={logradouro}
                        onFocus={() => {
                          if (!blocoManualNaoCorumba) {
                            setSugestoesRuasAbertas(true);
                          }
                        }}
                        onBlur={() => {
                          setTimeout(() => setSugestoesRuasAbertas(false), 180);
                        }}
                        onChange={(e) => handleLogradouroChange(e.target.value)}
                        placeholder={
                          blocoManualNaoCorumba
                            ? `Digite a rua do bloco ${bloco} manualmente...`
                            : 'Digite o nome da rua (ex: Rua Santa Rita, Rua Irmã Brandina)...'
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                      />

                      {/* Dropdown de sugestões das ruas do Corumbá */}
                      {sugestoesRuasAbertas && sugestoes.length > 0 && !ruaCorumbaMatch && (
                        <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-48 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
                          {sugestoes.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelecionarRuaCorumba(item.rua, item.bloco);
                              }}
                              className="w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-blue-50 transition-colors cursor-pointer"
                            >
                              <span className="font-semibold text-slate-800 truncate">{item.rua}</span>
                              <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-mono text-[10px] font-bold shrink-0">
                                {item.bloco}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Status do preenchimento automático ou opção de cadastrar rua não encontrada */}
                      {ruaCorumbaMatch ? (
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            Rua localizada no Corumbá — Bloco preenchido automaticamente:{' '}
                            <strong className="font-mono">{ruaCorumbaMatch.bloco}</strong>
                          </span>
                        </div>
                      ) : blocoManualNaoCorumba ? (
                        <p className="mt-1 text-[10px] text-slate-500">
                          Bloco <strong>{bloco}</strong> selecionado: preenchimento manual do endereço (automático válido apenas para Corumbá 1 a 7).
                        </p>
                      ) : logradouro.trim().length >= 3 && !cadastroNovaRuaAberto ? (
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                          <span className="text-amber-800 font-medium">
                            Rua não encontrada no catálogo do Corumbá (1 a 7).
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setNovaRuaNome(logradouro.trim());
                              setNovaRuaBloco(
                                isBlocoCorumba(bloco) ? (bloco as BlocoCorumba) : 'CORUMBA 1'
                              );
                              setCadastroNovaRuaAberto(true);
                              setSugestoesRuasAbertas(false);
                            }}
                            className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                            Cadastrar esta rua no Corumbá
                          </button>
                        </div>
                      ) : null}

                      {/* Caixa inline para cadastrar nova rua em um bloco do Corumbá */}
                      {cadastroNovaRuaAberto && (
                        <div className="mt-2 p-3 rounded-xl bg-blue-50/80 border border-blue-200 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-blue-900 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-blue-600" />
                              Cadastrar Nova Rua no Corumbá (1 a 7)
                            </span>
                            <button
                              type="button"
                              onClick={() => setCadastroNovaRuaAberto(false)}
                              className="text-slate-400 hover:text-slate-700 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              value={novaRuaNome}
                              onChange={(e) => setNovaRuaNome(e.target.value)}
                              placeholder="Nome da rua (ex: Rua Das Palmeiras)"
                              className="sm:col-span-6 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium"
                            />
                            <select
                              value={novaRuaBloco}
                              onChange={(e) => setNovaRuaBloco(e.target.value as BlocoCorumba)}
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
                              onClick={handleSalvarNovaRuaInline}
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

                {/* Bloco * | Bairro (Sempre igual ao bloco) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-slate-800 font-semibold">
                        Bloco <span className="text-rose-500 font-bold">*</span>
                      </label>
                      {blocoAutoPreenchido && isBlocoCorumba(bloco) && (
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                          Automático
                        </span>
                      )}
                    </div>
                    <select
                      required
                      value={bloco}
                      onChange={(e) => handleBlocoChange(e.target.value)}
                      className={`w-full bg-white border rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs font-medium cursor-pointer ${
                        blocoAutoPreenchido && isBlocoCorumba(bloco)
                          ? 'border-emerald-400 bg-emerald-50/30 font-bold'
                          : 'border-slate-200'
                      }`}
                    >
                      <option value="">Selecione o bloco</option>
                      {OPCOES_BLOCOS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      Bairro <span className="text-slate-400 font-normal">(Igual ao bloco)</span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={bairro || (bloco ? formatarTitleCase(bloco) : 'Definido pelo bloco')}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-600 font-medium cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* Número * | Complemento (Obrigatório se duplicidade de endereço) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      Número <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      placeholder="Ex: 120 ou S/N"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs font-mono"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-slate-800 font-semibold">
                        Complemento {complementoObrigatorio && <span className="text-rose-500 font-bold">*</span>}
                      </label>
                      {complementoObrigatorio && (
                        <span className="text-[10px] text-rose-600 font-bold">Obrigatório</span>
                      )}
                    </div>
                    <input
                      type="text"
                      required={complementoObrigatorio}
                      value={complemento}
                      onChange={(e) => setComplemento(e.target.value)}
                      placeholder="Ex: Casa 2, Apto 101, Fundos"
                      className={`w-full bg-white border rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs ${
                        complementoObrigatorio ? 'border-amber-400 bg-amber-50/30 ring-1 ring-amber-300' : 'border-slate-200'
                      }`}
                    />
                  </div>
                </div>

                {/* Cidade (Sempre Nova Iguacu) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      Cidade <span className="text-slate-400 font-normal">(Padrão do sistema)</span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={cidade}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-600 font-medium cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* UF (Sempre RJ) | CEP */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      UF <span className="text-slate-400 font-normal">(Padrão RJ)</span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={uf}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-600 font-mono font-bold cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      CEP
                    </label>
                    <input
                      type="text"
                      value={cep}
                      onChange={(e) => setCep(e.target.value)}
                      placeholder="26000-000"
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* SEÇÃO PLANO */}
              <div className="pt-3 border-t border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">
                  PLANO
                </span>

                {/* Plano (Sempre Mensal) | Valor mensal (R$) * */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      Plano <span className="text-slate-400 font-normal">(Padrão)</span>
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={plano}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 font-bold cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      Valor mensal (R$) <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={valorMensal}
                      onChange={(e) => setValorMensal(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>
                </div>

                {/* Dia de vencimento * | Data de instalação * */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      Dia de vencimento <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      required
                      value={diaVencimento}
                      onChange={(e) => setDiaVencimento(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      Data de instalação <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={dataInstalacao}
                      onChange={(e) => setDataInstalacao(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                    />
                  </div>
                </div>

                {/* Observações */}
                <div className="pb-3">
                  <label className="block text-slate-800 font-semibold mb-1">
                    Observações
                  </label>
                  <textarea
                    rows={2}
                    value={observacoes}
                    onChange={(e) => setObservacoes(e.target.value)}
                    placeholder="Instruções de cabeamento, ponto adicional, observações gerais..."
                    className="w-full bg-white border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs resize-y"
                  />
                </div>
              </div>
              </div>

              {/* Botões do Rodapé (Cancelar / Continuar) */}
              <div className="flex items-center justify-end gap-2.5 px-6 py-3.5 border-t border-slate-100 bg-slate-50/50 shrink-0 rounded-b-2xl">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  Continuar e Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ALERTA DE DUPLICIDADE (NOME, ENDEREÇO OU TELEFONE)                */}
      {/* ========================================================================= */}
      {duplicidadeModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl p-5 space-y-4 text-xs animate-in fade-in zoom-in-95 duration-150 my-auto max-h-[92vh] flex flex-col overflow-y-auto custom-scrollbar">
            {/* Header de Alerta */}
            <div className="flex items-start gap-3 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-extrabold text-slate-900 text-sm">
                  {duplicidadeModal.titulo}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  {duplicidadeModal.descricao}
                </p>
              </div>
            </div>

            {/* Card com os dados do cliente existente */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-[11px]">
              <div className="font-bold text-slate-700 flex items-center gap-1.5 pb-1 border-b border-slate-200">
                <User className="w-3.5 h-3.5 text-blue-600" />
                Dados do Assinante já cadastrado:
              </div>

              <div className="grid grid-cols-2 gap-2 text-slate-600">
                <div>
                  <span className="text-[10px] text-slate-400 block">Nome:</span>
                  <strong className="text-slate-900">{duplicidadeModal.cliente.nome}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Contrato:</span>
                  <strong className="text-blue-700 font-mono">{duplicidadeModal.cliente.numeroContrato}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Telefone:</span>
                  <strong className="text-slate-900 font-mono">{duplicidadeModal.cliente.telefone}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">E-mail:</span>
                  <strong className="text-slate-800 truncate block">{duplicidadeModal.cliente.email || 'Não informado'}</strong>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] text-slate-400 block">Endereço Instalado:</span>
                  <strong className="text-slate-900">{duplicidadeModal.cliente.endereco || `${duplicidadeModal.cliente.logradouro}, Nº ${duplicidadeModal.cliente.numero}`}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Data Instalação:</span>
                  <span className="text-slate-700">{duplicidadeModal.cliente.dataInstalacao || 'Não informada'}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Status do Sinal:</span>
                  <span className={duplicidadeModal.cliente.statusSinal === 'ativo' ? 'text-emerald-700 font-bold' : 'text-rose-600 font-bold'}>
                    {duplicidadeModal.cliente.statusSinal === 'ativo' ? 'Sinal Ativo' : 'Sinal Bloqueado'}
                  </span>
                </div>
              </div>
            </div>

            {/* Ações conforme o tipo de duplicidade */}
            {duplicidadeModal.tipo === 'endereco' ? (
              <div className="space-y-2 pt-1">
                <p className="text-[11px] text-slate-600 leading-snug">
                  Selecione a ação desejada para esta duplicidade de endereço:
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={handleDecisaoDuplicidadeEnderecoNovo}
                    className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Cadastrar novo cliente (Complemento se torna obrigatório)
                  </button>
                  <button
                    type="button"
                    onClick={handleDecisaoDuplicidadeCancelar}
                    className="w-full py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                  >
                    Cancelar o cadastro
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDuplicidadeModal(null)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Voltar e Corrigir
                </button>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const idAlvo = duplicidadeModal.cliente.id;
                      setDuplicidadeModal(null);
                      closeModal();
                      navigate(`/clientes/${idAlvo}`);
                    }}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-medium text-xs transition-colors cursor-pointer"
                  >
                    Ver Cadastro
                  </button>
                  <button
                    type="button"
                    onClick={() => handleContinuarDuplicidade(duplicidadeModal.tipo as 'nome' | 'telefone' | 'email')}
                    title="Permitir o cadastro mesmo com a duplicidade informada"
                    className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/25 transition-all cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    Continuar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: PAGAMENTO DOS MESES ANTERIORES (DATA RETROATIVA)                 */}
      {/* ========================================================================= */}
      {modalRetroativoOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl p-5 space-y-4 text-xs animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] flex flex-col my-auto">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h3 className="font-extrabold text-slate-900 text-sm">
                  Data de Instalação Retroativa Detectada
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  A data de instalação informada é <strong>{dataInstalacao}</strong>. Preencha a data de pagamento referente ao vencimento de cada mês retroativo desde a instalação até o mês atual:
                </p>
              </div>
            </div>

            {/* Ações rápidas */}
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] text-slate-600 font-bold">
                {mesesRetroativos.length} meses retroativos a regularizar:
              </span>
              <button
                type="button"
                onClick={() => {
                  setMesesRetroativos((prev) =>
                    prev.map((m) => ({
                      ...m,
                      status: 'pago',
                      dataPagamento: m.dataVencimento,
                    }))
                  );
                  toast.success('Todos os meses marcados como pagos na data do vencimento.');
                }}
                className="text-xs text-blue-600 hover:text-blue-800 font-bold cursor-pointer underline"
              >
                Marcar todos como pagos no vencimento
              </button>
            </div>

            {/* Lista rolável de meses */}
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 divide-y divide-slate-100">
              {mesesRetroativos.map((item, idx) => (
                <div key={item.referencia} className="pt-2.5 first:pt-0 space-y-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <strong className="text-slate-900 text-xs">
                        Ref. {item.referencia} ({item.nomeMes})
                      </strong>
                      <span className="text-[10px] text-slate-400 block">
                        Vencimento: {item.dataVencimento.split('-').reverse().join('/')}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMesesRetroativos((prev) =>
                            prev.map((m, i) =>
                              i === idx ? { ...m, status: 'pago' } : m
                            )
                          );
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                          item.status === 'pago'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Pago
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMesesRetroativos((prev) =>
                            prev.map((m, i) =>
                              i === idx ? { ...m, status: 'pendente' } : m
                            )
                          );
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                          item.status === 'pendente'
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        Pendente
                      </button>
                    </div>
                  </div>

                  {item.status === 'pago' && (
                    <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                      <label className="text-[10px] font-bold text-slate-600 shrink-0">
                        Data de Pagamento:
                      </label>
                      <input
                        type="date"
                        required
                        value={item.dataPagamento}
                        onChange={(e) => {
                          const val = e.target.value;
                          setMesesRetroativos((prev) =>
                            prev.map((m, i) =>
                              i === idx ? { ...m, dataPagamento: val } : m
                            )
                          );
                        }}
                        className="flex-1 bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-900 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Rodapé com botões de confirmação */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setModalRetroativoOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors cursor-pointer"
              >
                Voltar ao Formulário
              </button>
              <button
                type="button"
                onClick={handleConfirmarRetroativos}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Salvar Cliente e Lançar Faturas Retroativas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmação de Instalação (Dados para o Técnico) */}
      <ModalConfirmarInstalacao
        isOpen={modalConfirmarInstalacaoOpen}
        cliente={
          dadosInstalacaoPendente || {
            nome,
            telefone,
            logradouro,
            numero,
            complemento,
            bairro,
            cidade,
            estado: uf,
            cep,
            planoTV: plano,
            valorMensalidadePlano: parseFloat(valorMensal) || 0,
            diaVencimento: parseInt(diaVencimento, 10) || 10,
            dataInstalacao,
            observacoes,
            numeroContrato: numeroContratoForm,
          }
        }
        tecnicosSugeridos={Array.from(
          new Set(
            servicosComissao
              .map((s) => s.tecnicoNome)
              .concat(usuarios.map((u) => u.name))
              .filter(Boolean)
          )
        )}
        onVoltar={() => setModalConfirmarInstalacaoOpen(false)}
        onCancelar={() => {
          setModalConfirmarInstalacaoOpen(false);
          closeModal();
        }}
        onConfirmar={handleConfirmarInstalacaoFinal}
      />

      {/* Modal de Confirmação para Excluir Assinante */}
      {clienteParaExcluir && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm p-5 shadow-2xl text-xs space-y-4 my-auto">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">Excluir Assinante</h3>
                <p className="text-[11px] text-slate-500 font-mono">Contrato {clienteParaExcluir.numeroContrato}</p>
              </div>
            </div>
            <p className="text-slate-600 leading-relaxed text-xs">
              Tem certeza que deseja excluir o assinante <strong>{clienteParaExcluir.nome}</strong> (Contrato {clienteParaExcluir.numeroContrato})?
            </p>
            <div className="bg-rose-50 border border-rose-200 rounded-lg p-2.5 text-[11px] text-rose-800 leading-relaxed font-medium">
              ⚠️ <strong>Exclusão definitiva:</strong> Todas as informações deste assinante serão removidas do sistema (mensalidades, parcelas, lembretes, ordens de serviço e histórico completo).
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setClienteParaExcluir(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteCliente(clienteParaExcluir.id);
                  setClienteParaExcluir(null);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-2xs cursor-pointer"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}
      <ModalRuasCorumba
        isOpen={modalRuasCorumbaOpen}
        onClose={() => setModalRuasCorumbaOpen(false)}
      />
    </div>
  );
}
