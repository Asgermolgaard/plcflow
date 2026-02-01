import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";

interface CodeViewerProps {
  title?: string;
  code: string;
  className?: string;
  onCopy?: (code: string) => void;
  actions?: React.ReactNode;
  compact?: boolean;
  maxHeight?: string;
  testIdSuffix?: string;
}

export function CodeViewer({ 
  title, 
  code, 
  className = "", 
  onCopy, 
  actions,
  compact = false,
  maxHeight,
  testIdSuffix = ""
}: CodeViewerProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const textWithCRLF = code.replace(/\n/g, "\r\n");
    navigator.clipboard.writeText(textWithCRLF);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onCopy?.(code);
  };

  const headerPadding = compact ? "p-2" : "p-3";
  const codePadding = compact ? "p-3" : "p-4";
  const fontSize = compact ? "text-xs" : "text-sm";
  const titleSize = compact ? "text-xs" : "text-sm";
  const buttonHeight = compact ? "h-7" : "";
  const iconSize = compact ? "w-3 h-3" : "w-3.5 h-3.5";

  return (
    <div className={`flex flex-col h-full ${className}`}>
      {title && (
        <div className={`flex items-center justify-between ${headerPadding} border-b flex-shrink-0 bg-muted/30`}>
          <span className={`${titleSize} font-medium truncate text-muted-foreground`}>{title}</span>
          <div className="flex items-center gap-1 flex-shrink-0">
            {actions}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className={`gap-1 ${fontSize} ${buttonHeight}`}
              data-testid={`button-code-copy${testIdSuffix}`}
            >
              {copied ? (
                <>
                  <Check className={iconSize} />
                  Copied
                </>
            ) : (
              <>
                <Copy className={iconSize} />
                Copy
              </>
            )}
          </Button>
          </div>
        </div>
      )}
      <div 
        className="flex-1 overflow-auto"
        style={maxHeight ? { maxHeight } : undefined}
      >
        <pre 
          className={`${codePadding} font-mono ${fontSize} whitespace-pre-wrap break-words`} 
          data-testid={`text-code-content${testIdSuffix}`}
        >
          {code}
        </pre>
      </div>
    </div>
  );
}
