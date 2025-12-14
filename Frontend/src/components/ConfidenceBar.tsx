import { useState, useEffect } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface ConfidenceBarProps {
  label: string;
  confidences: Record<string, number>;
  highlighted?: boolean;
}

const ConfidenceBar = ({ label, confidences, highlighted = false }: ConfidenceBarProps) => {
  const sortedEntries = Object.entries(confidences).sort((a, b) => b[1] - a[1]);
  const topConfidence = sortedEntries[0];
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    // Trigger animation on mount
    const timer = setTimeout(() => setAnimate(true), 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <TooltipProvider>
      <div className="space-y-1.5 group">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-foreground transition-colors duration-200">{label}</span>
          <span className="text-muted-foreground transition-colors duration-200 group-hover:text-accent-primary">
            {Math.round(topConfidence[1] * 100)}%
          </span>
        </div>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className={`
                  h-full transition-all duration-500 ease-out
                  ${highlighted ? 'bg-accent-primary' : 'bg-foreground group-hover:bg-accent-primary'}
                `}
                style={{ 
                  width: animate ? `${topConfidence[1] * 100}%` : '0%',
                  transitionDelay: '50ms'
                }}
              />
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs">
            <div className="space-y-1">
              {sortedEntries.map(([key, value]) => (
                <div key={key} className="flex justify-between gap-4 text-xs">
                  <span className="font-medium">{key}</span>
                  <span className="text-muted-foreground">{Math.round(value * 100)}%</span>
                </div>
              ))}
            </div>
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
};

export default ConfidenceBar;
