import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";

interface CodeViewerProps {
  title: string;
  code: string;
  className?: string;
  onCopy?: () => void;
  actions?: React.ReactNode;
}

export function CodeViewer({ title, code, className = "", onCopy, actions }: CodeViewerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const textWithCRLF = code.replace(/\n/g, "\r\n");
    navigator.clipboard.writeText(textWithCRLF);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onCopy?.();
  };

  return (
    <div className={`flex flex-col h-full ${className}`}>
      <div className="flex items-center justify-between p-3 border-b flex-shrink-0">
        <span className="text-sm font-medium truncate">{title}</span>
        <div className="flex items-center gap-2 flex-shrink-0">
          {actions}
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="gap-1.5 text-xs"
            data-testid="button-code-copy"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-auto">
        <pre className="p-4 font-mono text-sm whitespace-pre-wrap break-words" data-testid="text-code-content">
          {code}
        </pre>
      </div>
    </div>
  );
}
