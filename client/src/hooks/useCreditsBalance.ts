import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/authContext";

interface BalanceResponse {
  ok: boolean;
  owner: 'user' | 'anon' | 'none';
  balance: number;
  credits_per_translation: number;
  plan?: 'free' | 'starter' | 'pro';
  plan_status?: 'active' | 'inactive' | 'past_due';
}

export function useCreditsBalance() {
  const { session, loading } = useAuth();
  const queryClient = useQueryClient();

  const accessToken = session?.access_token;

  const { data, isLoading, refetch } = useQuery<BalanceResponse>({
    queryKey: ['/api/balance', accessToken ? 'user' : 'anon'],
    queryFn: async () => {
      const headers: HeadersInit = {};
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }
      
      const res = await fetch('/api/balance', {
        headers,
        credentials: 'include',
        cache: 'no-store',
      });
      
      return res.json();
    },
    enabled: !loading,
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
    plan: data?.plan ?? 'free',
    planStatus: data?.plan_status ?? 'inactive',
    isLoading: loading || isLoading,
    refetch,
    refreshBalance,
  };
}
