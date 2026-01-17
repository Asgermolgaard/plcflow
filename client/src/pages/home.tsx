import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Cpu, ArrowRight, ArrowUpCircle, ArrowLeftRight, Clock, Zap, FileCode, ChevronRight, ChevronDown, Users, Sparkles, MessageCircle, Loader2 } from "lucide-react";
import { PLCLoader } from "@/components/plc-loader";
import { FadeIn } from "@/components/fade-in";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ProfileAvatarMenu } from "@/components/profile-avatar-menu";
import Particles from "@/components/ui/particles";

const advantages = [
  {
    id: 1,
    headline: "Dramatically faster delivery",
    text: "AI removes the slowest parts of PLC development, turning weeks of manual work into days or even minutes.",
  },
  {
    id: 2,
    headline: "Lower risk, fewer regressions",
    text: "By reducing manual rewrites and repetitive edits, systems go live with far fewer errors and unexpected behavior.",
  },
  {
    id: 3,
    headline: "Engineers focus on real engineering",
    text: "Your best engineers spend less time translating and refactoring code, and more time on system design, safety, and validation.",
  },
  {
    id: 4,
    headline: "Predictable timelines and costs",
    text: "Projects stop slipping because legacy conversions and vendor migrations are no longer the bottleneck.",
  },
];

const developerContent = {
  engineer: {
    lead: "Built for engineers learning PLC development or broadening their experience across vendors and platforms.",
    body: "Explore real industrial PLC logic, understand how control behavior translates between systems, and gain confidence working with modern automation workflows—while spending less time on syntax, tooling friction, and repetitive refactoring."
  },
  industry: {
    lead: "For PLC engineering companies and organizations with many PLC systems, this translates into higher profit margins and better use of engineering talent.",
    body: "By minimizing manual PLC work, projects are completed faster, more work can be delivered with the same team, and fewer engineers are needed per project. Reduced rework and fewer errors reaching production lead to more predictable timelines, lower engineering and support costs, higher utilization, and increased overall profitability."
  },
  hobbyists: {
    lead: "Work on PLC projects using real industrial logic, without needing complex or expensive professional tools.",
    body: "The platform helps you understand and fix problems on your own, instead of having to spend time and money hiring an engineer for help. This makes it easier to learn, move forward faster, and build more advanced projects without needing expert support for every issue."
  },
} as const;

type DeveloperType = keyof typeof developerContent;

export default function Home() {
  const [expandedAdvantages, setExpandedAdvantages] = useState<number[]>([]);
  const [selectedDeveloper, setSelectedDeveloper] = useState<DeveloperType>("industry");
  const [contactForm, setContactForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.subject || !contactForm.message) {
      toast({ title: "Missing Fields", description: "Please fill in all fields.", variant: "destructive" });
      return;
    }
    setIsSubmitting(true);
    try {
      const response = await apiRequest("POST", "/api/contact", contactForm);
      const data = await response.json();
      toast({ title: "Message Sent", description: data.message || "Thank you for reaching out!" });
      setContactForm({ name: "", email: "", subject: "", message: "" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to send message. Please try again.";
      toast({ title: "Error", description: message, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleAdvantage = (id: number) => {
    setExpandedAdvantages((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col relative">
      <div className="fixed inset-0 z-0 bg-black">
        <Particles
          particleCount={1000}
          particleSpread={20}
          speed={0.2}
          particleColors={["#301282"]}
          moveParticlesOnHover={false}
          particleHoverFactor={1}
          alphaParticles={true}
          particleBaseSize={100}
          sizeRandomness={1}
          cameraDistance={20}
          disableRotation={true}
        />
      </div>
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
                  AI-Powered PLC Platform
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
              <Button variant="outline" size="sm" className="w-24 justify-center" asChild data-testid="button-nav-chat">
                <Link href="/chat">
                  Chat
                  <MessageCircle className="w-3.5 h-3.5 ml-1.5" />
                </Link>
              </Button>
              <div className="border-l h-6 mx-1" />
              <Button variant="default" size="sm" asChild data-testid="button-nav-subscribe">
                <Link href="/subscribe">
                  Subscribe
                </Link>
              </Button>
              <div className="border-l h-6 mx-1" />
              <ProfileAvatarMenu />
            </div>
          </div>
        </div>
      </header>

      <section className="min-h-screen flex items-center border-b bg-gradient-radial hero-glow relative z-10" data-testid="section-hero">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <div className="text-center relative z-10 max-w-xl ml-0 lg:-ml-44" style={{ transform: 'scale(1.35)', transformOrigin: 'left center' }}>
            <h2 className="text-4xl lg:text-5xl font-semibold tracking-tight mb-6">
              AI-Powered PLC Development Platform
            </h2>
            <p className="text-xl lg:text-2xl text-muted-foreground mb-10">
              AI is revolutionizing PLC programming by eliminating manual translation and boilerplate, enabling engineers to deliver systems faster, safer, and at dramatically lower cost.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 w-full">
              <Button size="lg" asChild data-testid="button-hero-cta">
                <Link href="/scl-generator">
                  Try our Generator
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Link>
              </Button>
            </div>
          </div>
          <div className="hidden lg:flex items-center justify-center absolute right-[1%]">
            <PLCLoader />
          </div>
        </div>
      </section>

      <section className="min-h-screen flex items-center justify-center border-b bg-glow-accent relative z-10" data-testid="section-why-evolve">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <FadeIn className="flex flex-col items-center justify-center gap-3 mb-10">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <Clock className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-center">How AI Is Changing PLC Programming</h3>
          </FadeIn>
          
          <div className="grid lg:grid-cols-2 gap-8 lg:gap-12 mb-6">
            <FadeIn direction="left">
              <h4 className="text-lg font-semibold text-destructive">The Problems</h4>
            </FadeIn>
            <FadeIn direction="right" delay={0.1}>
              <h4 className="text-lg font-semibold text-primary">The Solutions</h4>
            </FadeIn>
          </div>
          
          <div className="space-y-6">
            <FadeIn className="grid lg:grid-cols-2 gap-8 lg:gap-12">
              <div className="space-y-1.5">
                <h5 className="font-medium">1. Manual development is slow and error-prone</h5>
                <p className="text-sm text-muted-foreground">
                  PLC logic is still largely written, reviewed, and modified by hand. This makes development time long and increases the risk of subtle logic errors that are hard to detect and expensive to fix.
                </p>
              </div>
              <div className="space-y-1.5">
                <h5 className="font-medium">1. AI-assisted PLC code generation and transformation</h5>
                <p className="text-sm text-muted-foreground">
                  AI systems understand execution semantics, control flow, and write behavior, handling repetitive logic while reducing human error.
                </p>
              </div>
            </FadeIn>
            
            <FadeIn delay={0.05} className="grid lg:grid-cols-2 gap-8 lg:gap-12">
              <div className="space-y-1.5">
                <h5 className="font-medium">2. Vendor lock-in limits flexibility and innovation</h5>
                <p className="text-sm text-muted-foreground">
                  Proprietary PLC languages, tools, and file formats make it difficult to move logic between vendors or platforms. Upgrades and migrations often require partial or full rewrites.
                </p>
              </div>
              <div className="space-y-1.5">
                <h5 className="font-medium">2. AI-powered cross-vendor translation</h5>
                <p className="text-sm text-muted-foreground">
                  AI models trained on vendor-specific PLC languages translate logic across platforms and export native formats such as L5X and PLCopen XML without manual rewrites.
                </p>
              </div>
            </FadeIn>
            
            <FadeIn delay={0.1} className="grid lg:grid-cols-2 gap-8 lg:gap-12">
              <div className="space-y-1.5">
                <h5 className="font-medium">3. Legacy code is fragile and difficult to modernize</h5>
                <p className="text-sm text-muted-foreground">
                  Many PLC projects run critical infrastructure but are poorly documented, tightly coupled to hardware, and risky to change. Even small modifications can introduce unexpected behavior.
                </p>
              </div>
              <div className="space-y-1.5">
                <h5 className="font-medium">3. AI-driven legacy code modernization</h5>
                <p className="text-sm text-muted-foreground">
                  AI analyzes existing PLC logic to reconstruct intent and behavior, then modernizes it into structured, readable code while preserving exact runtime behavior.
                </p>
              </div>
            </FadeIn>
            
            <FadeIn delay={0.15} className="grid lg:grid-cols-2 gap-8 lg:gap-12">
              <div className="space-y-1.5">
                <h5 className="font-medium">4. Scaling and reuse are hard</h5>
                <p className="text-sm text-muted-foreground">
                  PLC programs are often written as one-off solutions. Reusing logic across projects, teams, or sites is difficult, leading to duplicated effort and inconsistent quality.
                </p>
              </div>
              <div className="space-y-1.5">
                <h5 className="font-medium">4. AI-assisted refactoring and normalization</h5>
                <p className="text-sm text-muted-foreground">
                  AI transforms one-off PLC programs into consistent, reusable structures that scale across projects, teams, and installations.
                </p>
              </div>
            </FadeIn>
            
            <FadeIn delay={0.2} className="grid lg:grid-cols-2 gap-8 lg:gap-12">
              <div className="space-y-1.5">
                <h5 className="font-medium">5. Shortage of skilled PLC engineers</h5>
                <p className="text-sm text-muted-foreground">
                  Demand for automation expertise is increasing, but experienced PLC engineers are scarce. This slows projects, raises costs, and makes knowledge transfer a serious risk.
                </p>
              </div>
              <div className="space-y-1.5">
                <h5 className="font-medium">5. AI as a force multiplier for automation engineers</h5>
                <p className="text-sm text-muted-foreground">
                  AI handles translation, code generation, and modernization so experienced engineers can focus on architecture, safety, and system design.
                </p>
              </div>
            </FadeIn>
          </div>
          
          <FadeIn delay={0.2} className="mt-12 text-center">
            <h4 className="text-sm font-medium text-muted-foreground mb-2">What this means in practice</h4>
            <p className="text-base text-muted-foreground max-w-2xl mx-auto">
              PLC development shifts from manual, vendor-bound work to fast, predictable, AI-assisted engineering — with fewer errors, preserved behavior, and dramatically lower effort.
            </p>
            <a 
              href="/scl-to-rockwell" 
              className="inline-flex items-center gap-1 mt-4 text-sm text-muted-foreground hover:text-foreground"
              data-testid="link-try-plc-code"
            >
              Try one of our features
              <ArrowRight className="w-3 h-3" />
            </a>
          </FadeIn>
        </div>
      </section>

      <section className="h-[75vh] flex flex-col justify-center border-b relative z-10" data-testid="section-developers">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn className="flex flex-col items-center justify-center gap-3 mb-10">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <Users className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-2xl font-semibold">Built for Every PLC Developer</h3>
          </FadeIn>
          
          <div className="flex flex-col md:flex-row items-start justify-center gap-8">
            <FadeIn direction="left" delay={0.1} className="flex flex-col gap-2.5 -mt-4">
              <span className="text-xs text-muted-foreground mb-1 ml-1">Choose your role</span>
              {(["engineer", "industry", "hobbyists"] as const).map((type) => (
                <label
                  key={type}
                  className={`
                    relative flex items-center gap-4 px-5 w-56 h-12 cursor-pointer rounded-lg border-2
                    ${selectedDeveloper === type 
                      ? "bg-[#2d3750] border-[#5b7ef0] shadow-[0_0_12px_rgba(67,93,216,0.4)]" 
                      : "bg-transparent border-transparent hover:bg-[#2a2e3c] opacity-60"
                    }
                  `}
                  data-testid={`radio-developer-${type}`}
                >
                  <input
                    type="radio"
                    name="developer-type"
                    value={type}
                    checked={selectedDeveloper === type}
                    onChange={() => setSelectedDeveloper(type)}
                    className={`
                      appearance-none w-4 h-4 rounded-full flex items-center justify-center
                      ${selectedDeveloper === type ? "bg-[#435dd8]" : "bg-[#202030]"}
                    `}
                  />
                  <span
                    className={`
                      text-sm font-medium text-white
                      before:content-[''] before:absolute before:w-1.5 before:h-1.5 before:rounded-full before:bg-white
                      before:left-[26px] before:top-1/2 before:-translate-y-1/2
                      ${selectedDeveloper === type ? "before:scale-100" : "before:scale-0"}
                    `}
                  >
                    {type === "engineer" ? "Engineer" : type === "industry" ? "Industry" : "Hobbyists"}
                  </span>
                </label>
              ))}
            </FadeIn>
            
            <div className="hidden md:block w-px h-40 bg-gradient-to-b from-transparent via-muted-foreground/30 to-transparent self-center" />
            
            <FadeIn direction="right" delay={0.15} className="flex-1 max-w-xl h-[200px] flex flex-col">
              <p className="text-lg font-medium text-foreground/90 mb-3">
                {developerContent[selectedDeveloper].lead}
              </p>
              <p className="text-base text-muted-foreground">
                {developerContent[selectedDeveloper].body}
              </p>
              <a 
                href="/converter" 
                className="mt-auto text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
                data-testid="link-workflow-cta"
              >
                Try one of our features
                <ArrowRight className="w-3 h-3" />
              </a>
            </FadeIn>
          </div>
        </div>
      </section>

      <section className="min-h-[75vh] flex items-center justify-center border-b relative z-10" data-testid="section-differentiators">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn className="flex flex-col items-center justify-center gap-3 mb-14">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-muted">
              <Zap className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold text-center">Your Unfair Advantage</h3>
          </FadeIn>
          <div className="grid gap-6 md:gap-8 md:grid-cols-2">
            {advantages.map((advantage, index) => {
              const isExpanded = expandedAdvantages.includes(advantage.id);
              const direction = index % 2 === 0 ? "left" : "right";
              return (
                <FadeIn key={advantage.id} direction={direction} delay={0.1 + index * 0.05}>
                  <div className="p-5 rounded-lg border border-border/50 bg-muted/30 space-y-3">
                    <p className="text-2xl font-bold">{advantage.headline}</p>
                    <button
                      onClick={() => toggleAdvantage(advantage.id)}
                      className="flex items-center gap-1.5 text-base text-primary hover:underline"
                      data-testid={`button-advantage-toggle-${advantage.id}`}
                    >
                      {isExpanded ? "See less" : "See more"}
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                      />
                    </button>
                    {isExpanded && (
                      <p className="text-base text-muted-foreground">{advantage.text}</p>
                    )}
                  </div>
                </FadeIn>
              );
            })}
          </div>
          <FadeIn delay={0.3} className="flex justify-center mt-10">
            <Button variant="outline" asChild data-testid="button-advantage-cta">
              <Link href="/chat">
                Try our AI Assistant
                <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </Button>
          </FadeIn>
        </div>
      </section>

      <section className="min-h-screen flex items-center justify-center border-b relative z-10" data-testid="section-roadmap">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
            <FadeIn direction="left">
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
                  <div className="space-y-4 text-sm ml-6">
                    <div>
                      <p className="font-medium">AI Assistant (PLC Engineering)</p>
                      <p className="text-muted-foreground">AI assistant that helps with analysis, troubleshooting, and modernization of PLC logic.</p>
                    </div>
                    <div>
                      <p className="font-medium">Code Converter</p>
                      <p className="text-muted-foreground">Convert PLC code while preserving structure and intent.</p>
                    </div>
                    <div>
                      <p className="font-medium">Code Generation</p>
                      <p className="text-muted-foreground">Generate PLC code from requirements and patterns.</p>
                    </div>
                    <div>
                      <p className="font-medium">Siemens STL to SCL Conversion</p>
                      <p className="text-muted-foreground">Siemens S7-300/S7-400 STL to S7-1200/S7-1500 SCL conversion with structure preservation.</p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-4 ml-6">Supported languages/platforms: Siemens (ST). Rockwell support: partial.</p>
                </div>
                <div>
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    Planned
                  </h4>
                  <div className="space-y-4 text-sm ml-6">
                    <div>
                      <p className="font-medium">Support Across All Vendors</p>
                      <p className="text-muted-foreground">Expand conversion and assistance across all major PLC vendors.</p>
                    </div>
                    <div>
                      <p className="font-medium">Wiring Diagrams</p>
                      <p className="text-muted-foreground">Generate and interpret wiring diagrams and I/O documentation.</p>
                    </div>
                    <div>
                      <p className="font-medium">Code Simulation</p>
                      <p className="text-muted-foreground">Simulate PLC logic and validate behavior before deployment.</p>
                    </div>
                    <div>
                      <p className="font-medium">Automated Documentation</p>
                      <p className="text-muted-foreground">Automatically generate clear comments and technical documentation.</p>
                    </div>
                  </div>
                </div>
              </div>
            </FadeIn>
            <FadeIn direction="right" delay={0.1} className="flex flex-col justify-center">
              <div className="mb-6">
                <h4 className="text-lg font-semibold mb-3">We Want Your Input</h4>
                <p className="text-sm text-muted-foreground">
                  We continuously improve this platform based on user feedback. Share the features, PLC platforms, or workflows you'd like us to add next.
                </p>
              </div>
              <div className="w-full rounded-[22px] bg-gradient-to-br from-primary to-primary/80 p-[2px] transition-all hover:shadow-[0_0_30px_1px_hsl(var(--primary)/0.3)]">
                <div className="rounded-[20px] bg-background transition-all hover:scale-[0.98]">
                  <form className="flex flex-col gap-3 p-6 pb-4" onSubmit={handleContactSubmit}>
                    <p className="text-center text-lg font-semibold text-primary my-4">Get In Touch</p>
                    <div className="rounded-lg p-3 bg-muted shadow-[inset_2px_5px_10px_rgb(5,5,5)]">
                      <input 
                        required 
                        placeholder="Name" 
                        className="w-full bg-transparent border-none outline-none text-foreground px-3"
                        type="text"
                        value={contactForm.name}
                        onChange={(e) => setContactForm(prev => ({ ...prev, name: e.target.value }))}
                        disabled={isSubmitting}
                        data-testid="input-contact-name"
                      />
                    </div>
                    <div className="rounded-lg p-3 bg-muted shadow-[inset_2px_5px_10px_rgb(5,5,5)]">
                      <input 
                        required 
                        placeholder="Email" 
                        className="w-full bg-transparent border-none outline-none text-foreground px-3"
                        type="email"
                        value={contactForm.email}
                        onChange={(e) => setContactForm(prev => ({ ...prev, email: e.target.value }))}
                        disabled={isSubmitting}
                        data-testid="input-contact-email"
                      />
                    </div>
                    <div className="rounded-lg p-3 bg-muted shadow-[inset_2px_5px_10px_rgb(5,5,5)]">
                      <input 
                        required 
                        placeholder="Subject" 
                        className="w-full bg-transparent border-none outline-none text-foreground px-3"
                        type="text"
                        value={contactForm.subject}
                        onChange={(e) => setContactForm(prev => ({ ...prev, subject: e.target.value }))}
                        disabled={isSubmitting}
                        data-testid="input-contact-subject"
                      />
                    </div>
                    <div className="rounded-lg p-3 bg-muted shadow-[inset_2px_5px_10px_rgb(5,5,5)]">
                      <textarea 
                        required 
                        placeholder="Message" 
                        cols={30} 
                        rows={3} 
                        className="w-full bg-transparent border-none outline-none text-foreground px-3 resize-none"
                        value={contactForm.message}
                        onChange={(e) => setContactForm(prev => ({ ...prev, message: e.target.value }))}
                        disabled={isSubmitting}
                        data-testid="input-contact-message"
                      />
                    </div>
                    <button 
                      type="submit"
                      disabled={isSubmitting}
                      className="mt-2 mb-4 p-3 rounded-lg border border-primary bg-transparent text-primary font-bold transition-all hover:bg-primary hover:text-primary-foreground hover:shadow-[inset_2px_5px_10px_rgb(5,5,5)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      data-testid="button-contact-submit"
                    >
                      {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      {isSubmitting ? "Sending..." : "Send Message"}
                    </button>
                  </form>
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </section>

      <footer className="border-t py-6 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-6">
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="group w-[50px] h-[50px] rounded-full bg-[rgb(20,20,20)] border-none font-semibold flex items-center justify-center shadow-[0_0_0_4px_rgba(91,126,240,0.3)] cursor-pointer transition-all duration-300 overflow-hidden relative hover:w-[140px] hover:rounded-[50px] hover:bg-[rgb(91,126,240)]"
              data-testid="button-back-to-top"
            >
              <svg 
                className="w-3 transition-all duration-300 group-hover:-translate-y-[200%]" 
                viewBox="0 0 384 512"
              >
                <path fill="white" d="M214.6 41.4c-12.5-12.5-32.8-12.5-45.3 0l-160 160c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L160 141.2V448c0 17.7 14.3 32 32 32s32-14.3 32-32V141.2L329.4 246.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-160-160z" />
              </svg>
              <span className="absolute text-white text-[0px] transition-all duration-300 group-hover:text-[13px]">
                Back to Top
              </span>
            </button>
            <p className="text-xs text-muted-foreground text-center">
              plcflow - AI-Powered PLC Development Platform
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
