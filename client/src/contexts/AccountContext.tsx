import { createContext, useContext, ReactNode } from 'react';
import { useRoute } from 'wouter';

type AccountContextType = {
  accountId: string;
};

const AccountContext = createContext<AccountContextType | undefined>(undefined);

export function AccountProvider({ children }: { children: ReactNode }) {
  // useRoute hook from wouter to get URL parameters
  const [match, params] = useRoute('/:accountId/(.*)');
  
  // Extract accountId from URL parameters or use default value
  const accountId = match ? (params as any).accountId : "1";

  return (
    <AccountContext.Provider value={{ accountId }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const context = useContext(AccountContext);
  if (context === undefined) {
    throw new Error('useAccount must be used within an AccountProvider');
  }
  return context;
} 