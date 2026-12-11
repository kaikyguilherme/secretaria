import { createContext, useCallback, useContext, useState } from 'react';
import { autenticar } from '../services/api';

const CHAVE_SESSAO = 'clubecmc_sessao_v1';
const AuthContext = createContext(null);

function lerSessao() {
  try { return JSON.parse(localStorage.getItem(CHAVE_SESSAO)); } catch { return null; }
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(lerSessao);

  // credenciais: { perfil: 'associado' | 'secretaria', identificador, senha }
  const entrar = useCallback(async (credenciais) => {
    const u = await autenticar(credenciais);
    localStorage.setItem(CHAVE_SESSAO, JSON.stringify(u));
    setUsuario(u);
    return u;
  }, []);

  const sair = useCallback(() => {
    localStorage.removeItem(CHAVE_SESSAO);
    setUsuario(null);
  }, []);

  return <AuthContext.Provider value={{ usuario, entrar, sair }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return ctx;
}