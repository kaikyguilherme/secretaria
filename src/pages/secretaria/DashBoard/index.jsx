import { useEffect, useMemo, useState } from 'react';
import { Banknote, Clock, Search, Ticket, Users } from 'lucide-react';
import { carregarPainel, formatarData, formatarMoeda, nomeMesCompleto } from '../../../services/api';
import { competenciaAtual } from '../../../services/mockData';
import './styles.css';

export default function DashBoard() {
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
    <main className="pagina pagina-larga">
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
    </main>
  );
}