import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode } from 'lucide-react';
import './styles.css';

/**
 * Cartão oficial Clube CMC.
 * Props: pessoa (titular ou dependente) e titular (para mostrar "dependente de ...")
 */
export default function CarteiraCard({ pessoa, titular }) {
  const [qrAberto, setQrAberto] = useState(false);
  const ehDependente = pessoa.tipo === 'dependente';
  // Conteúdo do QR lido na portaria (depois, a portaria consulta a situação por este código)
  const valorQr = `CMC|${pessoa.matricula}|${pessoa.id}`;

  return (
    <>
      <article className="carteira">
        <div className="carteira__marca">
          <span className="carteira__logo">CLUBE CMC</span>
          <span className="carteira__sub">Centro Marechal Cantuária<br />6ª Região Militar</span>
        </div>

        <h2 className="carteira__nome">{pessoa.nome}</h2>
        <p className="carteira__categoria">
          {ehDependente
            ? `Dependente · ${pessoa.parentesco}${titular ? ` de ${titular.nome}` : ''}`
            : pessoa.categoria}
        </p>

        <div className="carteira__dados">
          <div><span>Matrícula</span><strong>#{pessoa.matricula}</strong></div>
          <div><span>Validade</span><strong>{pessoa.validade}</strong></div>
          <div><span>Status</span><strong className="badge badge-ok">{pessoa.status}</strong></div>
        </div>

        <button className="btn btn-destaque" onClick={() => setQrAberto(true)}>
          <QrCode size={18} /> Exibir QR Code da Portaria
        </button>
      </article>

      {qrAberto && (
        <div className="overlay" onClick={() => setQrAberto(false)}>
          <div className="modal-box qr-portaria" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h2>{pessoa.nome}</h2>
            <p>Matrícula #{pessoa.matricula} · {pessoa.status}</p>
            <div className="qr-portaria__img"><QRCodeSVG value={valorQr} size={220} /></div>
            <p>Aumente o brilho da tela e apresente na portaria.</p>
            <button className="btn btn-primario btn-bloco" onClick={() => setQrAberto(false)}>Fechar</button>
          </div>
        </div>
      )}
    </>
  );
}