import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { resetarDadosDemo } from '../../services/api';
import logo from '../../assets/logo-cmc.png';
import './styles.css';

const ROTAS = { associado: '/associado', secretaria: '/secretaria' };

export default function LoginPage() {
  const { usuario, entrar } = useAuth();
  const navigate = useNavigate();
  const [perfil, setPerfil] = useState('associado');
  const [identificador, setIdentificador] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [carregando, setCarregando] = useState(false);

  // Quem já está logado vai direto para a sua área
  if (usuario) return <Navigate to={ROTAS[usuario.perfil]} replace />;

  async function efetuar(credenciais) {
    setErro('');
    setAviso('');
    setCarregando(true);
    try {
      const u = await entrar(credenciais);
      navigate(ROTAS[u.perfil], { replace: true });
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }

  function trocarPerfil(novo) {
    setPerfil(novo);
    setIdentificador('');
    setSenha('');
    setErro('');
  }

  // Botões de apresentação: preenchem os campos e já entram
  function rapido(p, ident, sen) {
    setPerfil(p);
    setIdentificador(ident);
    setSenha(sen);
    efetuar({ perfil: p, identificador: ident, senha: sen });
  }

  function restaurar() {
    resetarDadosDemo();
    setAviso('Dados de demonstração restaurados.');
  }

  return (
    <main className="login">
      <div className="login__caixa">
        <div className="login__marca">
          <img className="login__logo" src={logo} alt="Logo do Centro Marechal Cantuária" />
          <h1>Clube CMC</h1>
          <p>Centro Marechal Cantuária · 6ª Região Militar</p>
        </div>

        <div className="card">
          <div className="login__abas" role="tablist">
            <button type="button" role="tab" className={`login__aba${perfil === 'associado' ? ' ativa' : ''}`} onClick={() => trocarPerfil('associado')}>Associado</button>
            <button type="button" role="tab" className={`login__aba${perfil === 'secretaria' ? ' ativa' : ''}`} onClick={() => trocarPerfil('secretaria')}>Secretaria</button>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); efetuar({ perfil, identificador, senha }); }}>
            <div className="campo">
              <label htmlFor="ident">{perfil === 'associado' ? 'CPF ou matrícula militar' : 'Usuário'}</label>
              <input id="ident" value={identificador} onChange={(e) => setIdentificador(e.target.value)} autoComplete="username" required />
            </div>
            <div className="campo">
              <label htmlFor="senha">Senha</label>
              <input id="senha" type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" required />
            </div>
            {erro && <div className="msg-erro">{erro}</div>}
            {aviso && <div className="msg-ok">{aviso}</div>}
            <button className="btn btn-primario btn-bloco" disabled={carregando}>
              {carregando ? 'Entrando…' : 'Entrar'}
            </button>
          </form>

          {/* Área de demonstração: remover quando houver autenticação real */}
          <div className="login__rapido">
            <small>Acesso rápido para apresentação</small>
            <button className="btn btn-destaque" disabled={carregando} onClick={() => rapido('associado', '0142', '1234')}>Entrar como Associado Teste</button>
            <button className="btn btn-secundario" disabled={carregando} onClick={() => rapido('secretaria', 'secretaria', 'admin123')}>Entrar como Secretaria</button>
            <button type="button" className="login__reset" onClick={restaurar}>Restaurar dados de demonstração</button>
          </div>
        </div>
      </div>
    </main>
  );
}