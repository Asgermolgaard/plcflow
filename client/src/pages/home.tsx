import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Cpu, ArrowRight, Clock, Shield, FileCode, MessageSquare, ChevronRight } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4 h-16">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary">
                <Cpu className="w-5 h-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-lg font-semibold tracking-tight">PLC Unblocker</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">
                  AI-Powered PLC Development Platform
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild data-testid="button-nav-converter">
              <Link href="/converter">
                Converter
                <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <section className="min-h-screen flex items-center justify-center border-b" data-testid="section-hero">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl lg:text-4xl font-semibold tracking-tight mb-6">
            AI-Powered PLC Development Platform
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Import, translate, generate, and export PLC logic across vendors and languages. 
            Built for automation engineers who need reliable code migration and generation.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" asChild data-testid="button-hero-cta">
              <Link href="/converter">
                Try the Converter
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="min-h-screen flex items-center justify-center border-b" data-testid="section-why-evolve">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <Clock className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold">Why PLC Development Needs to Evolve</h3>
          </div>
          <div className="space-y-4 text-muted-foreground">
            <p>
              PLC code runs for decades. Hardware changes, vendors get acquired, platforms get deprecated. 
              The logic survives, but migrating it is manual, error-prone, and expensive.
            </p>
            <p>
              Legacy code is often undocumented. Control flow is implicit. 
              Re-implementing from scratch risks breaking what already works.
            </p>
            <p>
              Modern AI can understand code structure and intent. 
              The right tooling can preserve correctness while translating across platforms.
            </p>
          </div>
        </div>
      </section>

      <section className="min-h-screen flex items-center justify-center border-b" data-testid="section-differentiators">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <Shield className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold">What Makes This Different</h3>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-2">
              <h4 className="font-medium">Engineering Correctness</h4>
              <p className="text-sm text-muted-foreground">
                Preserves control flow, timing, and safety logic. Not just syntax translation.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Native Outputs</h4>
              <p className="text-sm text-muted-foreground">
                Exports formats your tools expect: SCL, Structured Text, L5X, PLCopen XML.
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Multi-Vendor Architecture</h4>
              <p className="text-sm text-muted-foreground">
                Built to support Siemens, Rockwell, Beckhoff, CODESYS, and more.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="min-h-screen flex items-center justify-center border-b" data-testid="section-roadmap">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <div className="flex items-center gap-3 mb-8">
                <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
                  <FileCode className="w-5 h-5 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-semibold">Current Status</h3>
              </div>
              <div className="space-y-6">
                <div>
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <ChevronRight className="w-4 h-4 text-primary" />
                    Available Now
                  </h4>
                  <ul className="space-y-2 text-sm text-muted-foreground ml-6">
                    <li>Siemens S7-300/S7-400 STL to S7-1200/S7-1500 SCL conversion</li>
                    <li>AI-powered translation with structure preservation</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    Planned
                  </h4>
                  <ul className="space-y-2 text-sm text-muted-foreground ml-6">
                    <li>Rockwell RSLogix 5000 / Studio 5000 support</li>
                    <li>Beckhoff TwinCAT Structured Text</li>
                    <li>CODESYS import/export</li>
                    <li>L5X and PLCopen XML export</li>
                    <li>Code generation from natural language specifications</li>
                  </ul>
                </div>
              </div>
            </div>
            <div className="flex items-center">
              <div className="w-full p-8 rounded-lg bg-muted/50 border border-border">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
                    <MessageSquare className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <h4 className="text-lg font-semibold">We Want Your Input</h4>
                </div>
                <p className="text-sm text-muted-foreground mb-6">
                  Which vendors, formats, or features would be most useful for your work? 
                  Your input directly influences the roadmap.
                </p>
                <Button variant="outline" asChild>
                  <a href="mailto:feedback@example.com" data-testid="link-feedback-roadmap">
                    Share Feedback
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs text-muted-foreground text-center">
            PLC Unblocker - AI-Powered PLC Development Platform
          </p>
        </div>
      </footer>
    </div>
  );
}
