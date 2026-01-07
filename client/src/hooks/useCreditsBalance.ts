import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/authContext";

interface BalanceResponse {
  ok: boolean;
  owner: 'user' | 'anon' | 'none';
  balance: number;
  credits_per_translation: number;
}

export function useCreditsBalance() {
  const { session } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery<BalanceResponse>({
    queryKey: ['/api/balance', session?.access_token ? 'user' : 'anon'],
    queryFn: async () => {
      const headers: HeadersInit = {};
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }
      
      const res = await fetch('/api/balance', {
        headers,
        credentials: 'include',
        cache: 'no-store',
      });
      
      return res.json();
    },
    staleTime: 0,
    gcTime: 0,
  });

  const refreshBalance = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
  };

  return {
    balance: data?.balance ?? 0,
    owner: data?.owner ?? 'none',
    creditsPerTranslation: data?.credits_per_translation ?? 1000,
    isLoading,
    refetch,
    refreshBalance,
  };
}
