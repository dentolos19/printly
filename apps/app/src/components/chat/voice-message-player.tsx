import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "#/components/ui/button";
import { Slider } from "#/components/ui/slider";

export interface VoiceMessagePlayerProps {
  url: string;
  duration: number;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function VoiceMessagePlayer({ url, duration }: VoiceMessagePlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  const handlePlayPause = useCallback(() => {
    if (!audioRef.current) return;

    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  }, [isPlaying]);

  const handleSeek = useCallback((value: number[]) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = value[0];
    setCurrentTime(value[0]);
  }, []);

  useEffect(() => {
    const audio = new Audio(url);
    audioRef.current = audio;

    audio.addEventListener("loadedmetadata", () => {
      setIsLoaded(true);
    });

    audio.addEventListener("play", () => {
      setIsPlaying(true);
    });

    audio.addEventListener("pause", () => {
      setIsPlaying(false);
    });

    audio.addEventListener("timeupdate", () => {
      setCurrentTime(audio.currentTime);
    });

    audio.addEventListener("ended", () => {
      setIsPlaying(false);
      setCurrentTime(0);
    });

    audio.addEventListener("error", () => {
      console.error("Error loading audio:", url);
    });

    return () => {
      audio.pause();
      audio.src = "";
    };
  }, [url]);

  return (
    <div className="flex w-72 max-w-full items-center gap-2 rounded-2xl border p-2 pr-3">
      <Button
        aria-label={isPlaying ? "Pause Voice Message" : "Play Voice Message"}
        className="shrink-0"
        disabled={!isLoaded}
        onClick={handlePlayPause}
        size="icon"
        variant="ghost"
      >
        {isPlaying ? <Pause /> : <Play />}
      </Button>
      <Slider
        aria-label="Position"
        className="min-w-0 flex-1"
        disabled={!isLoaded}
        max={duration}
        onValueChange={handleSeek}
        step={0.1}
        value={[currentTime]}
      />
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {formatDuration(currentTime || duration)}
      </span>
    </div>
  );
}
