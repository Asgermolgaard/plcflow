import { useState, useEffect } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Cpu, ArrowLeft, Check, Loader2, User, CheckCircle, XCircle } from "lucide-react";
import { useAuth } from "@/lib/authContext";
import { useCreditsBalance } from "@/hooks/useCreditsBalance";
import { ProfileAvatarMenu } from "@/components/profile-avatar-menu";
import { AuthModal } from "@/components/auth-modal";
import { GlowingPricingCard } from "@/components/glowing-pricing-card";
import { useQuery } from "@tanstack/react-query";

interface PriceInfo {
  unit_amount: number | null;
  currency: string;
  interval?: string;
}

interface OveragePriceInfo {
  unit_amount: number | null;
  unit_amount_decimal: string | null;
  currency: string;
}

interface PricesResponse {
  ok: boolean;
  starter: PriceInfo;
  pro: PriceInfo;
  overage: OveragePriceInfo;
}

function formatPrice(unitAmount: number | null, currency: string, interval?: string): string {
  if (unitAmount === null) return "Contact us";
  const amount = unitAmount / 100;
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
  return interval ? `${formatted}/${interval}` : formatted;
}

function formatOveragePrice(unitAmount: number | null, unitAmountDecimal: string | null, currency: string): string {
  if (unitAmountDecimal) {
    const amountInDollars = parseFloat(unitAmountDecimal) / 100;
    if (amountInDollars > 0) {
      const formatted = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency.toUpperCase(),
        minimumFractionDigits: 2,
        maximumFractionDigits: 6,
      }).format(amountInDollars);
      return `${formatted} per credit`;
    }
  }
  if (unitAmount !== null) {
    const amount = unitAmount / 100;
    const formatted = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 4,
    }).format(amount);
    return `${formatted} per credit`;
  }
  return "Contact us";
}

export default function Subscribe() {
  const { session, loading: authLoading } = useAuth();
  const { plan, planStatus, owner, isLoading: balanceLoading, refetch } = useCreditsBalance();
  const [checkoutLoading, setCheckoutLoading] = useState<'starter' | 'pro' | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  
  const isSubscribed = planStatus === 'active' && (plan === 'starter' || plan === 'pro');
  const isLoggedIn = !!session && owner === 'user';

  const { data: prices, isLoading: pricesLoading } = useQuery<PricesResponse>({
    queryKey: ['/api/prices'],
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const params = new URLSearchParams(window.location.search);
    if (params.get('success') === '1') {
      setSuccessMessage('Subscription successful! Your plan is now active.');
      refetch();
      window.history.replaceState({}, '', '/subscribe');
    } else if (params.get('canceled') === '1') {
      setError('Checkout was canceled. You can try again when ready.');
      window.history.replaceState({}, '', '/subscribe');
    }
  }, [refetch]);

  const handleSubscribe = async (selectedPlan: 'starter' | 'pro') => {
    setError(null);
    setSuccessMessage(null);

    if (!session) {
      localStorage.setItem('plcflow_redirect_after_login', '/subscribe');
      setAuthModalOpen(true);
      return;
    }

    setCheckoutLoading(selectedPlan);

    try {
      const response = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        credentials: 'include',
        body: JSON.stringify({ plan: selectedPlan }),
      });

      const data = await response.json();

      if (!data.ok || !data.url) {
        throw new Error(data.message || data.error || 'Failed to create checkout session');
      }

      window.location.href = data.url;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start checkout';
      setError(message);
      setCheckoutLoading(null);
    }
  };

  const handleManageBilling = async () => {
    setError(null);
    setSuccessMessage(null);

    if (!session) {
      setAuthModalOpen(true);
      return;
    }

    setPortalLoading(true);

    try {
      const response = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        credentials: 'include',
      });

      const data = await response.json();

      if (!data.ok || !data.url) {
        throw new Error(data.message || data.error || 'Failed to open billing portal');
      }

      window.location.href = data.url;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to open billing portal';
      setError(message);
      setPortalLoading(false);
    }
  };

  const starterPrice = prices?.starter
    ? formatPrice(prices.starter.unit_amount, prices.starter.currency, prices.starter.interval)
    : "Loading...";
  const proPrice = prices?.pro
    ? formatPrice(prices.pro.unit_amount, prices.pro.currency, prices.pro.interval)
    : "Loading...";
  const overageText = prices?.overage
    ? `Overage: ${formatOveragePrice(prices.overage.unit_amount, prices.overage.unit_amount_decimal, prices.overage.currency)}. Billed at the end of the month.`
    : "Loading overage pricing...";

  const isLoading = authLoading || balanceLoading || pricesLoading;

  return (
    <div className="min-h-screen flex flex-col app-bg">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            <Link href="/" className="flex items-center gap-3 hover-elevate rounded-lg p-1 -ml-1" data-testid="link-home">
              <img src="/favicon.png" alt="plcflow" className="w-10 h-10 rounded-lg" />
              <div>
                <h1 className="text-lg font-semibold tracking-tight">plcflow</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  AI-Powered PLC Platform
                </p>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" asChild data-testid="button-back-home">
                <Link href="/">
                  <ArrowLeft className="w-4 h-4 mr-1" />
                  Back
                </Link>
              </Button>
              <div className="border-l h-6 mx-1" />
              <ProfileAvatarMenu />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-semibold tracking-tight mb-3">Choose Your Plan</h2>
            <p className="text-muted-foreground text-lg">
              Get more credits for AI-powered PLC conversions and code generation.
            </p>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              {isLoggedIn && (
                <Card className={`mb-8 ${isSubscribed ? 'border-primary/50' : ''}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className={`flex items-center justify-center w-10 h-10 rounded-lg ${isSubscribed ? 'bg-primary/10' : 'bg-muted'}`}>
                        {isSubscribed ? (
                          <Check className="w-5 h-5 text-primary" />
                        ) : (
                          <User className="w-5 h-5 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">
                          Current plan: <span className="capitalize">{plan}</span>
                        </p>
                        <p className="text-sm text-muted-foreground">
                          Status: <Badge variant={planStatus === 'active' ? 'default' : planStatus === 'past_due' ? 'destructive' : 'secondary'} className="ml-1 capitalize">{planStatus}</Badge>
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
              
              {!isLoggedIn && (
                <Card className="mb-8">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
                        <User className="w-5 h-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-medium">Sign in to subscribe</p>
                        <p className="text-sm text-muted-foreground">
                          Create an account to get access to premium plans.
                        </p>
                      </div>
                      <Button size="sm" className="ml-auto" onClick={() => setAuthModalOpen(true)} data-testid="button-sign-in-subscribe">
                        Sign In
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {successMessage && (
                <Card className="mb-8 border-primary/50 bg-primary/5">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-primary" />
                      <p className="text-sm">{successMessage}</p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {error && (
                <Card className="mb-8 border-destructive/50 bg-destructive/5">
                  <CardContent className="pt-6">
                    <div className="flex items-center gap-2">
                      <XCircle className="w-5 h-5 text-destructive" />
                      <p className="text-destructive text-sm">{error}</p>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="grid md:grid-cols-2 gap-8 items-stretch">
                <GlowingPricingCard
                  title="Starter"
                  subtitle="For individual engineers and small teams"
                  price={starterPrice}
                  buttonText="Subscribe Starter"
                  features={[
                    "50,000 credits/month",
                    "STL to SCL Upgrade",
                    "PLCflow Assistant"
                  ]}
                  isCurrentPlan={plan === 'starter' && planStatus === 'active'}
                  isSubscribed={isSubscribed}
                  isLoading={checkoutLoading === 'starter' || portalLoading}
                  disabled={checkoutLoading !== null || portalLoading}
                  onSubscribe={() => handleSubscribe('starter')}
                  onManageBilling={handleManageBilling}
                  testId={isSubscribed ? "button-manage-starter" : "button-subscribe-starter"}
                />

                <GlowingPricingCard
                  title="Pro"
                  subtitle="For companies and power users"
                  price={proPrice}
                  buttonText="Subscribe Pro"
                  features={[
                    "200,000 credits/month",
                    "STL to SCL Upgrade",
                    "PLCflow Assistant",
                    "Priority support"
                  ]}
                  isCurrentPlan={plan === 'pro' && planStatus === 'active'}
                  isSubscribed={isSubscribed}
                  isLoading={checkoutLoading === 'pro' || portalLoading}
                  disabled={checkoutLoading !== null || portalLoading}
                  onSubscribe={() => handleSubscribe('pro')}
                  onManageBilling={handleManageBilling}
                  testId={isSubscribed ? "button-manage-pro" : "button-subscribe-pro"}
                />
              </div>

              <p className="text-center text-sm text-muted-foreground mt-8" data-testid="text-overage-pricing">
                {overageText}
              </p>
            </>
          )}
        </div>
      </main>
      
      <AuthModal open={authModalOpen} onOpenChange={setAuthModalOpen} />
    </div>
  );
}
