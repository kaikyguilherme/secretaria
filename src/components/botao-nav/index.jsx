import { NavLink } from 'react-router-dom';
import { CreditCard, Home, Ticket } from 'lucide-react';
import './styles.css';

const ITENS = [
  { to: '/associado', rotulo: 'Início', Icone: Home, end: true },
  { to: '/associado/convites', rotulo: 'Convites', Icone: Ticket },
  { to: '/associado/carteiras', rotulo: 'Carteiras', Icone: CreditCard },
];

// Barra de navegação inferior fixa da área do associado
export default function BotaoNav() {
  return (
    <nav className="botao-nav" aria-label="Navegação principal">
      {ITENS.map(({ to, rotulo, Icone, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `botao-nav__item${isActive ? ' ativo' : ''}`}
        >
          <span className="botao-nav__icone"><Icone size={20} /></span>
          {rotulo}
        </NavLink>
      ))}
    </nav>
  );
}