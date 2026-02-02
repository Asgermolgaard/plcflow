import type { CommentPrefs } from "@/lib/commentPrefs";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, ChevronRight } from "lucide-react";

type Props = {
  value: CommentPrefs;
  onChange: (next: CommentPrefs) => void;
};

export function CommentSettings({ value, onChange }: Props) {
  const set = (patch: Partial<CommentPrefs>) => onChange({ ...value, ...patch });

  return (
    <Card className="p-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium">Comments</div>
          <div className="text-xs text-muted-foreground">
            When off: output is strictly comment-free.
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Label htmlFor="comment-toggle" className="text-sm">Enable</Label>
          <Switch
            id="comment-toggle"
            checked={value.enabled}
            onCheckedChange={(checked) => set({ enabled: checked })}
            data-testid="switch-comments-enabled"
          />
        </div>
      </div>

      <div className="mt-3">
        <button
          type="button"
          onClick={() => set({ advancedOpen: !value.advancedOpen })}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          data-testid="button-toggle-advanced"
        >
          {value.advancedOpen ? (
            <ChevronDown className="w-3 h-3" />
          ) : (
            <ChevronRight className="w-3 h-3" />
          )}
          {value.advancedOpen ? "Hide advanced" : "Show advanced"}
        </button>

        {value.advancedOpen && (
          <div className="mt-3 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Comment density</Label>
              <Select
                value={value.density}
                onValueChange={(v) => set({ density: v as CommentPrefs["density"] })}
              >
                <SelectTrigger className="w-28 h-8 text-xs" data-testid="select-density">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="minimal">Minimal</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="verbose">Verbose</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={value.headers}
                  onCheckedChange={(checked) => set({ headers: Boolean(checked) })}
                  data-testid="checkbox-headers"
                />
                <span>Section headers</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={value.mappings}
                  onCheckedChange={(checked) => set({ mappings: Boolean(checked) })}
                  data-testid="checkbox-mappings"
                />
                <span>Variable mappings</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={value.explanations}
                  onCheckedChange={(checked) => set({ explanations: Boolean(checked) })}
                  data-testid="checkbox-explanations"
                />
                <span>Logic explanations</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <Checkbox
                  checked={value.originalStl}
                  onCheckedChange={(checked) => set({ originalStl: Boolean(checked) })}
                  data-testid="checkbox-original-stl"
                />
                <span>Original STL lines</span>
              </label>
            </div>

            {!value.enabled && (
              <div className="rounded-md border border-amber-400/20 bg-amber-400/10 p-2 text-[11px] text-amber-700 dark:text-amber-200/90">
                Comments are OFF. These advanced choices won't appear in output until you enable comments.
              </div>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
