import React, { createContext, useContext, ReactNode, useState, useEffect } from 'react';
import { useLocation } from 'wouter';

type SessionContextType = {
  sessionId: string | null;
  setSessionId: (id: string | null) => void;
  getSessionPath: (path: string) => string;
};

const SessionContext = createContext<SessionContextType | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [location] = useLocation();

  // Extrair sessionId da URL se existir
  useEffect(() => {
    const sessionMatch = location.match(/\/session\/([^\/]+)/);
    if (sessionMatch && sessionMatch[1]) {
      setSessionId(sessionMatch[1]);
    } else if (!location.includes('/session/')) {
      setSessionId(null);
    }
  }, [location]);

  // Função para gerar URLs com sessionId quando necessário
  const getSessionPath = (path: string): string => {
    if (!sessionId) return path;

    // Se o caminho já começa com /, remover para evitar duplicação
    const normalizedPath = path.startsWith('/') ? path.substring(1) : path;
    
    return `/session/${sessionId}/${normalizedPath}`;
  };

  const value = {
    sessionId,
    setSessionId,
    getSessionPath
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