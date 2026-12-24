import { PhoneIcon, PhoneOffIcon, VideoIcon } from "lucide-react";
import { lazy, Suspense } from "react";

import type { CallRoomProps } from "#/components/call-room";
import { CallStatusScreen } from "#/components/call-status-screen";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { CallType } from "#/lib/server/conversation";

// The calling library is large and only runs in the browser, so it loads when a call starts
const CallRoom = lazy(() => import("#/components/call-room"));

export function CallInterface(props: CallRoomProps) {
  return (
    // Above the chatbot button, which would cover the call's controls
    <div className="fixed inset-x-0 top-0 bottom-(--concept-notice-height) z-60 bg-background">
      <Suspense fallback={<CallStatusScreen busy message="Connecting…" onLeave={props.onLeave} />}>
        <CallRoom {...props} />
      </Suspense>
    </div>
  );
}

interface IncomingCallNotificationProps {
  callerName: string;
  callType: CallType;
  onAnswer: () => void;
  onDecline: () => void;
}

export function IncomingCallNotification({ callerName, callType, onAnswer, onDecline }: IncomingCallNotificationProps) {
  const isVideo = callType === CallType.Video;
  const CallIcon = isVideo ? VideoIcon : PhoneIcon;

  return (
    <Card
      aria-label="Incoming call"
      className="fixed inset-x-4 top-18 z-50 gap-4 p-4 shadow-lg sm:left-auto sm:w-88"
      role="alertdialog"
    >
      <div className="flex items-center gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <CallIcon aria-hidden className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{callerName}</p>
          <p className="text-sm text-muted-foreground">Incoming {isVideo ? "video" : "voice"} call</p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={onDecline} variant="destructive">
          <PhoneOffIcon data-icon="inline-start" />
          Decline
        </Button>
        <Button className="flex-1" onClick={onAnswer}>
          <CallIcon data-icon="inline-start" />
          Answer
        </Button>
      </div>
    </Card>
  );
}
