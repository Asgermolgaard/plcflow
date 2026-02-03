import type { CommentPrefs } from "../lib/commentPrefs";

type Props = {
  value: CommentPrefs;
  onChange: (next: CommentPrefs) => void;
};

function SquareButton({
  active,
  disabled,
  tooltip,
  label,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  tooltip: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <div className="relative inline-block group">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-pressed={active}
        data-testid={`toggle-comment-${label.toLowerCase()}`}
        className={[
          "px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-300",
          "focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900",
          disabled
            ? "cursor-not-allowed bg-muted/50 text-muted-foreground/30"
            : active
            ? "text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 focus:ring-blue-500 shadow-lg shadow-blue-500/30"
            : "text-muted-foreground bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-500 hover:to-gray-600 focus:ring-gray-500 shadow-lg shadow-gray-500/20",
        ].join(" ")}
      >
        {label}
      </button>
      <div className="absolute invisible opacity-0 group-hover:visible group-hover:opacity-100 bottom-full left-1/2 -translate-x-1/2 mb-2 transition-all duration-300 ease-in-out z-50 pointer-events-none">
        <div className="relative px-4 py-2 text-sm text-white bg-gray-900 rounded-lg backdrop-blur-sm bg-opacity-90 border border-gray-700/50 shadow-xl whitespace-nowrap">
          <div className="flex items-center space-x-2">
            <svg className="w-4 h-4 text-blue-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
            </svg>
            <span>{tooltip}</span>
          </div>
          <div className="absolute left-1/2 -translate-x-1/2 -bottom-1 w-2 h-2 bg-gray-900 border-r border-b border-gray-700/50 transform rotate-45" />
        </div>
      </div>
    </div>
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
          tooltip="Section headers: adds // --- labels"
          label="Sections"
          onClick={() => set({ sectionHeaders: !value.sectionHeaders })}
        />
        <SquareButton
          active={value.logicExplanations}
          tooltip="Logic explanations: adds short // WHY: notes"
          label="Explain"
          onClick={() => set({ logicExplanations: !value.logicExplanations })}
        />
        <SquareButton
          active={value.warningsAssumptions}
          tooltip="Warnings & assumptions: shows // WARN: and // ASSUME: near affected lines"
          label="Warn"
          onClick={() => set({ warningsAssumptions: !value.warningsAssumptions })}
        />
        <SquareButton
          active={value.originalStlLines}
          tooltip="Original STL: adds // STL: context lines"
          label="STL"
          onClick={() => set({ originalStlLines: !value.originalStlLines })}
        />
      </div>
    </div>
  );
}
