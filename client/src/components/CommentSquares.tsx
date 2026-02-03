import type { CommentPrefs } from "../lib/commentPrefs";

type Props = {
  value: CommentPrefs;
  onChange: (next: CommentPrefs) => void;
};

function SquareButton({
  active,
  disabled,
  title,
  label,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  title: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={[
        "h-7 px-2 rounded-md border text-xs font-semibold transition",
        disabled
          ? "cursor-not-allowed border-muted bg-muted/50 text-muted-foreground/30"
          : active
          ? "border-primary/40 bg-primary/20 text-foreground"
          : "border-border bg-muted/30 text-muted-foreground hover:bg-muted/50",
      ].join(" ")}
      aria-pressed={active}
      data-testid={`toggle-comment-${label.toLowerCase()}`}
    >
      {label}
    </button>
  );
}

export function CommentSquares({ value, onChange }: Props) {
  const set = (patch: Partial<CommentPrefs>) => onChange({ ...value, ...patch });

  return (
    <div className="flex items-center gap-3">
      <div className="text-xs text-muted-foreground leading-4">
        <div className="font-medium text-foreground/80">Comments</div>
        <div>Select what to include.</div>
      </div>

      <div className="flex items-center gap-1.5">
        <SquareButton
          active={value.sectionHeaders}
          title="Section headers: adds // --- labels"
          label="Sections"
          onClick={() => set({ sectionHeaders: !value.sectionHeaders })}
        />
        <SquareButton
          active={value.logicExplanations}
          title="Logic explanations: adds short // WHY: notes"
          label="Explain"
          onClick={() => set({ logicExplanations: !value.logicExplanations })}
        />
        <SquareButton
          active={value.warningsAssumptions}
          title="Warnings & assumptions: shows // WARN: and // ASSUME: near affected lines"
          label="Warn"
          onClick={() => set({ warningsAssumptions: !value.warningsAssumptions })}
        />
        <SquareButton
          active={value.originalStlLines}
          title="Original STL: adds // STL: context lines"
          label="STL"
          onClick={() => set({ originalStlLines: !value.originalStlLines })}
        />
      </div>
    </div>
  );
}
