import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CreditCard, UserPlus, AlertTriangle } from "lucide-react";
import { useLocation } from "wouter";

export type OutOfCreditsReason = "requires_signup" | "requires_subscription" | "subscriber_error" | null;

interface OutOfCreditsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reason: OutOfCreditsReason;
  onOpenAuthModal?: () => void;
}

export function OutOfCreditsModal({ open, onOpenChange, reason, onOpenAuthModal }: OutOfCreditsModalProps) {
  const [, setLocation] = useLocation();

  if (!reason) return null;

  const handleCreateAccount = () => {
    onOpenChange(false);
    if (onOpenAuthModal) {
      onOpenAuthModal();
    }
  };

  const handleSignIn = () => {
    onOpenChange(false);
    if (onOpenAuthModal) {
      onOpenAuthModal();
    }
  };

  const handleViewSubscriptions = () => {
    onOpenChange(false);
    setLocation("/subscribe");
  };

  if (reason === "requires_signup") {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-full bg-primary/10">
                <UserPlus className="w-5 h-5 text-primary" />
              </div>
              <DialogTitle data-testid="text-credits-title">You've used your free credits</DialogTitle>
            </div>
            <DialogDescription className="text-base" data-testid="text-credits-description">
              Create an account to get 10,000 more credits and continue using PLCflow.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col gap-2 sm:flex-col">
            <Button 
              onClick={handleCreateAccount} 
              className="w-full"
              data-testid="button-create-account"
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Create free account
            </Button>
            <Button 
              variant="outline" 
              onClick={handleSignIn}
              className="w-full"
              data-testid="button-signin-existing"
            >
              Already have an account? Sign in
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  if (reason === "requires_subscription") {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-full bg-primary/10">
                <CreditCard className="w-5 h-5 text-primary" />
              </div>
              <DialogTitle data-testid="text-credits-title">You're out of credits</DialogTitle>
            </div>
            <DialogDescription className="text-base" data-testid="text-credits-description">
              Subscribe to continue using PLCflow. Choose a plan that fits your needs.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col gap-2 sm:flex-col">
            <Button 
              onClick={handleViewSubscriptions} 
              className="w-full"
              data-testid="button-view-subscriptions"
            >
              <CreditCard className="w-4 h-4 mr-2" />
              View subscriptions
            </Button>
            <Button 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              className="w-full"
              data-testid="button-cancel-credits"
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  if (reason === "subscriber_error") {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 rounded-full bg-destructive/10">
                <AlertTriangle className="w-5 h-5 text-destructive" />
              </div>
              <DialogTitle data-testid="text-credits-title">Unexpected Error</DialogTitle>
            </div>
            <DialogDescription className="text-base" data-testid="text-credits-description">
              This shouldn't happen: subscribed users should be allowed overage billing.
              Please check your subscription status or contact support.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col gap-2 sm:flex-col">
            <Button 
              onClick={handleViewSubscriptions} 
              className="w-full"
              data-testid="button-check-subscription"
            >
              Check subscription
            </Button>
            <Button 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              className="w-full"
              data-testid="button-dismiss-error"
            >
              Dismiss
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return null;
}
