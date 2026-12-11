import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CreditCard, LifeBuoy, LogOut, Ticket } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import PixModal from '../../../components/pix-modal';
import {
  formatarCompetencia, formatarData, formatarMoeda, listarMensalidades,
  obterAssociado, registrarPagamentoMensalidade,
} from '../../../services/api';
import { SUPORTE_WHATSAPP } from '../../../services/mockData';
import './styles.css';

export default function HomePage() {
  const { usuario, sair } = useAuth();
  const navigate = useNavigate();
  const [titular, setTitular] = useState(null);
  const [mensalidades, setMensalidades] = useState([]);
  const [pagando, setPagando] = useState(null); // mensalidade sendo paga no modal

  const carregar = useCallback(async () => {
    const [t, m] = await Promise.all([
      obterAssociado(usuario.id),
      listarMensalidades({ titularId: usuario.id }),
    ]);
    setTitular(t);
    setMensalidades(m);
  }, [usuario.id]);

  useEffect(() => { carregar(); }, [carregar]);

  // A lista vem do mais novo para o mais antigo; a "em aberto" é a pendente mais antiga
  const aberta = [...mensalidades].reverse().find((m) => m.status === 'PENDENTE');
  const pagas = mensalidades.filter((m) => m.status === 'PAGO');

  async function confirmarPix() {
    await registrarPagamentoMensalidade(pagando.id, 'Pix');
    await carregar();
  }

  return (
    <main className="pagina">
      <header className="home__topo">
        <div>
          <h1>Olá, {usuario.nome}</h1>
          <p><span className="badge badge-neutro">{titular?.categoria || '…'}</span></p>
        </div>
        <button className="home__sair" onClick={sair} aria-label="Sair"><LogOut size={18} /></button>
      </header>

      <section className="home__mensalidade">
        {aberta ? (
          <>
            <small>Mensalidade em aberto</small>
            <div className="home__competencia">{formatarCompetencia(aberta.competencia)}</div>
            <div className="home__valor">{formatarMoeda(aberta.valor)}</div>
            <div className="home__venc">Vencimento: {formatarData(aberta.vencimento)}</div>
            <button className="btn btn-destaque btn-bloco" onClick={() => setPagando(aberta)}>
              Pagar Mensalidade (Pix)
            </button>
          </>
        ) : (
          <>
            <small>Situação</small>
            <div className="home__valor" style={{ fontSize: '1.6rem' }}>Mensalidades em dia</div>
            <div className="home__venc" style={{ marginBottom: 0 }}>Nenhum pagamento pendente.</div>
          </>
        )}
      </section>

      <section className="home__atalhos">
        <button className="home__atalho" onClick={() => navigate('/associado/convites')}><Ticket />Novo Convite</button>
        <button className="home__atalho" onClick={() => navigate('/associado/carteiras')}><CreditCard />Carteiras Digitais</button>
        <button className="home__atalho" onClick={() => window.open(`https://wa.me/${SUPORTE_WHATSAPP}`, '_blank')}><LifeBuoy />Suporte Secretaria</button>
      </section>

      <section className="card">
        <h2 className="home__titulo">Histórico de mensalidades pagas</h2>
        {pagas.length === 0 && <p className="vazio">Nenhum pagamento registrado ainda.</p>}
        {pagas.map((m) => (
          <div className="home__item" key={m.id}>
            <div>
              <strong>{formatarCompetencia(m.competencia)}</strong>
              <small>Pago em {formatarData(m.pagoEm)} · {m.forma}</small>
            </div>
            <div style={{ textAlign: 'right' }}>
              <strong>{formatarMoeda(m.valor)}</strong><br />
              <span className="badge badge-ok">PAGO</span>
            </div>
          </div>
        ))}
      </section>

      {pagando && (
        <PixModal
          titulo="Pagar mensalidade"
          descricao={`Competência ${formatarCompetencia(pagando.competencia)}`}
          valor={pagando.valor}
          referencia={`mensalidade-${pagando.competencia}`}
          onConfirmar={confirmarPix}
          onFechar={() => setPagando(null)}
        />
      )}
    </main>
  );
}