import { useState } from "react";
import { ChevronDown, ChevronRight, Zap, ArrowRight, Timer, Database, Shield, AlertTriangle, Cpu, Copy, Check, GitBranch, CheckSquare, Link2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

interface KeySignals {
  inputs: string[];
  outputs: string[];
  memory: string[];
  dbs: string[];
  timers: string[];
}

interface Overview {
  one_liner: string;
  key_signals: KeySignals;
}

interface Sequence {
  id: string;
  title: string;
  when: string;
  then: string[];
  scl_anchor: string;
}

interface OutputItem {
  id: string;
  output: string;
  when_on: string;
  when_off: string;
  notes: string;
  scl_anchor: string;
}

interface TimerItem {
  id: string;
  timer: string;
  timer_type: string;
  in_condition: string;
  pt: string;
  q_usage: string[];
  scl_anchor: string;
}

interface DataBlockItem {
  id: string;
  db: string;
  access: string;
  member_or_offset: string;
  when: string;
  effect: string;
  scl_anchor: string;
}

interface SafetyItem {
  id: string;
  topic: string;
  rule: string;
  scl_anchor: string;
}

export interface AnchorSpec {
  kind: "scl_line_contains" | "regex" | "tag_ref" | "span";
  value: string;
  startLine?: number;
  endLine?: number;
}

interface AssumptionItem {
  id: string;
  assumption: string;
  reason: string;
  scl_anchor: string;
  anchors?: AnchorSpec[];
}

interface WarningItem {
  id: string;
  warning: string;
  reason: string;
  scl_anchor: string;
  anchors?: AnchorSpec[];
}

interface AddressGroup {
  I: string[];
  Q: string[];
  M: string[];
  DB: string[];
  T: string[];
  C: string[];
}

interface DbTouched {
  db: string;
  offsets_or_members: string[];
}

interface DependencyFlags {
  uses_jumps: boolean;
  uses_indirect_addressing: boolean;
}

export interface Dependencies {
  reads: AddressGroup;
  writes: AddressGroup;
  dbs_touched: DbTouched[];
  flags: DependencyFlags;
  called_blocks: string[];
  tia_checklist: string[];
}

export interface FunctionalitySummary {
  overview: Overview;
  sequences: Sequence[];
  outputs: OutputItem[];
  timers: TimerItem[];
  data_blocks: DataBlockItem[];
  safety_and_interlocks: SafetyItem[];
  assumptions: AssumptionItem[];
  warnings?: WarningItem[];
  dependencies?: Dependencies;
}

function CollapsibleSection({ title, icon, count, children, defaultOpen = false }: {
  title: string;
  icon: React.ReactNode;
  count: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  if (count === 0) return null;

  return (
    <div className="border-b last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm font-medium hover-elevate"
        data-testid={`section-toggle-${title.toLowerCase().replace(/\s+/g, "-")}`}
      >
        {open ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />}
        {icon}
        <span className="flex-1">{title}</span>
        <Badge variant="secondary" className="text-[10px]">{count}</Badge>
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2">
          {children}
        </div>
      )}
    </div>
  );
}

function AnchorChip({ anchor }: { anchor: string }) {
  if (!anchor) return null;
  return (
    <code className="block mt-1 text-[10px] font-mono text-muted-foreground bg-muted/50 rounded px-1.5 py-0.5 whitespace-pre-wrap break-all leading-relaxed">
      {anchor}
    </code>
  );
}

function SignalBadges({ label, items }: { label: string; items: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="flex items-start gap-1.5 flex-wrap">
      <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide mt-0.5 w-12 flex-shrink-0">{label}</span>
      <div className="flex flex-wrap gap-1">
        {items.map((item, i) => (
          <Badge key={i} variant="outline" className="text-[10px] font-mono py-0">
            {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

export function FunctionalitySummaryView({ summary }: { summary: FunctionalitySummary }) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(summary, null, 2));
    setCopied(true);
    toast({ title: "Copied", description: "Summary JSON copied to clipboard." });
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden text-sm" data-testid="functionality-summary-panel">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b flex-shrink-0">
        <div className="flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-primary" />
          <span className="text-xs font-semibold">Functionality Summary</span>
        </div>
        <button
          type="button"
          onClick={handleCopyJson}
          className="flex items-center gap-1 text-[10px] text-muted-foreground hover-elevate rounded px-1.5 py-0.5"
          data-testid="button-copy-summary"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          JSON
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {summary.overview && (
          <div className="px-3 py-2 border-b bg-muted/30">
            <p className="text-xs font-medium mb-1.5">{summary.overview.one_liner}</p>
            {summary.overview.key_signals && (
              <div className="space-y-1">
                <SignalBadges label="IN" items={summary.overview.key_signals.inputs} />
                <SignalBadges label="OUT" items={summary.overview.key_signals.outputs} />
                <SignalBadges label="MEM" items={summary.overview.key_signals.memory} />
                <SignalBadges label="DB" items={summary.overview.key_signals.dbs} />
                <SignalBadges label="TMR" items={summary.overview.key_signals.timers} />
              </div>
            )}
          </div>
        )}

        <CollapsibleSection
          title="Sequences"
          icon={<Zap className="w-3.5 h-3.5 text-yellow-500" />}
          count={summary.sequences?.length || 0}
        >
          {summary.sequences?.map((seq) => (
            <div key={seq.id} className="rounded-md border bg-card p-2 space-y-1">
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono py-0">{seq.id}</Badge>
                <span className="text-xs font-medium">{seq.title}</span>
              </div>
              <p className="text-[11px] text-muted-foreground"><span className="font-medium">When:</span> {seq.when}</p>
              {seq.then?.length > 0 && (
                <ul className="text-[11px] text-muted-foreground space-y-0.5 pl-3">
                  {seq.then.map((t, i) => (
                    <li key={i} className="flex items-start gap-1">
                      <ArrowRight className="w-3 h-3 mt-0.5 flex-shrink-0 text-muted-foreground/60" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              )}
              <AnchorChip anchor={seq.scl_anchor} />
            </div>
          ))}
        </CollapsibleSection>

        <CollapsibleSection
          title="Outputs"
          icon={<ArrowRight className="w-3.5 h-3.5 text-green-500" />}
          count={summary.outputs?.length || 0}
        >
          {summary.outputs?.map((out) => (
            <div key={out.id} className="rounded-md border bg-card p-2 space-y-1">
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono py-0">{out.id}</Badge>
                <span className="text-xs font-medium font-mono">{out.output}</span>
              </div>
              <p className="text-[11px] text-muted-foreground"><span className="font-medium">ON:</span> {out.when_on}</p>
              {out.when_off && <p className="text-[11px] text-muted-foreground"><span className="font-medium">OFF:</span> {out.when_off}</p>}
              {out.notes && <p className="text-[11px] text-muted-foreground italic">{out.notes}</p>}
              <AnchorChip anchor={out.scl_anchor} />
            </div>
          ))}
        </CollapsibleSection>

        <CollapsibleSection
          title="Timers"
          icon={<Timer className="w-3.5 h-3.5 text-blue-500" />}
          count={summary.timers?.length || 0}
        >
          {summary.timers?.map((tmr) => (
            <div key={tmr.id} className="rounded-md border bg-card p-2 space-y-1">
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono py-0">{tmr.id}</Badge>
                <span className="text-xs font-medium font-mono">{tmr.timer}</span>
                {tmr.timer_type && <Badge variant="secondary" className="text-[10px] py-0">{tmr.timer_type}</Badge>}
              </div>
              <p className="text-[11px] text-muted-foreground"><span className="font-medium">IN:</span> {tmr.in_condition}</p>
              <p className="text-[11px] text-muted-foreground"><span className="font-medium">PT:</span> {tmr.pt}</p>
              {tmr.q_usage?.length > 0 && (
                <p className="text-[11px] text-muted-foreground"><span className="font-medium">Q used by:</span> {tmr.q_usage.join(", ")}</p>
              )}
              <AnchorChip anchor={tmr.scl_anchor} />
            </div>
          ))}
        </CollapsibleSection>

        <CollapsibleSection
          title="Data Blocks"
          icon={<Database className="w-3.5 h-3.5 text-purple-500" />}
          count={summary.data_blocks?.length || 0}
        >
          {summary.data_blocks?.map((db) => (
            <div key={db.id} className="rounded-md border bg-card p-2 space-y-1">
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono py-0">{db.id}</Badge>
                <span className="text-xs font-medium font-mono">{db.db}</span>
              </div>
              <p className="text-[11px] text-muted-foreground"><span className="font-medium">Access:</span> {db.access} {db.member_or_offset ? `(${db.member_or_offset})` : ""}</p>
              {db.when && <p className="text-[11px] text-muted-foreground"><span className="font-medium">When:</span> {db.when}</p>}
              {db.effect && <p className="text-[11px] text-muted-foreground"><span className="font-medium">Effect:</span> {db.effect}</p>}
              <AnchorChip anchor={db.scl_anchor} />
            </div>
          ))}
        </CollapsibleSection>

        <CollapsibleSection
          title="Safety & Interlocks"
          icon={<Shield className="w-3.5 h-3.5 text-red-500" />}
          count={summary.safety_and_interlocks?.length || 0}
        >
          {summary.safety_and_interlocks?.map((safe) => (
            <div key={safe.id} className="rounded-md border bg-card p-2 space-y-1">
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono py-0">{safe.id}</Badge>
                <span className="text-xs font-medium">{safe.topic}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">{safe.rule}</p>
              <AnchorChip anchor={safe.scl_anchor} />
            </div>
          ))}
        </CollapsibleSection>

        {(summary.warnings?.length || 0) > 0 && (
          <CollapsibleSection
            title="Warnings"
            icon={<AlertTriangle className="w-3.5 h-3.5 text-red-500" />}
            count={summary.warnings?.length || 0}
          >
            {summary.warnings?.map((w) => (
              <div key={w.id} className="rounded-md border bg-card p-2 space-y-1">
                <div className="flex items-center gap-1.5">
                  <Badge variant="outline" className="text-[10px] font-mono py-0">{w.id}</Badge>
                  <span className="text-xs font-medium">{w.warning}</span>
                </div>
                <p className="text-[11px] text-muted-foreground">{w.reason}</p>
                <AnchorChip anchor={w.scl_anchor} />
              </div>
            ))}
          </CollapsibleSection>
        )}

        <CollapsibleSection
          title="Assumptions"
          icon={<AlertTriangle className="w-3.5 h-3.5 text-amber-500" />}
          count={summary.assumptions?.length || 0}
        >
          {summary.assumptions?.map((a) => (
            <div key={a.id} className="rounded-md border bg-card p-2 space-y-1">
              <div className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono py-0">{a.id}</Badge>
                <span className="text-xs font-medium">{a.assumption}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">{a.reason}</p>
              <AnchorChip anchor={a.scl_anchor} />
            </div>
          ))}
        </CollapsibleSection>

        {summary.dependencies && (
          <>
            <DependenciesSection deps={summary.dependencies} />
          </>
        )}
      </div>
    </div>
  );
}

function AddressAreaRow({ area, items }: { area: string; items: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div className="flex items-start gap-1.5 flex-wrap">
      <span className="text-[10px] text-muted-foreground font-medium font-mono uppercase tracking-wide mt-0.5 w-6 flex-shrink-0">{area}</span>
      <div className="flex flex-wrap gap-1">
        {items.map((item, i) => (
          <Badge key={i} variant="outline" className="text-[10px] font-mono py-0">{item}</Badge>
        ))}
      </div>
    </div>
  );
}

function DependenciesSection({ deps }: { deps: Dependencies }) {
  const readCount = Object.values(deps.reads).reduce((s, a) => s + (a?.length || 0), 0);
  const writeCount = Object.values(deps.writes).reduce((s, a) => s + (a?.length || 0), 0);
  const totalItems = readCount + writeCount + (deps.dbs_touched?.length || 0) + (deps.called_blocks?.length || 0) + (deps.tia_checklist?.length || 0);

  if (totalItems === 0) return null;

  return (
    <>
      {readCount > 0 && (
        <CollapsibleSection
          title="Reads"
          icon={<Link2 className="w-3.5 h-3.5 text-cyan-500" />}
          count={readCount}
        >
          <div className="space-y-1">
            <AddressAreaRow area="I" items={deps.reads.I} />
            <AddressAreaRow area="Q" items={deps.reads.Q} />
            <AddressAreaRow area="M" items={deps.reads.M} />
            <AddressAreaRow area="DB" items={deps.reads.DB} />
            <AddressAreaRow area="T" items={deps.reads.T} />
            <AddressAreaRow area="C" items={deps.reads.C} />
          </div>
        </CollapsibleSection>
      )}

      {writeCount > 0 && (
        <CollapsibleSection
          title="Writes"
          icon={<ArrowRight className="w-3.5 h-3.5 text-orange-500" />}
          count={writeCount}
        >
          <div className="space-y-1">
            <AddressAreaRow area="I" items={deps.writes.I} />
            <AddressAreaRow area="Q" items={deps.writes.Q} />
            <AddressAreaRow area="M" items={deps.writes.M} />
            <AddressAreaRow area="DB" items={deps.writes.DB} />
            <AddressAreaRow area="T" items={deps.writes.T} />
            <AddressAreaRow area="C" items={deps.writes.C} />
          </div>
        </CollapsibleSection>
      )}

      {(deps.dbs_touched?.length || 0) > 0 && (
        <CollapsibleSection
          title="DBs Touched"
          icon={<Database className="w-3.5 h-3.5 text-purple-500" />}
          count={deps.dbs_touched.length}
        >
          {deps.dbs_touched.map((db, i) => (
            <div key={i} className="rounded-md border bg-card p-2 space-y-1">
              <span className="text-xs font-medium font-mono">{db.db}</span>
              {db.offsets_or_members?.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {db.offsets_or_members.map((m, j) => (
                    <Badge key={j} variant="outline" className="text-[10px] font-mono py-0">{m}</Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </CollapsibleSection>
      )}

      {((deps.flags?.uses_jumps || deps.flags?.uses_indirect_addressing) || (deps.called_blocks?.length || 0) > 0) && (
        <CollapsibleSection
          title="Flags & Called Blocks"
          icon={<GitBranch className="w-3.5 h-3.5 text-indigo-500" />}
          count={(deps.flags?.uses_jumps ? 1 : 0) + (deps.flags?.uses_indirect_addressing ? 1 : 0) + (deps.called_blocks?.length || 0)}
        >
          <div className="space-y-1">
            {deps.flags?.uses_jumps && (
              <div className="flex items-center gap-1.5">
                <Badge variant="secondary" className="text-[10px] py-0">JUMPS</Badge>
                <span className="text-[11px] text-muted-foreground">Uses jump instructions (JU/JCN/JC)</span>
              </div>
            )}
            {deps.flags?.uses_indirect_addressing && (
              <div className="flex items-center gap-1.5">
                <Badge variant="secondary" className="text-[10px] py-0">INDIRECT</Badge>
                <span className="text-[11px] text-muted-foreground">Uses indirect addressing (AR1/AR2)</span>
              </div>
            )}
            {deps.called_blocks?.map((block, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] font-mono py-0">{block}</Badge>
                <span className="text-[11px] text-muted-foreground">Called block</span>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}

      {(deps.tia_checklist?.length || 0) > 0 && (
        <CollapsibleSection
          title="TIA Checklist"
          icon={<CheckSquare className="w-3.5 h-3.5 text-emerald-500" />}
          count={deps.tia_checklist.length}
        >
          <ul className="space-y-1">
            {deps.tia_checklist.map((item, i) => (
              <li key={i} className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
                <CheckSquare className="w-3 h-3 mt-0.5 flex-shrink-0 text-emerald-500/60" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CollapsibleSection>
      )}
    </>
  );
}
