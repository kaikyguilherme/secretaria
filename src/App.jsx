import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { LogOut } from 'lucide-react';   
import { useAuth } from './context/AuthContext';
import BotaoNav from './components/botao-nav';
import LoginPage from './pages/loginPage';
import HomePage from './pages/associados/HomePage';
import ConvitesPage from './pages/associados/ConvitesPage';
import CarteirasPage from './pages/associados/CarteirasPage';
import DashBoard from './pages/secretaria/DashBoard';
import Associados from './pages/secretaria/Associados';

// Para onde enviar cada perfil depois do login
const destinoInicial = (u) =>
  !u ? '/login' : u.perfil === 'secretaria' ? '/secretaria' : '/associado';

// Bloqueia rotas: sem sessão -> login; perfil errado -> sua própria área
function RotaProtegida({ perfil }) {
  const { usuario } = useAuth();
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.perfil !== perfil) return <Navigate to={destinoInicial(usuario)} replace />;
  return <Outlet />;
}

// Área do sócio: conteúdo + barra de navegação inferior fixa
function LayoutAssociado() {
  return (
    <>
      <Outlet />
      <BotaoNav />
    </>
  );
}

// Área da secretaria: barra superior com navegação
function LayoutSecretaria() {
  const { sair } = useAuth();
  const classe = ({ isActive }) => (isActive ? 'ativo' : '');
  return (
    <>
      <header className="topo-secretaria">
        <span className="marca">Clube CMC · Secretaria</span>
        <nav>
          <NavLink to="/secretaria" end className={classe}>Painel</NavLink>
          <NavLink to="/secretaria/associados" className={classe}>Associados</NavLink>
        </nav>
        <button className="btn btn-secundario btn-pequeno" onClick={sair}>
          <LogOut size={16} /> Sair
        </button>
      </header>
      <Outlet />
    </>
  );
}

export default function App() {
  const { usuario } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RotaProtegida perfil="associado" />}>
        <Route path="/associado" element={<LayoutAssociado />}>
          <Route index element={<HomePage />} />
          <Route path="convites" element={<ConvitesPage />} />
          <Route path="carteiras" element={<CarteirasPage />} />
        </Route>
      </Route>

      <Route element={<RotaProtegida perfil="secretaria" />}>
        <Route path="/secretaria" element={<LayoutSecretaria />}>
          <Route index element={<DashBoard />} />
          <Route path="associados" element={<Associados />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to={destinoInicial(usuario)} replace />} />
    </Routes>
  );
}