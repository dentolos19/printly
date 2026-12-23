import { PhoneOffIcon } from "lucide-react";

import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";

interface CallStatusScreenProps {
  /** Shows that something is still happening. */
  busy?: boolean;
  message: string;
  onLeave: () => void;
}

/** Fills the call screen while there is no meeting to show, so the call can always be ended. */
export function CallStatusScreen({ busy = false, message, onLeave }: CallStatusScreenProps) {
  return (
    <div className="flex size-full flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="flex flex-col items-center gap-4">
        {busy && <Spinner aria-hidden className="size-8 text-muted-foreground" />}
        <p className="text-lg font-medium" role="status">
          {message}
        </p>
      </div>
      <Button onClick={onLeave} size="lg" variant="destructive">
        <PhoneOffIcon data-icon="inline-start" />
        End Call
      </Button>
    </div>
  );
}
