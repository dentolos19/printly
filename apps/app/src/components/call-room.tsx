import { useRealtimeKitClient } from "@cloudflare/realtimekit-react";
import { provideRtkDesignSystem, RtkMeeting } from "@cloudflare/realtimekit-react-ui";
import { PhoneOffIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { CallStatusScreen } from "#/components/call-status-screen";
import { Button } from "#/components/ui/button";
import { CallType } from "#/lib/server/conversation";
import { API_URL } from "#/lib/server/request";

export interface CallRoomProps {
  token: string;
  isCaller: boolean;
  callType: CallType;
  onLeave: () => void;
  callId: string;
  accessToken: string;
}

// RealtimeKit can lose someone's audio and video when two people join in the same instant, which happens when a call is
// answered right away. The caller joins at once and everyone else a moment later.
const ANSWER_DELAY = 1500;

type Meeting = NonNullable<ReturnType<typeof useRealtimeKitClient>[0]>;

/**
 * Records this person's microphone for the call notes and uploads it when the call ends. Muting replaces the
 * microphone track, so the tracks feed one continuous stream, which stays silent while muted.
 */
function useMicrophoneRecording(meeting: Meeting | undefined, callId: string, accessToken: string) {
  const accessTokenRef = useRef(accessToken);
  useEffect(() => {
    accessTokenRef.current = accessToken;
  }, [accessToken]);

  useEffect(() => {
    const mimeType = "audio/webm;codecs=opus";
    if (!meeting || !MediaRecorder.isTypeSupported(mimeType)) return;

    const context = new AudioContext();
    const output = context.createMediaStreamDestination();
    const recorder = new MediaRecorder(output.stream, { mimeType, audioBitsPerSecond: 64_000 });
    const chunks: Blob[] = [];
    let source: MediaStreamAudioSourceNode | undefined;

    const connect = ({ audioEnabled, audioTrack }: { audioEnabled: boolean; audioTrack?: MediaStreamTrack }) => {
      source?.disconnect();
      source = undefined;
      if (!audioEnabled || !audioTrack) return;
      void context.resume();
      source = context.createMediaStreamSource(new MediaStream([audioTrack]));
      source.connect(output);
      if (recorder.state === "inactive") recorder.start(3000);
    };

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onstop = async () => {
      const blob = new Blob(chunks, { type: recorder.mimeType });
      if (blob.size < 5000) return;

      const body = new FormData();
      body.append("audioFile", blob, "call-recording.webm");
      try {
        const response = await fetch(`${API_URL}/conversation/call/${callId}/upload-recording`, {
          method: "POST",
          headers: { Authorization: `Bearer ${accessTokenRef.current}` },
          body,
        });
        if (!response.ok) console.error("[CallRoom] Failed to upload the recording:", response.status);
      } catch (error) {
        console.error("[CallRoom] Failed to upload the recording:", error);
      }
    };

    connect(meeting.self);
    meeting.self.on("audioUpdate", connect);

    return () => {
      meeting.self.removeListener("audioUpdate", connect);
      if (recorder.state !== "inactive") recorder.stop();
      source?.disconnect();
      void context.close();
    };
  }, [meeting, callId]);
}

export default function CallRoom({ token, isCaller, callType, onLeave, callId, accessToken }: CallRoomProps) {
  const [meeting, initMeeting] = useRealtimeKitClient();
  const [status, setStatus] = useState<"connecting" | "joined" | "failed">("connecting");
  const [isDisconnected, setIsDisconnected] = useState(false);
  const onLeaveRef = useRef(onLeave);
  useEffect(() => {
    onLeaveRef.current = onLeave;
  }, [onLeave]);

  useEffect(() => {
    if (!meeting) {
      const defaults = { audio: true, video: callType === CallType.Video };
      initMeeting({ authToken: token, defaults }).catch((error) => {
        console.error("[CallRoom] Failed to prepare the call:", error);
        setStatus("failed");
      });
      return;
    }

    const handleRoomJoined = () => {
      setStatus("joined");
      setIsDisconnected(false);
    };
    const handleRoomLeft = ({ state }: { state: string }) => {
      // The meeting reconnects by itself after a lost connection, so only a final departure ends the call
      if (state === "disconnected" || state === "failed") setIsDisconnected(true);
      else onLeaveRef.current();
    };
    meeting.self.on("roomJoined", handleRoomJoined);
    meeting.self.on("roomLeft", handleRoomLeft);
    const timer = setTimeout(
      () => {
        meeting.join().catch((error) => {
          console.error("[CallRoom] Failed to join the call:", error);
          setStatus("failed");
        });
      },
      isCaller ? 0 : ANSWER_DELAY,
    );
    return () => {
      clearTimeout(timer);
      meeting.self.removeListener("roomJoined", handleRoomJoined);
      meeting.self.removeListener("roomLeft", handleRoomLeft);
      // Leaving fails when the call ends before this person joined, which needs no handling
      meeting.leave().catch(() => {});
    };
  }, [callType, initMeeting, isCaller, meeting, token]);

  useMicrophoneRecording(status === "joined" ? meeting : undefined, callId, accessToken);

  const applyTheme = useCallback((element: HTMLDivElement | null) => {
    if (!element) return;
    provideRtkDesignSystem(element, {
      theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
      googleFont: undefined,
      fontFamily: "Inter Variable, sans-serif",
      borderRadius: "rounded",
    });
  }, []);

  if (status !== "joined" || !meeting) {
    const failed = status === "failed";
    return (
      <CallStatusScreen
        busy={!failed}
        message={failed ? "You could not join the call." : "Connecting…"}
        onLeave={onLeave}
      />
    );
  }

  return (
    <div className="relative size-full" ref={applyTheme}>
      {/* The component reads the other settings when it receives the meeting, so the meeting has to come last. */}
      <RtkMeeting
        applyDesignSystem={false}
        className="size-full"
        mode="fill"
        showSetupScreen={false}
        meeting={meeting}
      />
      {isDisconnected && (
        <Button className="absolute top-16 right-4" onClick={onLeave} variant="destructive">
          <PhoneOffIcon data-icon="inline-start" />
          End Call
        </Button>
      )}
    </div>
  );
}
