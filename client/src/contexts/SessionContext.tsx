import React, { createContext, useContext, ReactNode, useState, useEffect } from 'react';
import { useLocation } from 'wouter';

type SessionContextType = {
  accountId: string | null;
  setAccountId: (id: string | null) => void;
  isAccountRoute: () => boolean;
  getAccountPath: (path: string) => string;
};

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [accountId, setAccountId] = useState<string | null>(null);
  const [location] = useLocation();

  // Extrair accountId da URL se existir
  useEffect(() => {
    // Verificar se estamos em uma rota com accountId, como /1 ou /2
    const accountMatch = location.match(/^\/(\d+)(?:\/|$)/);
    if (accountMatch && accountMatch[1]) {
      setAccountId(accountMatch[1]);
    } else if (/^\/kanban|^\/stages|^\/$/.test(location)) {
      // Estamos em uma rota padrão sem accountId
      setAccountId(null);
    }
  }, [location]);

  // Verificar se estamos em uma rota de conta específica
  const isAccountRoute = (): boolean => {
    return accountId !== null;
  };

  // Função para gerar URLs com accountId
  const getAccountPath = (path: string): string => {
    if (!accountId) return path;

    // Se o path é vazio ou /, usar apenas o accountId
    if (!path || path === '/') return `/${accountId}`;
    
    // Se o caminho já começa com /, remover para evitar duplicação
    const normalizedPath = path.startsWith('/') ? path.substring(1) : path;
    
    return `/${accountId}/${normalizedPath}`;
  };

  const value = {
    accountId,
    setAccountId,
    isAccountRoute,
    getAccountPath
  };

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}