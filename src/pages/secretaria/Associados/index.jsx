import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  cadastrarAssociado, formatarCompetencia, formatarMoeda, listarSocios,
  mascararCpf, registrarPagamentoMensalidade,
} from '../../../services/api';
import { CATEGORIAS } from '../../../services/mockData';
import './styles.css';

const PARENTESCOS = ['Cônjuge', 'Filho(a)', 'Pai', 'Mãe', 'Outro'];
const FORMAS_BALCAO = ['Dinheiro', 'Maquininha'];
const FORM_VAZIO = { categoria: CATEGORIAS[0], nome: '', cpf: '', matricula: '', titularId: '', parentesco: PARENTESCOS[0] };

export default function Associados() {
  const [socios, setSocios] = useState([]);
  const [filtro, setFiltro] = useState('Todos');
  const [busca, setBusca] = useState('');
  const [form, setForm] = useState(null);   // null = modal de cadastro fechado
  const [baixa, setBaixa] = useState(null); // sócio escolhido para baixa manual
  const [forma, setForma] = useState(FORMAS_BALCAO[0]);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => setSocios(await listarSocios()), []);
  useEffect(() => { carregar(); }, [carregar]);

  const titulares = socios.filter((s) => s.tipo === 'titular');
  const contar = (cat) => (cat === 'Todos' ? socios.length : socios.filter((s) => s.categoria === cat).length);

  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return socios.filter(
      (s) => (filtro === 'Todos' || s.categoria === filtro) &&
        (!t || s.nome.toLowerCase().includes(t) || s.matricula.toLowerCase().includes(t))
    );
  }, [socios, filtro, busca]);

  const atualizar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));
  const abrirCadastro = () => { setErro(''); setAviso(''); setForm({ ...FORM_VAZIO }); };
  const abrirBaixa = (s) => { setErro(''); setAviso(''); setForma(FORMAS_BALCAO[0]); setBaixa(s); };

  async function salvarSocio(e) {
    e.preventDefault();
    setErro('');
    setSalvando(true);
    try {
      const novo = await cadastrarAssociado(form);
      setForm(null);
      setAviso(`${novo.nome} cadastrado(a) com a matrícula #${novo.matricula}.`);
      await carregar();
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarBaixa() {
    setErro('');
    setSalvando(true);
    try {
      await registrarPagamentoMensalidade(baixa.pendente.id, forma);
      setAviso(`Baixa registrada: ${baixa.nome} · ${formatarCompetencia(baixa.pendente.competencia)} (${forma}).`);
      setBaixa(null);
      await carregar();
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  const ehDependente = form?.categoria === 'Dependente';

  return (
    <main className="pagina pagina-larga">
      <div className="assoc__topo">
        <h1>Gestão de sócios</h1>
        <button className="btn btn-primario" onClick={abrirCadastro}><Plus size={18} /> Novo sócio</button>
      </div>

      {aviso && <div className="msg-ok">{aviso}</div>}

      <div className="assoc__chips">
        {['Todos', ...CATEGORIAS].map((c) => (
          <button key={c} className={`assoc__chip${filtro === c ? ' ativo' : ''}`} onClick={() => setFiltro(c)}>
            {c} <span>{contar(c)}</span>
          </button>
        ))}
      </div>

      <section className="card">
        <div className="assoc__busca">
          <Search size={16} />
          <input placeholder="Buscar por nome ou matrícula" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>

        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr><th>Nome</th><th>Matrícula</th><th>Vínculo</th><th>Mensalidade</th><th>Ação</th></tr>
            </thead>
            <tbody>
              {visiveis.map((s) => (
                <tr key={s.id}>
                  <td>{s.nome}{s.tipo === 'dependente' && <div className="suave">{s.parentesco} de {s.titularNome}</div>}</td>
                  <td>#{s.matricula}</td>
                  <td>{s.categoria}</td>
                  <td>
                    {s.tipo === 'dependente'
                      ? <span className="badge badge-neutro">VIA TITULAR</span>
                      : s.pendente
                        ? <span className="badge badge-pendente">PENDENTE · {formatarCompetencia(s.pendente.competencia)}</span>
                        : <span className="badge badge-ok">EM DIA</span>}
                  </td>
                  <td>
                    {s.pendente && (
                      <button className="btn btn-destaque btn-pequeno" onClick={() => abrirBaixa(s)}>Baixa manual</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visiveis.length === 0 && <p className="vazio">Nenhum sócio encontrado.</p>}
        </div>
      </section>

      {/* Modal: cadastro de titular ou dependente */}
      {form && (
        <div className="overlay" onClick={() => !salvando && setForm(null)}>
          <form className="modal-box" onClick={(e) => e.stopPropagation()} onSubmit={salvarSocio}>
            <h2 style={{ marginBottom: 14 }}>Novo sócio</h2>
            <div className="campo">
              <label htmlFor="cat">Vínculo</label>
              <select id="cat" value={form.categoria} onChange={(e) => atualizar('categoria', e.target.value)}>
                {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="campo">
              <label htmlFor="nome">Nome completo</label>
              <input id="nome" value={form.nome} onChange={(e) => atualizar('nome', e.target.value)} required />
            </div>
            <div className="campo">
              <label htmlFor="cpf">CPF</label>
              <input id="cpf" inputMode="numeric" placeholder="000.000.000-00" value={form.cpf} onChange={(e) => atualizar('cpf', mascararCpf(e.target.value))} required />
            </div>
            {ehDependente ? (
              <>
                <div className="campo">
                  <label htmlFor="tit">Titular responsável</label>
                  <select id="tit" value={form.titularId} onChange={(e) => atualizar('titularId', e.target.value)} required>
                    <option value="">Selecione…</option>
                    {titulares.map((t) => <option key={t.id} value={t.id}>{t.nome} (#{t.matricula})</option>)}
                  </select>
                </div>
                <div className="campo">
                  <label htmlFor="par">Parentesco</label>
                  <select id="par" value={form.parentesco} onChange={(e) => atualizar('parentesco', e.target.value)}>
                    {PARENTESCOS.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </div>
              </>
            ) : (
              <div className="campo">
                <label htmlFor="mat">Matrícula (deixe vazio para gerar automaticamente)</label>
                <input id="mat" value={form.matricula} onChange={(e) => atualizar('matricula', e.target.value)} />
              </div>
            )}
            {erro && <div className="msg-erro">{erro}</div>}
            <div className="assoc__acoes">
              <button type="button" className="btn btn-secundario" onClick={() => setForm(null)} disabled={salvando}>Cancelar</button>
              <button className="btn btn-primario" disabled={salvando}>{salvando ? 'Salvando…' : 'Cadastrar'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: baixa manual de pagamento presencial */}
      {baixa && (
        <div className="overlay" onClick={() => !salvando && setBaixa(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 6 }}>Baixa manual</h2>
            <p className="suave" style={{ marginBottom: 14 }}>
              {baixa.nome} · mensalidade {formatarCompetencia(baixa.pendente.competencia)} · <strong>{formatarMoeda(baixa.pendente.valor)}</strong>
            </p>
            <div className="campo">
              <label htmlFor="forma">Forma de pagamento no balcão</label>
              <select id="forma" value={forma} onChange={(e) => setForma(e.target.value)}>
                {FORMAS_BALCAO.map((f) => <option key={f}>{f}</option>)}
              </select>
            </div>
            {erro && <div className="msg-erro">{erro}</div>}
            <div className="assoc__acoes">
              <button className="btn btn-secundario" onClick={() => setBaixa(null)} disabled={salvando}>Cancelar</button>
              <button className="btn btn-destaque" onClick={confirmarBaixa} disabled={salvando}>{salvando ? 'Registrando…' : 'Confirmar pagamento'}</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}