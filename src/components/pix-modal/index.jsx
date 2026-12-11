import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, X } from 'lucide-react';
import { formatarMoeda, gerarPix } from '../../services/api';
import './styles.css';

/**
 * Modal de pagamento Pix (simulado).
 * Props:
 *  - titulo, descricao: textos do topo
 *  - valor: número (ex.: 120)
 *  - referencia: texto sem espaços, usado para montar o código
 *  - onConfirmar: async () => salva o pagamento (chamada ao clicar em "Simular pagamento")
 *  - onFechar: fecha o modal
 */
export default function PixModal({ titulo, descricao, valor, referencia, onConfirmar, onFechar }) {
  const [etapa, setEtapa] = useState('aguardando'); // aguardando | processando | pago
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState('');
  const codigo = gerarPix(valor, referencia);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
    } catch {
      // Plano B para navegadores sem permissão de área de transferência
      const t = document.createElement('textarea');
      t.value = codigo;
      document.body.appendChild(t);
      t.select();
      document.execCommand('copy');
      t.remove();
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  }

  async function simularPagamento() {
    setErro('');
    setEtapa('processando');
    try {
      await new Promise((r) => setTimeout(r, 1200)); // "espera" o banco confirmar
      await onConfirmar();
      setEtapa('pago');
    } catch (e) {
      setErro(e.message || 'Não foi possível confirmar o pagamento.');
      setEtapa('aguardando');
    }
  }

  const podeFechar = etapa !== 'processando';

  return (
    <div className="overlay" onClick={() => podeFechar && onFechar()}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        {etapa === 'pago' ? (
          <div className="pix-modal__sucesso">
            <div className="pix-modal__check"><Check size={36} /></div>
            <h2>Pagamento confirmado!</h2>
            <p className="suave" style={{ margin: '6px 0 18px' }}>{formatarMoeda(valor)} recebido via Pix.</p>
            <button className="btn btn-primario btn-bloco" onClick={onFechar}>Concluir</button>
          </div>
        ) : (
          <>
            <div className="pix-modal__topo">
              <div>
                <h2>{titulo}</h2>
                {descricao && <p>{descricao}</p>}
              </div>
              <button className="pix-modal__fechar" onClick={onFechar} disabled={!podeFechar} aria-label="Fechar">
                <X size={18} />
              </button>
            </div>

            <div className="pix-modal__valor">{formatarMoeda(valor)}</div>
            <div className="pix-modal__qr"><QRCodeSVG value={codigo} size={190} /></div>

            <label className="suave" htmlFor="pix-codigo">Pix Copia e Cola</label>
            <textarea id="pix-codigo" className="pix-modal__codigo" readOnly value={codigo} />

            {erro && <div className="msg-erro" style={{ marginTop: 10 }}>{erro}</div>}

            <div className="pix-modal__acoes">
              <button className="btn btn-secundario" onClick={copiar}>
                {copiado ? <><Check size={18} /> Copiado!</> : <><Copy size={18} /> Copiar código</>}
              </button>
              <button className="btn btn-destaque" onClick={simularPagamento} disabled={etapa === 'processando'}>
                {etapa === 'processando' ? 'Confirmando…' : 'Simular pagamento'}
              </button>
            </div>
            <p className="pix-modal__aviso">Modo demonstração: nenhum valor real é cobrado.</p>
          </>
        )}
      </div>
    </div>
  );
}