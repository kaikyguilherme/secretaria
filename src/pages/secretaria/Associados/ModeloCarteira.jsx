import { useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import { CarteiraFace } from '../../../components/carteira-card';
import { processarImagem, salvarModeloCarteira } from '../../../services/api';

// Dados fictícios só para a secretaria ver como os dados ficam sobre a arte
const AMOSTRA = {
  id: 'amostra', nome: 'Nome do Associado Exemplo', matricula: '0000', tipo: 'titular',
  categoria: 'Militar da Ativa', postoGraduacao: 'Subtenente', om: 'Quartel de Amaralina',
  tipoSanguineo: 'O', fatorRh: '+', validade: '12/2027', status: 'ATIVO', foto: '',
};

export default function ModeloCarteira({ modelo, onSalvo, onFechar }) {
  const [rascunho, setRascunho] = useState({ ...modelo });
  const [lado, setLado] = useState('frente');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function escolher(e, campo) {
    const arquivo = e.target.files?.[0];
    e.target.value = '';
    if (!arquivo) return;
    setErro('');
    try {
      // 1012 x 638 px = 85,6 x 54 mm a 300 dpi
      const url = await processarImagem(arquivo, { largura: 1012, altura: 638, qualidade: 0.85 });
      setRascunho((r) => ({ ...r, [campo]: url }));
      setLado(campo);
    } catch (err) {
      setErro(err.message);
    }
  }

  async function salvar() {
    setErro('');
    setSalvando(true);
    try {
      await salvarModeloCarteira(rascunho);
      onSalvo(rascunho);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  const bloco = (campo, titulo) => (
    <div className="modelo-bloco">
      <strong>{titulo}</strong>
      <span className="suave">{rascunho[campo] ? 'Arte enviada' : 'Usando a arte padrão'}</span>
      <div className="modelo-botoes">
        <label className="btn btn-secundario btn-pequeno">
          <Upload size={14} /> Enviar imagem
          <input type="file" accept="image/*" hidden onChange={(e) => escolher(e, campo)} />
        </label>
        {rascunho[campo] && (
          <button type="button" className="btn btn-secundario btn-pequeno" onClick={() => setRascunho((r) => ({ ...r, [campo]: null }))}>
            <Trash2 size={14} /> Usar padrão
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="overlay" onClick={() => !salvando && onFechar()}>
      <div className="modal-box ficha-box" onClick={(e) => e.stopPropagation()}>
        <div className="ficha-cab">
          <div>
            <h2>Modelo da carteira</h2>
            <p className="suave">Envie a arte pronta (frente e verso). Os dados do sócio são colocados por cima automaticamente.</p>
          </div>
          <button type="button" className="ficha-fechar" onClick={onFechar} aria-label="Fechar"><X size={18} /></button>
        </div>

        <div className="modelo-blocos">
          {bloco('frente', 'Arte da frente')}
          {bloco('verso', 'Arte do verso')}
        </div>

        <div className="campo" style={{ maxWidth: 260 }}>
          <label htmlFor="cor-texto">Cor dos textos sobre a arte</label>
          <select id="cor-texto" value={rascunho.corTexto} onChange={(e) => setRascunho((r) => ({ ...r, corTexto: e.target.value }))}>
            <option value="claro">Claro (para arte escura)</option>
            <option value="escuro">Escuro (para arte clara)</option>
          </select>
        </div>

        <p className="suave" style={{ marginBottom: 10 }}>
          Use imagens na proporção 85,6 × 54 mm (ex.: 1012 × 638 px). Outras proporções são cortadas no centro.
          O texto só aparece sobre a arte enviada, então deixe os espaços livres para foto, nome e QR Code.
        </p>

        <div className="modelo-abas">
          <button type="button" className={`btn btn-pequeno ${lado === 'frente' ? 'btn-primario' : 'btn-secundario'}`} onClick={() => setLado('frente')}>Frente</button>
          <button type="button" className={`btn btn-pequeno ${lado === 'verso' ? 'btn-primario' : 'btn-secundario'}`} onClick={() => setLado('verso')}>Verso</button>
        </div>
        <div className="imp-previa">
          <CarteiraFace pessoa={AMOSTRA} titular={null} lado={lado} modelo={rascunho} />
        </div>

        {erro && <div className="msg-erro" style={{ marginTop: 12 }}>{erro}</div>}

        <div className="ficha-rodape">
          <button type="button" className="btn btn-secundario" onClick={onFechar} disabled={salvando}>Cancelar</button>
          <button type="button" className="btn btn-primario" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar modelo'}</button>
        </div>
      </div>
    </div>
  );
}