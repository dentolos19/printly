import { FileTextIcon, PhoneIcon, PhoneMissedIcon, PhoneOffIcon, VideoIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { MessageContent } from "#/components/chat/message-content";
import { Alert, AlertDescription } from "#/components/ui/alert";
import { Button } from "#/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "#/components/ui/dialog";
import { Spinner } from "#/components/ui/spinner";
import { API_URL } from "#/environment";
import { useAuth } from "#/lib/providers/auth";
import { cn, formatMessageTime } from "#/lib/utils";

// Match the server's enums
export enum CallStatus {
  Ringing = 0,
  Ongoing = 1,
  Completed = 2,
  Missed = 3,
  Declined = 4,
  Failed = 5,
}

export enum CallTypeEnum {
  Audio = 0,
  Video = 1,
}

const statusLabels: Record<CallStatus, string> = {
  [CallStatus.Ringing]: "Ringing",
  [CallStatus.Ongoing]: "In progress",
  [CallStatus.Completed]: "Ended",
  [CallStatus.Missed]: "Missed",
  [CallStatus.Declined]: "Declined",
  [CallStatus.Failed]: "Failed",
};

export type CallMessageProps = {
  callDurationSeconds?: number | null;
  callInitiatorName?: string | null;
  callLogId: string;
  callStatus?: CallStatus | null;
  callType?: CallTypeEnum | null;
  canJoinCall: boolean;
  createdAt: string;
  isCurrentUser: boolean;
  isInCall: boolean;
  isRinging: boolean;
  senderName: string;
  onDeclineCall: () => void;
  onJoinCall: () => void;
};

/** Writes a call's length, such as "2m 5s". Calls nobody answered have none. */
export function formatCallDuration(seconds: number | null | undefined): string | null {
  if (!seconds || seconds < 0) return null;
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}s` : `${minutes}m ${seconds % 60}s`;
}

function CallNotes({ callLogId }: { callLogId: string }) {
  const { tokens } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ notes: string; transcript: string } | null>(null);
  const accessToken = tokens?.accessToken;

  useEffect(() => {
    if (!accessToken || result) return;

    let isCurrent = true;
    fetch(`${API_URL}/conversation/call/${callLogId}/notes`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error((await response.text()) || "The notes could not be made.");
        const data = await response.json();
        if (isCurrent) setResult(data);
      })
      .catch((reason) => {
        if (isCurrent) setError(reason instanceof Error ? reason.message : "The notes could not be made.");
      });
    return () => {
      isCurrent = false;
    };
  }, [accessToken, callLogId, result]);

  if (error)
    return (
      <Alert variant="destructive">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  if (!result)
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground" role="status">
        <Spinner />
        Writing the notes…
      </div>
    );
  return (
    <div className="flex max-h-[60dvh] flex-col gap-4 overflow-y-auto" tabIndex={0}>
      <MessageContent>{result.notes}</MessageContent>
      {result.transcript && (
        <details className="border-t pt-4">
          <summary className="cursor-pointer rounded-sm text-sm font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            Transcript
          </summary>
          <MessageContent className="mt-2 text-muted-foreground">{result.transcript}</MessageContent>
        </details>
      )}
    </div>
  );
}

export function CallMessage({
  callDurationSeconds,
  callInitiatorName,
  callLogId,
  callStatus,
  callType,
  canJoinCall,
  createdAt,
  isCurrentUser,
  isInCall,
  isRinging,
  onDeclineCall,
  onJoinCall,
  senderName,
}: CallMessageProps) {
  const [notesOpen, setNotesOpen] = useState(false);
  // A call that just started arrives before its status does
  const status = callStatus ?? CallStatus.Ongoing;
  const isActive = status === CallStatus.Ringing || status === CallStatus.Ongoing;
  const isMissed = status === CallStatus.Missed || status === CallStatus.Declined || status === CallStatus.Failed;
  const CallIcon = callType === CallTypeEnum.Video ? VideoIcon : PhoneIcon;
  const Icon = isMissed ? PhoneMissedIcon : CallIcon;
  const starter = isCurrentUser ? "you" : callInitiatorName || senderName;

  return (
    <div className="mx-auto my-4 flex w-full max-w-md flex-wrap items-center gap-3 rounded-xl border p-3">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full bg-muted",
          isActive && "bg-primary text-primary-foreground",
          isMissed && "text-destructive",
        )}
      >
        <Icon aria-hidden className="size-5" />
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">
          {callType === CallTypeEnum.Video ? "Video Call" : "Voice Call"}
          <span className="font-normal text-muted-foreground">
            {" "}
            {isInCall ? "You are in this call" : (formatCallDuration(callDurationSeconds) ?? statusLabels[status])}
          </span>
        </p>
        <p className="truncate text-xs text-muted-foreground">
          Started by {starter} at {formatMessageTime(createdAt)}
        </p>
      </div>

      {isActive && !isInCall && (isRinging || canJoinCall) && (
        <div className="flex gap-2">
          {isRinging && (
            <Button onClick={onDeclineCall} size="sm" variant="destructive">
              <PhoneOffIcon data-icon="inline-start" />
              Decline
            </Button>
          )}
          <Button onClick={onJoinCall} size="sm">
            <CallIcon data-icon="inline-start" />
            {isRinging ? "Answer" : "Join Call"}
          </Button>
        </div>
      )}
      {status === CallStatus.Completed && (
        <Button onClick={() => setNotesOpen(true)} size="sm" variant="outline">
          <FileTextIcon data-icon="inline-start" />
          AI Call Notes
        </Button>
      )}

      <Dialog onOpenChange={setNotesOpen} open={notesOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>AI Call Notes</DialogTitle>
            <DialogDescription>Written by AI from the call's recording. Check anything important.</DialogDescription>
          </DialogHeader>
          <CallNotes callLogId={callLogId} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
