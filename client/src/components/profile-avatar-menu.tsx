import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/lib/authContext";
import { useCreditsBalance } from "@/hooks/useCreditsBalance";
import { AuthModal } from "./auth-modal";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { LogOut, Loader2, CreditCard, Settings, Coins, Sparkles, ExternalLink } from "lucide-react";

function getInitials(email: string): string {
  const parts = email.split("@")[0].split(/[._-]/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

export function ProfileAvatarMenu() {
  const { user, session, loading: authLoading, configured, signOut } = useAuth();
  const { displayBalance, owner, plan, planStatus, isLoading: balanceLoading, isInOverage } = useCreditsBalance();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const { toast } = useToast();

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    setSigningOut(false);
  };

  const handleManageBilling = async () => {
    if (!session?.access_token) {
      toast({
        title: "Sign in required",
        description: "Please sign in to manage billing.",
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

  const isLoading = authLoading || balanceLoading;

  if (!configured && !authLoading) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center w-9 h-9">
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isSubscribed = planStatus === "active";
  const planLabel = plan === "starter" ? "Starter" : plan === "pro" ? "Pro" : "Free";

  if (!user) {
    return (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              data-testid="button-avatar-menu"
            >
              <Avatar className="w-8 h-8">
                <AvatarFallback className="bg-muted text-muted-foreground text-sm">
                  G
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">Guest</p>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Coins className="w-3 h-3" />
                  <span>Credits: {displayBalance.toLocaleString()} / 10,000</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <div className="p-2 space-y-2">
              <Button
                className="w-full justify-center gap-2 overflow-hidden"
                size="sm"
                onClick={() => setAuthModalOpen(true)}
                data-testid="button-create-account"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Create free account (+10,000 credits)</span>
              </Button>
              <Button
                variant="outline"
                className="w-full justify-center"
                size="sm"
                onClick={() => setAuthModalOpen(true)}
                data-testid="button-sign-in-menu"
              >
                Sign in
              </Button>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
        <AuthModal open={authModalOpen} onOpenChange={setAuthModalOpen} />
      </>
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            data-testid="button-avatar-menu"
          >
            <Avatar className="w-8 h-8">
              <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                {getInitials(user.email || "U")}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col gap-1.5">
              <p className="text-sm font-medium truncate" data-testid="text-menu-email">
                {user.email}
              </p>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Coins className="w-3 h-3" />
                <span data-testid="text-menu-credits">
                  Credits: {displayBalance.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground flex items-center gap-1.5">
                  <CreditCard className="w-3 h-3" />
                  Plan:
                </span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                  isSubscribed 
                    ? "bg-primary/10 text-primary" 
                    : "bg-muted text-muted-foreground"
                }`} data-testid="badge-plan">
                  {planLabel}
                </span>
              </div>
              {isSubscribed && displayBalance === 0 && (
                <p className="text-xs text-muted-foreground italic">
                  Overage billed monthly
                </p>
              )}
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          
          {!isSubscribed ? (
            <div className="p-2">
              <Button
                className="w-full justify-center"
                size="sm"
                asChild
                data-testid="button-subscribe-menu"
              >
                <Link href="/subscribe">Subscribe</Link>
              </Button>
            </div>
          ) : (
            <div className="p-2">
              <Button
                variant="outline"
                className="w-full justify-center gap-2"
                size="sm"
                onClick={handleManageBilling}
                disabled={portalLoading}
                data-testid="button-manage-billing"
              >
                {portalLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="w-3.5 h-3.5" />
                )}
                Manage billing
              </Button>
            </div>
          )}
          
          <DropdownMenuSeparator />
          
          <DropdownMenuItem asChild>
            <Link href="/account" className="cursor-pointer" data-testid="link-account">
              <Settings className="w-4 h-4 mr-2" />
              Profile & billing
            </Link>
          </DropdownMenuItem>
          
          <DropdownMenuItem
            onClick={handleSignOut}
            disabled={signingOut}
            className="cursor-pointer"
            data-testid="button-sign-out-menu"
          >
            {signingOut ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4 mr-2" />
            )}
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AuthModal open={authModalOpen} onOpenChange={setAuthModalOpen} />
    </>
  );
}
