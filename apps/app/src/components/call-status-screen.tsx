import { PhoneOff } from "lucide-react";

import { Button } from "#/components/ui/button";

interface CallStatusScreenProps {
  message: string;
  onLeave: () => void;
}

/** Fills the call screen while there is no meeting to show, so the call can always be ended. */
export function CallStatusScreen({ message, onLeave }: CallStatusScreenProps) {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-4 p-8 text-center">
      <p className="text-muted-foreground" role="status">
        {message}
      </p>
      <Button className="gap-2" onClick={onLeave} variant="destructive">
        <PhoneOff className="h-4 w-4" />
        End Call
      </Button>
    </div>
  );
}
