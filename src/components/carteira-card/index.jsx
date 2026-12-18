import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, RotateCw } from 'lucide-react';
import { obterModeloCarteira } from '../../services/api';
import { ROTULO_STATUS } from '../../services/mockData';
import './styles.css';

/**
 * POSIÇÃO DOS DADOS SOBRE A ARTE.
 * Valores em % do tamanho do cartão (left/top/width). Se a sua arte tiver
 * os espaços em outros lugares, ajuste os números aqui e salve.
 */
const LAYOUT = {
  frente: {
    marca:     { left: '5%',  top: '8%' },
    foto:      { left: '5%',  top: '26%', width: '23%' },
    nome:      { left: '32%', top: '25%', width: '63%' },
    categoria: { left: '32%', top: '47%', width: '63%' },
    matricula: { left: '32%', top: '62%', width: '30%' },
    validade:  { left: '64%', top: '62%', width: '31%' },
    situacao:  { left: '32%', top: '78%', width: '30%' },
  },
  verso: {
    marca:     { left: '5%',  top: '86%' },
    nome:      { left: '5%',  top: '12%', width: '54%' },
    matricula: { left: '5%',  top: '36%', width: '24%' },
    sangue:    { left: '33%', top: '36%', width: '24%' },
    validade:  { left: '5%',  top: '62%', width: '24%' },
    qr:        { left: '63%', top: '16%', width: '32%' },
  },
};

const rotuloSangue = (p) => (p.tipoSanguineo ? `${p.tipoSanguineo}${p.fatorRh || ''}` : '—');

function linhaCategoria(p) {
  if (p.tipo === 'dependente') return `Dependente${p.parentesco ? ` · ${p.parentesco}` : ''}`;
  return [p.postoGraduacao, p.categoria].filter(Boolean).join(' · ');
}

function Dado({ rotulo, valor, estilo, grande }) {
  return (
    <div className={`cart-dado${grande ? ' grande' : ''}`} style={estilo}>
      <small>{rotulo}</small>
      <strong>{valor}</strong>
    </div>
  );
}

/**
 * Uma face da carteira (frente ou verso).
 * modelo = { frente, verso, corTexto } (imagens em dataURL). Sem imagem, usa a arte padrão verde-escuro.
 */
export function CarteiraFace({ pessoa, titular, lado = 'frente', modelo }) {
  const arte = modelo?.[lado] || null;
  const L = LAYOUT[lado];
  const cor = arte && modelo?.corTexto === 'escuro' ? 'texto-escuro' : 'texto-claro';
  const valorQr = `CMC|${pessoa.matricula}|${pessoa.id}`; // conteúdo lido na portaria
  const sub = pessoa.tipo === 'dependente' ? (titular ? `Titular: ${titular.nome}` : '') : pessoa.om || '';

  return (
    <div className={`cart-face ${cor}${arte ? '' : ` padrao padrao-${lado}`}`}>
      {arte ? <img className="cart-arte" src={arte} alt="" /> : <span className="cart-deco" />}

      {!arte && (
        <div className="cart-marca" style={L.marca}>
          <strong>CLUBE CMC</strong>
          {lado === 'frente' && <span>Centro Marechal Cantuária · 6ª Região Militar</span>}
        </div>
      )}

      {lado === 'frente' ? (
        <>
          <div className="cart-foto" style={L.foto}>
            {pessoa.foto ? <img src={pessoa.foto} alt="" /> : <span>{pessoa.nome.charAt(0)}</span>}
          </div>
          <div className="cart-nome" style={L.nome}>{pessoa.nome}</div>
          <div className="cart-categoria" style={L.categoria}>
            {linhaCategoria(pessoa)}
            {sub && <small>{sub}</small>}
          </div>
          <Dado rotulo="Matrícula" valor={`#${pessoa.matricula}`} estilo={L.matricula} />
          <Dado rotulo="Validade" valor={pessoa.validade} estilo={L.validade} />
          <Dado rotulo="Situação" valor={ROTULO_STATUS[pessoa.status] || pessoa.status} estilo={L.situacao} />
        </>
      ) : (
        <>
          <div className="cart-nome pequeno" style={L.nome}>{pessoa.nome}</div>
          <Dado rotulo="Matrícula" valor={`#${pessoa.matricula}`} estilo={L.matricula} />
          <Dado rotulo="Sangue / RH" valor={rotuloSangue(pessoa)} estilo={L.sangue} grande />
          <Dado rotulo="Validade" valor={pessoa.validade} estilo={L.validade} />
          <div className="cart-qr" style={L.qr}>
            <QRCodeSVG value={valorQr} size={128} style={{ width: '100%', height: '100%' }} />
          </div>
        </>
      )}
    </div>
  );
}

/** Carteira exibida ao sócio: frente/verso + QR Code ampliado para a portaria. */
export default function CarteiraCard({ pessoa, titular, modelo: modeloProp }) {
  const [modelo, setModelo] = useState(null);
  const [lado, setLado] = useState('frente');
  const [qrAberto, setQrAberto] = useState(false);

  useEffect(() => {
    if (modeloProp) return undefined;
    let ativo = true;
    obterModeloCarteira().then((m) => { if (ativo) setModelo(m); });
    return () => { ativo = false; };
  }, [modeloProp]);

  const m = modeloProp || modelo;
  const valorQr = `CMC|${pessoa.matricula}|${pessoa.id}`;

  return (
    <>
      <div className="cart-wrap">
        {m ? <CarteiraFace pessoa={pessoa} titular={titular} lado={lado} modelo={m} /> : <div className="cart-face cart-carregando" />}
        <div className="cart-acoes">
          <button className="btn btn-secundario" onClick={() => setLado((l) => (l === 'frente' ? 'verso' : 'frente'))}>
            <RotateCw size={18} /> Ver {lado === 'frente' ? 'verso' : 'frente'}
          </button>
          <button className="btn btn-destaque" onClick={() => setQrAberto(true)}>
            <QrCode size={18} /> Exibir QR Code da Portaria
          </button>
        </div>
      </div>

      {qrAberto && (
        <div className="overlay" onClick={() => setQrAberto(false)}>
          <div className="modal-box qr-portaria" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h2>{pessoa.nome}</h2>
            <p>Matrícula #{pessoa.matricula} · {ROTULO_STATUS[pessoa.status] || pessoa.status}</p>
            <div className="qr-portaria__img"><QRCodeSVG value={valorQr} size={220} /></div>
            <p>Aumente o brilho da tela e apresente na portaria.</p>
            <button className="btn btn-primario btn-bloco" onClick={() => setQrAberto(false)}>Fechar</button>
          </div>
        </div>
      )}
    </>
  );
}

/**
 * Impressão (frente e verso). Monta a área de impressão, abre o diálogo do navegador
 * e avisa (onConcluir) quando terminar.
 *  itens: [{ pessoa, titular }]    modo: 'cartao' (85,6 x 54 mm, 1 face por página) | 'a4'
 */
export function CarteiraImpressao({ itens, modelo, modo = 'cartao', onConcluir }) {
  const fim = useRef(onConcluir);
  fim.current = onConcluir;

  useEffect(() => {
    document.body.classList.add('imprimindo-carteira');
    const aoTerminar = () => fim.current();
    window.addEventListener('afterprint', aoTerminar, { once: true });
    const t = setTimeout(() => window.print(), 400);
    return () => {
      clearTimeout(t);
      window.removeEventListener('afterprint', aoTerminar);
      document.body.classList.remove('imprimindo-carteira');
    };
  }, []);

  return createPortal(
    <div className={`area-impressao modo-${modo}`}>
      <style>
        {modo === 'a4' ? '@page { size: A4; margin: 10mm; }' : '@page { size: 85.6mm 54mm; margin: 0; }'}
      </style>
      {itens.map(({ pessoa, titular }) => (
        <div className="imp-par" key={pessoa.id}>
          <div className="imp-cartao"><CarteiraFace pessoa={pessoa} titular={titular} lado="frente" modelo={modelo} /></div>
          <div className="imp-cartao"><CarteiraFace pessoa={pessoa} titular={titular} lado="verso" modelo={modelo} /></div>
        </div>
      ))}
    </div>,
    document.body
  );
}