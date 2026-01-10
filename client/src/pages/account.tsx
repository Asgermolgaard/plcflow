import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/lib/authContext";
import { useCreditsBalance } from "@/hooks/useCreditsBalance";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ProfileAvatarMenu } from "@/components/profile-avatar-menu";
import { useToast } from "@/hooks/use-toast";
import { Cpu, ArrowUpCircle, Sparkles, ArrowLeftRight, MessageCircle, Loader2, Mail, Coins, CreditCard, Crown, ExternalLink } from "lucide-react";

function getInitials(email: string): string {
  const parts = email.split("@")[0].split(/[._-]/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

export default function Account() {
  const { user, session, loading: authLoading } = useAuth();
  const { displayBalance, plan, planStatus, creditsPerTranslation, isLoading: balanceLoading, isInOverage } = useCreditsBalance();
  const [portalLoading, setPortalLoading] = useState(false);
  const { toast } = useToast();

  const isLoading = authLoading || balanceLoading;
  const isSubscribed = planStatus === "active";
  const planLabel = plan === "starter" ? "Starter" : plan === "pro" ? "Pro" : "Free";
  const translations = Math.max(0, Math.floor(displayBalance / creditsPerTranslation));

  const handleManageBilling = async () => {
    if (!session?.access_token) {
      toast({
        title: "Session expired",
        description: "Please sign in again to manage billing.",
        variant: "destructive",
      });
      return;
    }
    setPortalLoading(true);
    try {
      const response = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Failed to open billing portal");
      }
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No billing portal URL returned");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to open billing portal",
        variant: "destructive",
      });
    } finally {
      setPortalLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4 h-16">
              <Link href="/" className="flex items-center gap-3 hover-elevate rounded-lg p-1 -ml-1" data-testid="link-home">
                <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
                  <Cpu className="w-5 h-5 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-lg font-semibold tracking-tight">plcflow</h1>
                  <p className="text-xs text-muted-foreground hidden sm:block">Account</p>
                </div>
              </Link>
              <ProfileAvatarMenu />
            </div>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <Card className="p-8 text-center max-w-md">
            <h2 className="text-xl font-semibold mb-2">Sign in required</h2>
            <p className="text-muted-foreground mb-4">
              Please sign in to view your account settings.
            </p>
            <Button asChild>
              <Link href="/">Go to Home</Link>
            </Button>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            <Link href="/" className="flex items-center gap-3 hover-elevate rounded-lg p-1 -ml-1" data-testid="link-home">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
                <Cpu className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight">plcflow</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">Account</p>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="hidden sm:flex w-24 justify-center" asChild>
                <Link href="/converter">
                  <ArrowUpCircle className="w-3.5 h-3.5 mr-1.5" />
                  Upgrade
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="hidden sm:flex w-24 justify-center" asChild>
                <Link href="/scl-generator">
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                  Generator
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="hidden sm:flex w-24 justify-center" asChild>
                <Link href="/scl-to-rockwell">
                  <ArrowLeftRight className="w-3.5 h-3.5 mr-1.5" />
                  Convert
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="hidden sm:flex w-24 justify-center" asChild>
                <Link href="/chat">
                  Chat
                  <MessageCircle className="w-3.5 h-3.5 ml-1.5" />
                </Link>
              </Button>
              <div className="border-l h-6 mx-1 hidden sm:block" />
              <ProfileAvatarMenu />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-2xl font-bold mb-6">Profile & Billing</h1>

        <div className="space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-4 mb-4">
              <Mail className="w-5 h-5 text-muted-foreground" />
              <h2 className="text-lg font-semibold">Profile</h2>
            </div>
            <div className="flex items-center gap-4">
              <Avatar className="w-16 h-16">
                <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                  {getInitials(user.email || "U")}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium" data-testid="text-account-email">{user.email}</p>
                <p className="text-sm text-muted-foreground">Account email</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-4 mb-4">
              <Coins className="w-5 h-5 text-muted-foreground" />
              <h2 className="text-lg font-semibold">Credits & Usage</h2>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Available credits</span>
                <span className="font-medium" data-testid="text-account-credits">
                  {displayBalance.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Translations remaining</span>
                <span className="font-medium">{translations.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Credits per translation</span>
                <span className="font-medium">{creditsPerTranslation.toLocaleString()}</span>
              </div>
              {isSubscribed && displayBalance === 0 && (
                <div className="pt-2 border-t">
                  <p className="text-sm text-muted-foreground italic">
                    {isInOverage 
                      ? "You've exceeded your monthly credits. Overage is billed monthly." 
                      : "Credits exhausted. Additional usage will be billed as overage."}
                  </p>
                </div>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-4 mb-4">
              <CreditCard className="w-5 h-5 text-muted-foreground" />
              <h2 className="text-lg font-semibold">Subscription</h2>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Current plan</span>
                <div className="flex items-center gap-2">
                  {isSubscribed && <Crown className="w-4 h-4 text-primary" />}
                  <span className="font-medium" data-testid="text-account-plan">{planLabel}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Status</span>
                <span className={`font-medium ${isSubscribed ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}`}>
                  {isSubscribed ? "Active" : "Inactive"}
                </span>
              </div>
              <div className="pt-4 flex flex-col sm:flex-row gap-3">
                {!isSubscribed ? (
                  <Button asChild data-testid="button-account-subscribe">
                    <Link href="/subscribe">Subscribe Now</Link>
                  </Button>
                ) : (
                  <>
                    <Button variant="outline" asChild data-testid="button-account-upgrade">
                      <Link href="/subscribe">Upgrade Plan</Link>
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={handleManageBilling}
                      disabled={portalLoading}
                      data-testid="button-account-portal"
                    >
                      {portalLoading ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <ExternalLink className="w-4 h-4 mr-2" />
                      )}
                      Manage Billing
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Card>
        </div>
      </main>

      <footer className="border-t py-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs text-muted-foreground text-center">
            plcflow - AI-Powered PLC Development Platform
          </p>
        </div>
      </footer>
    </div>
  );
}
