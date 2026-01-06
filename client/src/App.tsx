import { Switch, Route } from "wouter";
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
import AuthCallback from "@/pages/auth-callback";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/converter" component={Converter} />
      <Route path="/scl-generator" component={SclGenerator} />
      <Route path="/scl-to-rockwell" component={SclToRockwell} />
      <Route path="/chat" component={Chat} />
      <Route path="/auth/callback" component={AuthCallback} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Toaster />
          <Router />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
