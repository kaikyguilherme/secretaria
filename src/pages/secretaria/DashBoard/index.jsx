import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Clock, Lock, Plus, Search, Ticket, Unlock, Users } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import {
  abrirCaixa, carregarPainel, fecharCaixa, formatarCompetencia, formatarData, formatarHora,
  formatarMoeda, hojeIso, listarMovimentos, listarSocios, nomeMesCompleto, obterCaixa,
  registrarEmissaoCarteira, totalCaixa,
} from '../../../services/api';
import {
  CLASSE_STATUS, FORMAS_PAGAMENTO, ROTULO_STATUS, VALOR_EMISSAO_CARTEIRA, competenciaAtual,
} from '../../../services/mockData';
import './styles.css';

export default function DashBoard() {
  const [aba, setAba] = useState('mensal');

  return (
    <main className="pagina pagina-larga">
      <BuscaRapida />

      <div className="dash__abas" role="tablist">
        <button role="tab" className={`dash__aba${aba === 'mensal' ? ' ativa' : ''}`} onClick={() => setAba('mensal')}>Visão mensal</button>
        <button role="tab" className={`dash__aba${aba === 'caixa' ? ' ativa' : ''}`} onClick={() => setAba('caixa')}>Caixa diário</button>
      </div>

      {aba === 'mensal' ? <VisaoMensal /> : <CaixaDiario />}
    </main>
  );
}

/* ---------- Consulta rápida por código, nome ou CPF (recepção) ---------- */
function BuscaRapida() {
  const [socios, setSocios] = useState([]);
  const [termo, setTermo] = useState('');

  useEffect(() => { listarSocios().then(setSocios); }, []);

  const resultados = useMemo(() => {
    const t = termo.trim().toLowerCase();
    if (t.length < 2) return [];
    const dig = t.replace(/\D/g, '');
    return socios.filter((s) =>
      s.nome.toLowerCase().includes(t) || s.matricula.toLowerCase().includes(t) ||
      (dig.length >= 3 && (s.cpf || '').replace(/\D/g, '').includes(dig))
    ).slice(0, 6);
  }, [socios, termo]);

  return (
    <section className="card busca-rapida">
      <label className="busca-rapida__campo">
        <Search size={18} />
        <input
          placeholder="Consulta rápida: código, nome ou CPF"
          value={termo}
          onChange={(e) => setTermo(e.target.value)}
        />
      </label>

      {termo.trim().length >= 2 && resultados.length === 0 && <p className="vazio">Nenhum sócio encontrado.</p>}

      <ul className="busca-rapida__lista">
        {resultados.map((s) => (
          <li key={s.id}>
            <div className="busca-rapida__info">
              <strong>{s.nome}</strong>
              <small>#{s.matricula} · CPF {s.cpf || '—'} · {s.categoria}</small>
            </div>
            <span className={`badge ${CLASSE_STATUS[s.status] || 'badge-neutro'}`}>{(ROTULO_STATUS[s.status] || s.status).toUpperCase()}</span>
            {s.tipo === 'dependente'
              ? <span className="badge badge-neutro">VIA TITULAR</span>
              : s.pendente
                ? <span className="badge badge-pendente">PENDENTE · {formatarCompetencia(s.pendente.competencia)}</span>
                : <span className="badge badge-ok">EM DIA</span>}
            <Link className="btn btn-secundario btn-pequeno" to={`/secretaria/associados?busca=${encodeURIComponent(s.matricula)}`}>Abrir</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Aba 1: painel financeiro mensal (igual ao anterior) ---------- */
function VisaoMensal() {
  const [competencia, setCompetencia] = useState(competenciaAtual());
  const [painel, setPainel] = useState(null);
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState('TODOS');

  // Recarrega sempre que o mês muda (o "ativo" evita atualizar tela com resposta antiga)
  useEffect(() => {
    let ativo = true;
    carregarPainel(competencia).then((p) => { if (ativo) setPainel(p); });
    return () => { ativo = false; };
  }, [competencia]);

  const linhas = useMemo(() => {
    if (!painel) return [];
    const t = busca.trim().toLowerCase();
    return painel.pagamentos.filter(
      (p) => (status === 'TODOS' || p.status === status) &&
        (!t || p.nome.toLowerCase().includes(t) || p.matricula.toLowerCase().includes(t))
    );
  }, [painel, busca, status]);

  const r = painel?.resumo;
  const indicadores = [
    { rotulo: 'Total arrecadado', valor: r ? formatarMoeda(r.arrecadado) : '…', Icone: Banknote, destaque: true },
    { rotulo: 'Total inadimplente', valor: r ? formatarMoeda(r.inadimplente) : '…', Icone: Clock },
    { rotulo: 'Sócios ativos', valor: r ? r.sociosAtivos : '…', Icone: Users },
    { rotulo: 'Convites emitidos', valor: r ? r.convites : '…', Icone: Ticket },
  ];

  return (
    <>
      <div className="dash__topo">
        <div>
          <h1>Painel financeiro</h1>
          <p className="suave">{nomeMesCompleto(competencia)}</p>
        </div>
        <div className="campo dash__mes">
          <label htmlFor="mes">Mês/Ano</label>
          <input id="mes" type="month" value={competencia} onChange={(e) => e.target.value && setCompetencia(e.target.value)} />
        </div>
      </div>

      <section className="dash__cards">
        {indicadores.map(({ rotulo, valor, Icone, destaque }) => (
          <div className={`dash__card${destaque ? ' destaque' : ''}`} key={rotulo}>
            <Icone size={20} />
            <span>{rotulo}</span>
            <strong>{valor}</strong>
          </div>
        ))}
      </section>

      <section className="card">
        <div className="dash__filtros">
          <div className="dash__busca">
            <Search size={16} />
            <input placeholder="Buscar por nome ou matrícula" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <div className="dash__status">
            {['TODOS', 'PAGO', 'PENDENTE'].map((s) => (
              <button key={s} className={`btn btn-pequeno ${status === s ? 'btn-primario' : 'btn-secundario'}`} onClick={() => setStatus(s)}>
                {s === 'TODOS' ? 'Todos' : s === 'PAGO' ? 'Pagos' : 'Pendentes'}
              </button>
            ))}
          </div>
        </div>

        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr><th>Data</th><th>Nome</th><th>Matrícula</th><th>Tipo</th><th>Forma</th><th>Valor</th><th>Status</th></tr>
            </thead>
            <tbody>
              {linhas.map((p) => (
                <tr key={p.chave}>
                  <td>{formatarData(p.data)}</td>
                  <td>{p.nome}</td>
                  <td>#{p.matricula}</td>
                  <td>{p.tipo}</td>
                  <td>{p.forma}</td>
                  <td>{formatarMoeda(p.valor)}</td>
                  <td><span className={`badge ${p.status === 'PAGO' ? 'badge-ok' : 'badge-pendente'}`}>{p.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
          {painel && linhas.length === 0 && <p className="vazio">Nenhum lançamento encontrado.</p>}
        </div>
      </section>
    </>
  );
}

/* ---------- Aba 2: caixa diário da secretaria ---------- */
function CaixaDiario() {
  const { usuario } = useAuth();
  const hoje = hojeIso();
  const [modo, setModo] = useState('dia'); // 'dia' | 'mes'
  const [dia, setDia] = useState(hoje);
  const [mes, setMes] = useState(competenciaAtual());
  const [caixaHoje, setCaixaHoje] = useState(null);
  const [caixaDia, setCaixaDia] = useState(null);
  const [movs, setMovs] = useState([]);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [lancando, setLancando] = useState(false);

  const carregar = useCallback(async () => {
    const [de, ate] = modo === 'dia' ? [dia, dia] : [`${mes}-01`, `${mes}-31`];
    const [ch, cd, m] = await Promise.all([obterCaixa(hoje), obterCaixa(dia), listarMovimentos({ de, ate })]);
    setCaixaHoje(ch);
    setCaixaDia(cd);
    setMovs(m);
  }, [modo, dia, mes, hoje]);

  useEffect(() => { carregar(); }, [carregar]);

  const dataMostrada = modo === 'dia' ? dia : hoje;
  const caixa = modo === 'dia' ? caixaDia : caixaHoje;
  const ehHoje = dataMostrada === hoje;
  const aberto = caixa?.status === 'ABERTO';
  const hojeAberto = caixaHoje?.status === 'ABERTO';

  async function alternarCaixa() {
    setErro(''); setAviso(''); setOcupado(true);
    try {
      if (hojeAberto) {
        if (!window.confirm('Fechar o caixa de hoje? Depois de fechado não será possível registrar pagamentos no balcão (você pode reabri-lo).')) return;
        const c = await fecharCaixa(usuario.nome);
        setAviso(`Caixa fechado. Total do dia: ${formatarMoeda(c.totalFechamento)}.`);
      } else {
        await abrirCaixa(usuario.nome);
        setAviso('Caixa aberto. Bom trabalho!');
      }
      await carregar();
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  const porForma = (f) => movs.filter((m) => m.forma === f).reduce((t, m) => t + m.valor, 0);
  const periodo = modo === 'dia' ? formatarData(dia) : nomeMesCompleto(mes);

  const cartoes = [
    { rotulo: `Total em caixa · ${periodo}`, valor: formatarMoeda(totalCaixa(movs)), destaque: true },
    { rotulo: FORMAS_PAGAMENTO.PIX, valor: formatarMoeda(porForma(FORMAS_PAGAMENTO.PIX)) },
    { rotulo: FORMAS_PAGAMENTO.DINHEIRO, valor: formatarMoeda(porForma(FORMAS_PAGAMENTO.DINHEIRO)) },
    { rotulo: FORMAS_PAGAMENTO.CARTAO, valor: formatarMoeda(porForma(FORMAS_PAGAMENTO.CARTAO)) },
    { rotulo: 'Cortesias (não somadas)', valor: formatarMoeda(porForma(FORMAS_PAGAMENTO.CORTESIA)) },
  ];

  return (
    <>
      <section className="card caixa__status">
        <div>
          <span className={`badge ${aberto ? 'badge-ok' : 'badge-pendente'}`}>{aberto ? 'CAIXA ABERTO' : 'CAIXA FECHADO'}</span>
          <p className="suave" style={{ marginTop: 8 }}>
            {caixa
              ? `Aberto por ${caixa.abertoPor} às ${formatarHora(caixa.abertoEm)}${caixa.fechadoEm ? ` · Fechado por ${caixa.fechadoPor} às ${formatarHora(caixa.fechadoEm)} · Total ${formatarMoeda(caixa.totalFechamento ?? 0)}` : ''}`
              : `Sem registro de abertura em ${formatarData(dataMostrada)}.`}
          </p>
        </div>
        {ehHoje && (
          <button className={`btn ${hojeAberto ? 'btn-primario' : 'btn-destaque'}`} onClick={alternarCaixa} disabled={ocupado}>
            {hojeAberto ? <><Lock size={18} /> Fechar caixa</> : <><Unlock size={18} /> Abrir caixa</>}
          </button>
        )}
      </section>

      {erro && <div className="msg-erro">{erro}</div>}
      {aviso && <div className="msg-ok">{aviso}</div>}

      <div className="caixa__filtros">
        <div className="dash__status">
          <button className={`btn btn-pequeno ${modo === 'dia' ? 'btn-primario' : 'btn-secundario'}`} onClick={() => setModo('dia')}>Dia</button>
          <button className={`btn btn-pequeno ${modo === 'mes' ? 'btn-primario' : 'btn-secundario'}`} onClick={() => setModo('mes')}>Mês</button>
        </div>
        {modo === 'dia'
          ? <input type="date" className="caixa__data" value={dia} onChange={(e) => e.target.value && setDia(e.target.value)} />
          : <input type="month" className="caixa__data" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} />}
        <button className="btn btn-secundario" onClick={() => { setErro(''); setAviso(''); setLancando(true); }} disabled={!hojeAberto}>
          <Plus size={18} /> Lançar emissão de carteira
        </button>
      </div>
      {!hojeAberto && <p className="suave" style={{ marginBottom: 12 }}>Abra o caixa de hoje para registrar pagamentos no balcão.</p>}

      <section className="dash__cards">
        {cartoes.map((c) => (
          <div className={`dash__card${c.destaque ? ' destaque' : ''}`} key={c.rotulo}>
            <span>{c.rotulo}</span>
            <strong>{c.valor}</strong>
          </div>
        ))}
      </section>

      <section className="card">
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr><th>Data</th><th>Sócio / Convidado</th><th>Tipo</th><th>Forma</th><th>Valor</th><th>Operador</th></tr>
            </thead>
            <tbody>
              {movs.map((m) => (
                <tr key={m.chave}>
                  <td>{formatarData(m.data)}</td>
                  <td>{m.nome}{m.ref && <div className="suave">{m.ref}</div>}</td>
                  <td>{m.tipo}</td>
                  <td>{m.forma}</td>
                  <td>{formatarMoeda(m.valor)}{m.forma === FORMAS_PAGAMENTO.CORTESIA && <div className="suave">cortesia</div>}</td>
                  <td>{m.operador}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {movs.length === 0 && <p className="vazio">Nenhuma movimentação neste período.</p>}
        </div>
      </section>

      {lancando && (
        <LancamentoCarteira
          operador={usuario.nome}
          onFechar={() => setLancando(false)}
          onSalvo={() => { setLancando(false); setAviso('Emissão de carteira lançada no caixa.'); carregar(); }}
        />
      )}
    </>
  );
}

// Janela para lançar a taxa de emissão (ou segunda via) da carteira
function LancamentoCarteira({ operador, onFechar, onSalvo }) {
  const [socios, setSocios] = useState([]);
  const [form, setForm] = useState({ associadoId: '', forma: FORMAS_PAGAMENTO.DINHEIRO, valor: VALOR_EMISSAO_CARTEIRA });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    listarSocios().then((l) => setSocios([...l].sort((a, b) => a.nome.localeCompare(b.nome))));
  }, []);

  async function enviar(e) {
    e.preventDefault();
    setErro('');
    setSalvando(true);
    try {
      await registrarEmissaoCarteira(form, operador);
      onSalvo();
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="overlay" onClick={() => !salvando && onFechar()}>
      <form className="modal-box" onClick={(e) => e.stopPropagation()} onSubmit={enviar}>
        <h2 style={{ marginBottom: 14 }}>Emissão de carteira</h2>
        <div className="campo">
          <label htmlFor="l-socio">Sócio</label>
          <select id="l-socio" value={form.associadoId} onChange={(e) => setForm((f) => ({ ...f, associadoId: e.target.value }))}>
            <option value="">Selecione…</option>
            {socios.map((s) => <option key={s.id} value={s.id}>{s.nome} (#{s.matricula})</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="l-forma">Forma de pagamento</label>
          <select id="l-forma" value={form.forma} onChange={(e) => setForm((f) => ({ ...f, forma: e.target.value }))}>
            {Object.values(FORMAS_PAGAMENTO).map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="l-valor">Valor (R$)</label>
          <input id="l-valor" type="number" min="0" step="0.01" value={form.valor} onChange={(e) => setForm((f) => ({ ...f, valor: e.target.value }))} />
        </div>
        {erro && <div className="msg-erro">{erro}</div>}
        <div className="dash__modal-acoes">
          <button type="button" className="btn btn-secundario" onClick={onFechar} disabled={salvando}>Cancelar</button>
          <button className="btn btn-destaque" disabled={salvando}>{salvando ? 'Lançando…' : 'Lançar no caixa'}</button>
        </div>
      </form>
    </div>
  );
}