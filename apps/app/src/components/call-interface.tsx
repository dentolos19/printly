import { Phone, PhoneOff, Video } from "lucide-react";
import { lazy, Suspense } from "react";

import type { CallRoomProps } from "#/components/call-room";
import { CallStatusScreen } from "#/components/call-status-screen";
import { Button } from "#/components/ui/button";
import { Card } from "#/components/ui/card";
import { CallType } from "#/lib/types/call";

// The calling library is large and only runs in the browser, so it loads when a call starts
const CallRoom = lazy(() => import("#/components/call-room"));

export function CallInterface(props: CallRoomProps) {
  return (
    // Above the chatbot button, which would cover the call's controls
    <div className="fixed inset-0 z-60 bg-background">
      <Suspense fallback={<CallStatusScreen message="Connecting..." onLeave={props.onLeave} />}>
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
  return (
    <Card className="fixed top-20 right-4 z-50 w-96 animate-in p-6 shadow-lg slide-in-from-top-5">
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
          {callType === CallType.Video ? (
            <Video className="h-8 w-8 text-primary" />
          ) : (
            <Phone className="h-8 w-8 animate-pulse text-primary" />
          )}
        </div>
        <div className="flex-1">
          <h3 className="font-semibold">{callerName}</h3>
          <p className="text-sm text-muted-foreground">
            Incoming {callType === CallType.Audio ? "voice" : "video"} call...
          </p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <Button className="flex-1 gap-2" onClick={onDecline} variant="destructive">
          <PhoneOff className="h-4 w-4" />
          Decline
        </Button>
        <Button className="flex-1 gap-2" onClick={onAnswer}>
          {callType === CallType.Video ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
          Answer
        </Button>
      </div>
    </Card>
  );
}
