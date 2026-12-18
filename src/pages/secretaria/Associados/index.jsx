import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, Plus, Printer, Search, Settings2 } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { CarteiraFace, CarteiraImpressao } from '../../../components/carteira-card';
import {
  formatarCompetencia, formatarMoeda, listarFamilia, listarSocios,
  obterModeloCarteira, registrarPagamentoMensalidade,
} from '../../../services/api';
import { CATEGORIAS, CLASSE_STATUS, FORMAS_PAGAMENTO, ROTULO_STATUS } from '../../../services/mockData';
import FichaAssociado from './FichaAssociado';
import ModeloCarteira from './ModeloCarteira';
import './styles.css';

const FORMAS_BALCAO = [FORMAS_PAGAMENTO.DINHEIRO, FORMAS_PAGAMENTO.CARTAO, FORMAS_PAGAMENTO.CORTESIA];

export default function Associados() {
  const { usuario } = useAuth();
  const [params] = useSearchParams();
  const [socios, setSocios] = useState([]);
  const [modelo, setModelo] = useState(null);
  const [filtro, setFiltro] = useState('Todos');
  const [busca, setBusca] = useState(params.get('busca') || '');
  const [ficha, setFicha] = useState(null);                  // { id } (id null = novo sócio)
  const [baixa, setBaixa] = useState(null);                  // sócio escolhido para baixa manual
  const [forma, setForma] = useState(FORMAS_BALCAO[0]);
  const [modeloAberto, setModeloAberto] = useState(false);
  const [janelaCarteira, setJanelaCarteira] = useState(null); // sócio cuja carteira será impressa
  const [impressao, setImpressao] = useState(null);          // { itens, modo }
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    const [lista, m] = await Promise.all([listarSocios(), obterModeloCarteira()]);
    setSocios(lista);
    setModelo(m);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);

  const fimImpressao = useCallback(() => setImpressao(null), []);

  const contar = (cat) => (cat === 'Todos' ? socios.length : socios.filter((s) => s.categoria === cat).length);

  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase();
    const dig = t.replace(/\D/g, '');
    return socios.filter(
      (s) => (filtro === 'Todos' || s.categoria === filtro) &&
        (!t || s.nome.toLowerCase().includes(t) || s.matricula.toLowerCase().includes(t) ||
          (dig.length >= 3 && (s.cpf || '').replace(/\D/g, '').includes(dig)))
    );
  }, [socios, filtro, busca]);

  function abrirBaixa(s) { setErro(''); setAviso(''); setForma(FORMAS_BALCAO[0]); setBaixa(s); }

  async function confirmarBaixa() {
    setErro('');
    setSalvando(true);
    try {
      await registrarPagamentoMensalidade(baixa.pendente.id, forma, usuario.nome);
      setAviso(`Baixa registrada: ${baixa.nome} · ${formatarCompetencia(baixa.pendente.competencia)} (${forma}).`);
      setBaixa(null);
      await carregar();
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  // Monta a lista de carteiras (só a do sócio ou toda a família) e dispara a impressão
  async function imprimir(pessoa, escopo, modo) {
    const raizId = pessoa.tipo === 'titular' ? pessoa.id : pessoa.titularId;
    const lista = escopo === 'familia' ? await listarFamilia(raizId) : [pessoa];
    const itens = lista.map((p) => ({
      pessoa: p,
      titular: p.tipo === 'dependente' ? socios.find((s) => s.id === p.titularId) || null : null,
    }));
    setJanelaCarteira(null);
    setImpressao({ itens, modo });
  }

  return (
    <main className="pagina pagina-larga">
      <div className="assoc__topo">
        <h1>Gestão de sócios</h1>
        <div className="assoc__topo-acoes">
          <button className="btn btn-secundario" onClick={() => setModeloAberto(true)}>
            <Settings2 size={18} /> Modelo da carteira
          </button>
          <button className="btn btn-primario" onClick={() => { setAviso(''); setFicha({ id: null }); }}>
            <Plus size={18} /> Novo associado
          </button>
        </div>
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
          <input placeholder="Buscar por nome, matrícula ou CPF" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>

        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr><th>Nome</th><th>Matrícula</th><th>Vínculo</th><th>Situação</th><th>Mensalidade</th><th>Ações</th></tr>
            </thead>
            <tbody>
              {visiveis.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="assoc__nome-cel">
                      <span className="assoc__avatar">{s.foto ? <img src={s.foto} alt="" /> : s.nome.charAt(0)}</span>
                      <div>
                        {s.nome}
                        {s.tipo === 'dependente' && <div className="suave">{s.parentesco} de {s.titularNome}</div>}
                      </div>
                    </div>
                  </td>
                  <td>#{s.matricula}</td>
                  <td>{s.categoria}</td>
                  <td><span className={`badge ${CLASSE_STATUS[s.status] || 'badge-neutro'}`}>{(ROTULO_STATUS[s.status] || s.status).toUpperCase()}</span></td>
                  <td>
                    {s.tipo === 'dependente'
                      ? <span className="badge badge-neutro">VIA TITULAR</span>
                      : s.pendente
                        ? <span className="badge badge-pendente">PENDENTE · {formatarCompetencia(s.pendente.competencia)}</span>
                        : <span className="badge badge-ok">EM DIA</span>}
                  </td>
                  <td>
                    <div className="assoc__acoes-linha">
                      <button className="btn btn-secundario btn-pequeno" onClick={() => { setAviso(''); setFicha({ id: s.id }); }}>
                        <FileText size={14} /> Ficha
                      </button>
                      <button className="btn btn-secundario btn-pequeno" onClick={() => setJanelaCarteira(s)}>
                        <Printer size={14} /> Carteira
                      </button>
                      {s.pendente && (
                        <button className="btn btn-destaque btn-pequeno" onClick={() => abrirBaixa(s)}>Baixa manual</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visiveis.length === 0 && <p className="vazio">Nenhum sócio encontrado.</p>}
        </div>
      </section>

      {/* Ficha completa (abas) */}
      {ficha && (
        <FichaAssociado
          id={ficha.id}
          socios={socios}
          operador={usuario.nome}
          onFechar={() => setFicha(null)}
          onAtualizado={carregar}
        />
      )}

      {/* Configuração da arte da carteira */}
      {modeloAberto && modelo && (
        <ModeloCarteira
          modelo={modelo}
          onSalvo={(m) => { setModelo(m); setModeloAberto(false); setAviso('Modelo da carteira atualizado.'); }}
          onFechar={() => setModeloAberto(false)}
        />
      )}

      {/* Escolha do que imprimir */}
      {janelaCarteira && (
        <JanelaCarteira
          pessoa={janelaCarteira}
          socios={socios}
          modelo={modelo}
          onFechar={() => setJanelaCarteira(null)}
          onImprimir={(escopo, modo) => imprimir(janelaCarteira, escopo, modo)}
        />
      )}

      {impressao && (
        <CarteiraImpressao itens={impressao.itens} modelo={modelo} modo={impressao.modo} onConcluir={fimImpressao} />
      )}

      {/* Baixa manual de pagamento presencial */}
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

// Janela "Carteira": pré-visualização + escolha de escopo e formato de impressão
function JanelaCarteira({ pessoa, socios, modelo, onFechar, onImprimir }) {
  const [escopo, setEscopo] = useState('individual');
  const [modo, setModo] = useState('cartao');
  const raizId = pessoa.tipo === 'titular' ? pessoa.id : pessoa.titularId;
  const qtdFamilia = socios.filter((s) => s.id === raizId || s.titularId === raizId).length;
  const titular = pessoa.tipo === 'dependente' ? socios.find((s) => s.id === pessoa.titularId) : null;

  const opcao = (valor, atual, set, rotulo) => (
    <label className={`imp-opcao${atual === valor ? ' ativa' : ''}`}>
      <input type="radio" checked={atual === valor} onChange={() => set(valor)} /> {rotulo}
    </label>
  );

  return (
    <div className="overlay" onClick={onFechar}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <h2 style={{ marginBottom: 4 }}>Carteira · {pessoa.nome}</h2>
        <p className="suave">Pré-visualização (frente e verso)</p>
        <div className="imp-previa">
          <CarteiraFace pessoa={pessoa} titular={titular} lado="frente" modelo={modelo || undefined} />
          <CarteiraFace pessoa={pessoa} titular={titular} lado="verso" modelo={modelo || undefined} />
        </div>

        <div className="imp-opcoes">
          {opcao('individual', escopo, setEscopo, 'Somente esta carteira')}
          {opcao('familia', escopo, setEscopo, `Toda a família (${qtdFamilia} carteira${qtdFamilia > 1 ? 's' : ''})`)}
        </div>
        <div className="imp-opcoes">
          {opcao('cartao', modo, setModo, 'Cartão 85,6 × 54 mm (uma face por página)')}
          {opcao('a4', modo, setModo, 'Folha A4 (frente e verso lado a lado, para recortar)')}
        </div>

        <div className="assoc__acoes">
          <button className="btn btn-secundario" onClick={onFechar}>Fechar</button>
          <button className="btn btn-destaque" onClick={() => onImprimir(escopo, modo)}>
            <Printer size={18} /> Imprimir Carteira (Frente e Verso)
          </button>
        </div>
      </div>
    </div>
  );
}