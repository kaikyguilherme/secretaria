import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import CarteiraCard from '../../../components/carteira-card';
import { listarFamilia } from '../../../services/api';
import './styles.css';

export default function CarteirasPage() {
  const { usuario } = useAuth();
  const [familia, setFamilia] = useState([]); // [titular, ...dependentes]
  const [selecionadoId, setSelecionadoId] = useState(usuario.id);

  useEffect(() => { listarFamilia(usuario.id).then(setFamilia); }, [usuario.id]);

  const titular = familia[0];
  const selecionado = familia.find((p) => p.id === selecionadoId) || titular;

  function abrir(id) {
    setSelecionadoId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (!selecionado) return <main className="pagina"><p className="vazio">Carregando…</p></main>;

  return (
    <main className="pagina">
      <h1 className="carteiras__titulo">Carteiras digitais</h1>
      <CarteiraCard key={selecionado.id} pessoa={selecionado} titular={titular} />

      <section className="card">
        <h2 className="carteiras__sub">Minha família</h2>
        {familia.map((p) => (
          <div className={`carteiras__item${p.id === selecionado.id ? ' atual' : ''}`} key={p.id}>
            <span className="carteiras__avatar">{p.nome.charAt(0)}</span>
            <div className="carteiras__info">
              <strong>{p.nome}</strong>
              <small>{p.tipo === 'titular' ? 'Titular' : p.parentesco} · #{p.matricula}</small>
            </div>
            <button className="btn btn-secundario btn-pequeno" onClick={() => abrir(p.id)}>Abrir carteira</button>
          </div>
        ))}
      </section>
    </main>
  );
}