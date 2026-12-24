import { useEffect } from "react";

type Shortcut = (event: KeyboardEvent) => void;

/** Names a key press the way shortcuts are written, such as `Alt+V`, `Mod+Shift+Z`, or `Delete`. */
export function toShortcut(event: Pick<KeyboardEvent, "altKey" | "code" | "ctrlKey" | "key" | "metaKey" | "shiftKey">) {
  // Keys with a name, such as Escape and the arrows, work with any modifier
  if (event.key.length > 1) return event.key;

  // Option types symbols on a Mac, so the letter comes from the key itself
  if (event.altKey) return event.code.startsWith("Key") ? `Alt+${event.code.slice(3)}` : null;

  const key = event.key.toUpperCase();
  if (!event.ctrlKey && !event.metaKey) return key;
  return event.shiftKey ? `Mod+Shift+${key}` : `Mod+${key}`;
}

/** Runs a function when its keys are pressed, unless someone is typing. `Mod` is Ctrl, or Command on a Mac. */
export function useShortcuts(shortcuts: Record<string, Shortcut>) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;

      const name = toShortcut(event);
      const shortcut = name && (shortcuts[name] ?? shortcuts[name.replace("Shift+", "")]);
      if (!shortcut) return;

      event.preventDefault();
      shortcut(event);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcuts]);
}
