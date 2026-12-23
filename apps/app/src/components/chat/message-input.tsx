import { FileIcon, MicIcon, PaperclipIcon, SendIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { formatFileSize } from "#/components/chat/file-attachment";
import { Button } from "#/components/ui/button";
import { Textarea } from "#/components/ui/textarea";
import { toPlainText } from "#/lib/message";

export interface ReplyInfo {
  messageId: string;
  senderName: string;
  content: string;
}

export type MessageInputProps = {
  disabled: boolean;
  replyTo: ReplyInfo | null;
  onCancelReply: () => void;
  onSend: (content: string, replyToMessageId?: string) => void;
  onSendFile: (file: File, content: string, replyToMessageId?: string) => void;
  onSendVoice: (blob: Blob, duration: number, replyToMessageId?: string) => void;
  onTypingStart: () => void;
  onTypingStop: () => void;
};

// Match the types and size that the server accepts
const ACCEPTED_FILE_TYPES =
  "image/png,image/jpeg,image/gif,image/webp,application/pdf,audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,audio/webm,video/mp4,video/webm";
const MAX_FILE_SIZE_MB = 50;
const MAX_RECORDING_SECONDS = 120;

function formatRecordingTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function MessageInput({
  disabled,
  onCancelReply,
  onSend,
  onSendFile,
  onSendVoice,
  onTypingStart,
  onTypingStop,
  replyTo,
}: MessageInputProps) {
  const [content, setContent] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);

  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const sendRecordingRef = useRef(false);

  const handleTyping = useCallback(() => {
    if (!isTyping) {
      setIsTyping(true);
      onTypingStart();
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      onTypingStop();
    }, 3000);
  }, [isTyping, onTypingStart, onTypingStop]);

  const clearInput = useCallback(() => {
    setContent("");
    setSelectedFile(null);
    setFilePreview(null);
    onCancelReply();

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    if (isTyping) {
      setIsTyping(false);
      onTypingStop();
    }
  }, [isTyping, onTypingStop, onCancelReply]);

  const handleSend = useCallback(() => {
    if (disabled) return;

    // Send file with optional message
    if (selectedFile) {
      onSendFile(selectedFile, content.trim(), replyTo?.messageId);
      clearInput();
      return;
    }

    // Send text message
    if (content.trim()) {
      onSend(content.trim(), replyTo?.messageId);
      clearInput();
    }
  }, [content, disabled, onSend, onSendFile, selectedFile, replyTo, clearInput]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    handleTyping();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file size
    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      toast.error(`Choose a file that is ${MAX_FILE_SIZE_MB} MB or smaller.`);
      e.target.value = "";
      return;
    }

    setSelectedFile(file);

    // Create preview for images
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (e) => setFilePreview(e.target?.result as string);
      reader.readAsDataURL(file);
    } else {
      setFilePreview(null);
    }

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setFilePreview(null);
  };

  const endRecording = (send: boolean) => {
    const recorder = mediaRecorderRef.current;
    if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current);
    recordingIntervalRef.current = null;
    if (!send) audioChunksRef.current = [];
    sendRecordingRef.current = send;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  };

  const startRecording = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      console.error("Failed to start recording:", error);
      toast.error("Printly cannot use your microphone. Allow it in your browser, then try again.");
      return;
    }

    const recorder = new MediaRecorder(stream, {
      mimeType: MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4",
    });
    audioChunksRef.current = [];
    mediaRecorderRef.current = recorder;
    const startedAt = Date.now();
    const getSeconds = () => Math.min(Math.floor((Date.now() - startedAt) / 1000), MAX_RECORDING_SECONDS);

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) audioChunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      setIsRecording(false);
      const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType });
      if (sendRecordingRef.current && blob.size > 0) {
        onSendVoice(blob, Math.max(getSeconds(), 1), replyTo?.messageId);
        onCancelReply();
      }
    };

    recorder.start(100);
    setIsRecording(true);
    setRecordingDuration(0);
    recordingIntervalRef.current = setInterval(() => {
      setRecordingDuration(getSeconds());
      if (getSeconds() >= MAX_RECORDING_SECONDS) endRecording(true);
    }, 1000);
  };

  // Leaving the page turns the microphone off and drops the recording
  const endRecordingRef = useRef(endRecording);
  useEffect(() => {
    endRecordingRef.current = endRecording;
  });
  useEffect(
    () => () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      endRecordingRef.current(false);
    },
    [],
  );

  useEffect(() => {
    if (replyTo && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [replyTo]);

  const canSend = content.trim() || selectedFile;

  return (
    <div className="flex flex-col gap-2">
      {replyTo && (
        <div className="flex items-center gap-2 border-l-2 pl-3">
          <div className="min-w-0 flex-1 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">Replying to {replyTo.senderName}</span>
            <p className="truncate">{toPlainText(replyTo.content)}</p>
          </div>
          <Button aria-label="Cancel Reply" onClick={onCancelReply} size="icon-sm" variant="ghost">
            <XIcon />
          </Button>
        </div>
      )}

      {selectedFile && (
        <div className="flex items-center gap-3 rounded-xl border p-2">
          {filePreview ? (
            <img alt="" className="size-10 rounded-md object-cover" src={filePreview} />
          ) : (
            <div className="flex size-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <FileIcon aria-hidden className="size-5" />
            </div>
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium">{selectedFile.name}</p>
            <p className="text-xs text-muted-foreground">{formatFileSize(selectedFile.size)}</p>
          </div>
          <Button aria-label="Remove File" onClick={clearSelectedFile} size="icon-sm" variant="ghost">
            <XIcon />
          </Button>
        </div>
      )}

      {isRecording ? (
        <div className="flex min-h-14 items-center gap-2 rounded-xl border p-1.5 pl-4">
          <span aria-hidden className="size-2.5 animate-pulse rounded-full bg-destructive" />
          <span className="flex-1 text-sm tabular-nums" role="timer">
            Recording {formatRecordingTime(recordingDuration)}
          </span>
          <Button onClick={() => endRecording(false)} variant="ghost">
            Cancel
          </Button>
          <Button disabled={recordingDuration === 0} onClick={() => endRecording(true)}>
            <SendIcon data-icon="inline-start" />
            Send
          </Button>
        </div>
      ) : (
        <div className="flex min-h-14 items-end gap-1 rounded-xl border bg-background p-1.5 transition-shadow has-[textarea:focus-visible]:border-ring has-[textarea:focus-visible]:ring-3 has-[textarea:focus-visible]:ring-ring/50">
          <Button
            aria-label="Attach File"
            className="shrink-0"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            size="icon-lg"
            title="Attach File"
            variant="ghost"
          >
            <PaperclipIcon />
          </Button>
          <input
            accept={ACCEPTED_FILE_TYPES}
            aria-label="File"
            className="hidden"
            onChange={handleFileSelect}
            ref={fileInputRef}
            type="file"
          />
          <Textarea
            aria-label="Message"
            className="max-h-40 min-h-10 resize-none border-0 bg-transparent py-2.5 shadow-none focus-visible:ring-0 dark:bg-transparent"
            maxLength={10_000}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="Write a message"
            ref={textareaRef}
            rows={1}
            value={content}
          />
          {canSend ? (
            <Button aria-label="Send" className="shrink-0" disabled={disabled} onClick={handleSend} size="icon-lg">
              <SendIcon />
            </Button>
          ) : (
            <Button
              aria-label="Record Voice Message"
              className="shrink-0"
              disabled={disabled}
              onClick={startRecording}
              size="icon-lg"
              title="Record Voice Message"
              variant="ghost"
            >
              <MicIcon />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
