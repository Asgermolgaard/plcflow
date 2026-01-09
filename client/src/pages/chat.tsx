import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Cpu, Send, Loader2, Trash2, ArrowUpCircle, ArrowLeftRight, Sparkles, MessageCircle } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/lib/authContext";
import type { ChatMessage } from "@shared/schema";
import { AuthStatus } from "@/components/auth-status";
import { CreditsIndicator } from "@/components/credits-indicator";
import { OutOfCreditsModal, type OutOfCreditsReason } from "@/components/out-of-credits-modal";
import { AuthModal } from "@/components/auth-modal";

interface ApiError extends Error {
  requires_signup?: boolean;
  requires_subscription?: boolean;
}

function renderTextWithLinks(text: string): (string | JSX.Element)[] {
  const urlRegex = /(https?:\/\/[^\s<>"{}|\\^`[\]]+)/g;
  const parts = text.split(urlRegex);
  
  return parts.map((part, index) => {
    if (urlRegex.test(part)) {
      urlRegex.lastIndex = 0;
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:opacity-80 break-all"
          data-testid={`link-url-${index}`}
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

export default function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<ChatMessage[]>([]);
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [creditsReason, setCreditsReason] = useState<OutOfCreditsReason>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const { toast } = useToast();
  const { session } = useAuth();

  const authHeaders = useMemo(() => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (session?.access_token) {
      headers["Authorization"] = `Bearer ${session.access_token}`;
    }
    return headers;
  }, [session?.access_token]);

  // Keep ref in sync with state for use in callbacks
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const scrollToBottom = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const chatMutation = useMutation({
    mutationFn: async (allMessages: ChatMessage[]) => {
      const request_id = `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: authHeaders,
        credentials: "include",
        body: JSON.stringify({ messages: allMessages, request_id }),
      });
      const data = await response.json();
      if (!response.ok) {
        const err = new Error(data.error || data.message || "Chat failed") as ApiError;
        err.requires_signup = data.requires_signup;
        err.requires_subscription = data.requires_subscription;
        throw err;
      }
      return data;
    },
    onSuccess: (data) => {
      setMessages((prev) => [...prev, data.message]);
      queryClient.invalidateQueries({ queryKey: ['/api/balance'] });
    },
    onError: (error: ApiError) => {
      if (error.requires_signup) {
        setCreditsReason("requires_signup");
        setCreditsModalOpen(true);
        return;
      }
      if (error.requires_subscription) {
        setCreditsReason("requires_subscription");
        setCreditsModalOpen(true);
        return;
      }
      toast({
        title: "Chat Failed",
        description: error.message || "An error occurred while chatting.",
        variant: "destructive",
      });
    },
  });

  const handleSend = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed || chatMutation.isPending) return;

    const userMessage: ChatMessage = { role: "user", content: trimmed };
    // Use ref to ensure we always have the latest messages including previous assistant responses
    const newMessages = [...messagesRef.current, userMessage];
    setMessages(newMessages);
    setInput("");
    chatMutation.mutate(newMessages);
  }, [input, chatMutation]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleClear = useCallback(() => {
    setMessages([]);
    messagesRef.current = [];
    setInput("");
  }, []);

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
                <p className="text-xs text-muted-foreground hidden sm:block">
                  PLCflow Assistant
                </p>
              </div>
            </Link>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-converter">
                <Link href="/converter">
                  <ArrowUpCircle className="w-3.5 h-3.5 mr-1.5" />
                  Upgrade
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-generator">
                <Link href="/scl-generator">
                  <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                  Generator
                </Link>
              </Button>
              <Button variant="outline" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-scl-to-rockwell">
                <Link href="/scl-to-rockwell">
                  <ArrowLeftRight className="w-3.5 h-3.5 mr-1.5" />
                  Convert
                </Link>
              </Button>
              <Button variant="secondary" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-chat">
                <Link href="/chat">
                  Chat
                  <MessageCircle className="w-3.5 h-3.5 ml-1.5" />
                </Link>
              </Button>
              <div className="border-l h-6 mx-1" />
              <CreditsIndicator />
              <AuthStatus />
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        <Card className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              {messages.length === 0 && (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
                    <MessageCircle className="w-8 h-8 text-primary" />
                  </div>
                  <h2 className="text-lg font-medium mb-2" data-testid="text-welcome-title">PLCflow Assistant</h2>
                  <p className="text-sm text-muted-foreground max-w-md" data-testid="text-welcome-description">
                    Ask me about PLC programming, industrial automation, control systems, and related engineering topics. I can help with Siemens, Rockwell, Beckhoff, CODESYS, and more.
                  </p>
                </div>
              )}
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  data-testid={`message-${msg.role}-${idx}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-4 py-3 ${
                      msg.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted"
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{renderTextWithLinks(msg.content)}</p>
                  </div>
                </div>
              ))}
              {chatMutation.isPending && (
                <div className="flex justify-start" data-testid="message-loading">
                  <div className="bg-muted rounded-lg px-4 py-3">
                    <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                  </div>
                </div>
              )}
              <div ref={scrollRef} />
            </div>
          </ScrollArea>

          <div className="border-t p-4">
            <div className="flex items-end gap-2">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about PLC programming, automation, or control systems..."
                className="min-h-[60px] max-h-[160px] resize-none"
                disabled={chatMutation.isPending}
                data-testid="input-chat-message"
              />
              <div className="flex flex-col gap-2">
                <Button
                  onClick={handleSend}
                  disabled={!input.trim() || chatMutation.isPending}
                  size="icon"
                  data-testid="button-send-message"
                >
                  {chatMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
                {messages.length > 0 && (
                  <Button
                    onClick={handleClear}
                    variant="outline"
                    size="icon"
                    disabled={chatMutation.isPending}
                    data-testid="button-clear-chat"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Card>
      </main>

      <OutOfCreditsModal
        open={creditsModalOpen}
        onOpenChange={setCreditsModalOpen}
        reason={creditsReason}
        onOpenAuthModal={() => setAuthModalOpen(true)}
      />

      <AuthModal
        open={authModalOpen}
        onOpenChange={setAuthModalOpen}
      />
    </div>
  );
}
