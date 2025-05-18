import { useQuery } from "@tanstack/react-query";

type User = {
  id: number;
  username: string;
  account_id: number;
};

export function useAuth() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/auth/me"],
    queryFn: async () => {
      const response = await fetch("/api/auth/me");
      if (!response.ok) {
        if (response.status === 401) {
          return null;
        }
        throw new Error("Falha ao buscar usuário");
      }
      const data = await response.json();
      return data.user as User;
    },
    retry: false
  });

  return {
    user: data,
    isLoading,
    error,
    isAuthenticated: !!data
  };
}