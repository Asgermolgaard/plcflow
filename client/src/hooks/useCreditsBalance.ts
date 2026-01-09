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

  const rawBalance = data?.balance ?? 0;
  const owner = data?.owner ?? 'none';
  const planStatus = data?.plan_status ?? 'inactive';
  
  // Clamp displayed balance to 0 for subscribed users (active plan allows overage)
  const isSubscribedActive = owner === 'user' && planStatus === 'active';
  const displayBalance = isSubscribedActive ? Math.max(0, rawBalance) : rawBalance;
  const isInOverage = isSubscribedActive && rawBalance < 0;

  return {
    balance: rawBalance,
    displayBalance,
    isInOverage,
    owner,
    creditsPerTranslation: data?.credits_per_translation ?? 1000,
    plan: data?.plan ?? 'free',
    planStatus,
    isLoading: loading || isLoading,
    refetch,
    refreshBalance,
  };
}
