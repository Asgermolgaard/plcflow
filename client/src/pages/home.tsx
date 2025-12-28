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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="flex flex-col items-center justify-center gap-3 mb-10">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <Clock className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-reveal text-center">
                <span className="actual-text">How AI Is Changing PLC Programming</span>
                <span aria-hidden="true" className="hover-text">How AI Is Changing PLC Programming</span>
              </h3>
          </div>
          
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
            <div>
              <h4 className="text-lg font-semibold mb-6 text-destructive">The Problems</h4>
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <h5 className="font-medium">1. Manual development is slow and error-prone</h5>
                  <p className="text-sm text-muted-foreground">
                    PLC logic is still largely written, reviewed, and modified by hand. This makes development time long and increases the risk of subtle logic errors that are hard to detect and expensive to fix.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h5 className="font-medium">2. Vendor lock-in limits flexibility and innovation</h5>
                  <p className="text-sm text-muted-foreground">
                    Proprietary PLC languages, tools, and file formats make it difficult to move logic between vendors or platforms. Upgrades and migrations often require partial or full rewrites.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h5 className="font-medium">3. Legacy code is fragile and difficult to modernize</h5>
                  <p className="text-sm text-muted-foreground">
                    Many PLC projects run critical infrastructure but are poorly documented, tightly coupled to hardware, and risky to change. Even small modifications can introduce unexpected behavior.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h5 className="font-medium">4. Scaling and reuse are hard</h5>
                  <p className="text-sm text-muted-foreground">
                    PLC programs are often written as one-off solutions. Reusing logic across projects, teams, or sites is difficult, leading to duplicated effort and inconsistent quality.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h5 className="font-medium">5. Shortage of skilled PLC engineers</h5>
                  <p className="text-sm text-muted-foreground">
                    Demand for automation expertise is increasing, but experienced PLC engineers are scarce. This slows projects, raises costs, and makes knowledge transfer a serious risk.
                  </p>
                </div>
              </div>
            </div>
            
            <div>
              <h4 className="text-lg font-semibold mb-6 text-primary">The Solutions</h4>
              <div className="space-y-6">
                <div className="space-y-1.5">
                  <h5 className="font-medium">1. AI-assisted PLC code generation and transformation</h5>
                  <p className="text-sm text-muted-foreground">
                    AI systems understand execution semantics, control flow, and write behavior, handling repetitive logic while reducing human error.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h5 className="font-medium">2. AI-powered cross-vendor translation</h5>
                  <p className="text-sm text-muted-foreground">
                    AI models trained on vendor-specific PLC languages translate logic across platforms and export native formats such as L5X and PLCopen XML without manual rewrites.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h5 className="font-medium">3. AI-driven legacy code modernization</h5>
                  <p className="text-sm text-muted-foreground">
                    AI analyzes existing PLC logic to reconstruct intent and behavior, then modernizes it into structured, readable code while preserving exact runtime behavior.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h5 className="font-medium">4. AI-assisted refactoring and normalization</h5>
                  <p className="text-sm text-muted-foreground">
                    AI transforms one-off PLC programs into consistent, reusable structures that scale across projects, teams, and installations.
                  </p>
                </div>
                <div className="space-y-1.5">
                  <h5 className="font-medium">5. AI as a force multiplier for automation engineers</h5>
                  <p className="text-sm text-muted-foreground">
                    AI handles translation, code generation, and modernization so experienced engineers can focus on architecture, safety, and system design.
                  </p>
                </div>
              </div>
            </div>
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
