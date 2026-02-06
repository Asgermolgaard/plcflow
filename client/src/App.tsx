import { Switch, Route } from "wouter";
import { useEffect } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/authContext";
import Home from "@/pages/home";
import Converter from "@/pages/converter";
import SclGenerator from "@/pages/scl-generator";
import SclToRockwell from "@/pages/scl-to-rockwell";
import Chat from "@/pages/chat";
import Subscribe from "@/pages/subscribe";
import Account from "@/pages/account";
import AuthCallback from "@/pages/auth-callback";
import UpdatePassword from "@/pages/update-password";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/converter" component={Converter} />
      <Route path="/scl-generator" component={SclGenerator} />
      <Route path="/scl-to-rockwell" component={SclToRockwell} />
      <Route path="/chat" component={Chat} />
      <Route path="/subscribe" component={Subscribe} />
      <Route path="/account" component={Account} />
      <Route path="/auth/callback" component={AuthCallback} />
      <Route path="/auth/update-password" component={UpdatePassword} />
      <Route component={NotFound} />
    </Switch>
  );
}

function SessionInitializer({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    async function initSession() {
      try {
        await fetch('/api/session/init', {
          method: 'POST',
          credentials: 'include',
        });
        queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
      } catch (err) {
        console.error('Failed to init session:', err);
      }
    }
    initSession();
  }, []);
  
  return <>{children}</>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <SessionInitializer>
            <Toaster />
            <Router />
          </SessionInitializer>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
