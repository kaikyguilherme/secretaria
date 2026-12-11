import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import PixModal from '../../../components/pix-modal';
import { criarConvite, formatarData, formatarMoeda, hojeIso, listarConvites, mascararCpf } from '../../../services/api';
import { VALOR_CONVITE } from '../../../services/mockData';
import './styles.css';

const FORM_VAZIO = { visitante: '', cpf: '', dataVisita: '' };

export default function ConvitesPage() {
  const { usuario } = useAuth();
  const [form, setForm] = useState(FORM_VAZIO);
  const [convites, setConvites] = useState([]);
  const [erro, setErro] = useState('');
  const [pagando, setPagando] = useState(null); // dados do convite aguardando pagamento

  const carregar = useCallback(async () => setConvites(await listarConvites(usuario.id)), [usuario.id]);
  useEffect(() => { carregar(); }, [carregar]);

  const atualizar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  function enviar(e) {
    e.preventDefault();
    setErro('');
    if (form.visitante.trim().split(/\s+/).length < 2) return setErro('Informe o nome completo do visitante.');
    if (form.cpf.replace(/\D/g, '').length !== 11) return setErro('Informe um CPF com 11 dígitos.');
    if (!form.dataVisita || form.dataVisita < hojeIso()) return setErro('Escolha uma data de visita a partir de hoje.');
    setPagando({ ...form }); // abre o Pix; o convite só é salvo após o pagamento
  }

  async function confirmarPagamento() {
    await criarConvite({ titularId: usuario.id, ...pagando });
    await carregar();
    setForm(FORM_VAZIO);
  }

  return (
    <main className="pagina">
      <h1 className="convites__titulo">Convites para visitantes</h1>
      <p className="suave" style={{ marginBottom: 16 }}>Valor por convite: <strong>{formatarMoeda(VALOR_CONVITE)}</strong></p>

      <form className="card" onSubmit={enviar}>
        <div className="campo">
          <label htmlFor="visitante">Nome completo do visitante</label>
          <input id="visitante" value={form.visitante} onChange={(e) => atualizar('visitante', e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor="cpf">CPF do visitante</label>
          <input id="cpf" inputMode="numeric" placeholder="000.000.000-00" value={form.cpf} onChange={(e) => atualizar('cpf', mascararCpf(e.target.value))} />
        </div>
        <div className="campo">
          <label htmlFor="data">Data da visita</label>
          <input id="data" type="date" min={hojeIso()} value={form.dataVisita} onChange={(e) => atualizar('dataVisita', e.target.value)} />
        </div>
        {erro && <div className="msg-erro">{erro}</div>}
        <button className="btn btn-destaque btn-bloco">Criar convite e pagar</button>
      </form>

      <section className="card">
        <h2 className="convites__sub">Meus convites</h2>
        {convites.length === 0 && <p className="vazio">Você ainda não emitiu convites.</p>}
        {convites.map((c) => {
          const valido = c.dataVisita >= hojeIso();
          return (
            <div className="convites__item" key={c.id}>
              <div>
                <strong>{c.visitante}</strong>
                <small>Visita em {formatarData(c.dataVisita)} · {c.codigo}</small>
              </div>
              <span className={`badge ${valido ? 'badge-ok' : 'badge-neutro'}`}>{valido ? 'VÁLIDO' : 'EXPIRADO'}</span>
            </div>
          );
        })}
      </section>

      {pagando && (
        <PixModal
          titulo="Pagar convite"
          descricao={`${pagando.visitante} · visita em ${formatarData(pagando.dataVisita)}`}
          valor={VALOR_CONVITE}
          referencia="convite"
          onConfirmar={confirmarPagamento}
          onFechar={() => setPagando(null)}
        />
      )}
    </main>
  );
}