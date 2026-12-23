/**
 * Shared save status indicator component
 */

import { AlertTriangle, Cloud, Loader2 } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "#/components/ui/tooltip";
import type { SaveStatus } from "#/routes/(tools)/-shared/hooks/use-auto-save";

type SaveIndicatorProps = {
  status: SaveStatus;
  lastSavedAt: Date | null;
  isDirty: boolean;
};

export function SaveIndicator({ status, lastSavedAt, isDirty }: SaveIndicatorProps) {
  const saveStatusIcon = {
    idle: null,
    saving: <Loader2 className="h-3 w-3 animate-spin" />,
    saved: <Cloud className="h-3 w-3" />,
    error: <AlertTriangle className="h-3 w-3 text-destructive" />,
  };

  const saveStatusText = {
    idle: "Not saved",
    saving: "Saving…",
    saved: lastSavedAt ? formatLastSaved(lastSavedAt) : "Saved",
    error: "Not saved",
  };

  // Nothing has changed since it was opened
  if (status === "idle" && !isDirty) return null;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          {saveStatusIcon[status]}
          <span>{saveStatusText[status]}</span>
        </div>
      </TooltipTrigger>
      <TooltipContent>{isDirty ? "Unsaved changes" : "All changes saved"}</TooltipContent>
    </Tooltip>
  );
}

function formatLastSaved(lastSavedAt: Date): string {
  const now = new Date();
  const diff = now.getTime() - lastSavedAt.getTime();
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);

  if (seconds < 60) return "Saved just now";
  if (minutes < 60) return `Saved ${minutes}m ago`;
  return `Saved at ${lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
}
