import { useCreditsBalance } from "@/hooks/useCreditsBalance";
import { Coins, Loader2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function CreditsIndicator() {
  const { displayBalance, owner, creditsPerTranslation, isLoading, isInOverage } = useCreditsBalance();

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

  const translations = Math.max(0, Math.floor(displayBalance / creditsPerTranslation));
  const ownerLabel = owner === 'user' ? 'Account' : 'Anon';

  const content = (
    <div 
      className="flex items-center gap-1.5 text-sm text-muted-foreground"
      data-testid="credits-indicator"
    >
      <Coins className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">
        <span className="font-medium text-foreground">{displayBalance.toLocaleString()}</span>
        <span className="mx-1">credits</span>
        <span className="text-xs">({translations} translations)</span>
      </span>
      <span className="sm:hidden font-medium text-foreground">{displayBalance.toLocaleString()}</span>
      <span className="text-xs px-1.5 py-0.5 rounded bg-muted" data-testid="text-owner-label">
        {ownerLabel}
      </span>
    </div>
  );

  if (isInOverage) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {content}
        </TooltipTrigger>
        <TooltipContent>
          <p>Overage is billed monthly</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}
