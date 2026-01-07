import { useCreditsBalance } from "@/hooks/useCreditsBalance";
import { Coins, Loader2 } from "lucide-react";

export function CreditsIndicator() {
  const { balance, owner, creditsPerTranslation, isLoading } = useCreditsBalance();

  if (isLoading) {
    return (
      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      </div>
    );
  }

  if (owner === 'none') {
    return null;
  }

  const translations = Math.floor(balance / creditsPerTranslation);
  const ownerLabel = owner === 'user' ? 'Account' : 'Anon';

  return (
    <div 
      className="flex items-center gap-1.5 text-sm text-muted-foreground"
      data-testid="credits-indicator"
    >
      <Coins className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">
        <span className="font-medium text-foreground">{balance.toLocaleString()}</span>
        <span className="mx-1">credits</span>
        <span className="text-xs">({translations} translations)</span>
      </span>
      <span className="sm:hidden font-medium text-foreground">{balance.toLocaleString()}</span>
      <span className="text-xs px-1.5 py-0.5 rounded bg-muted" data-testid="text-owner-label">
        {ownerLabel}
      </span>
    </div>
  );
}
