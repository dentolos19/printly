import { useCallback, useEffect, useRef, useState } from "react";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

type SaveOptions = {
  /** Saves even when nothing has changed since the last save. */
  force?: boolean;
  nameOverride?: string;
};

type Contents = {
  data: string;
  cover?: string;
};

const SAVE_DELAY_MS = 3000;

/** Saves a design or an imprint once changes pause. The first save of a new one gives it an ID. */
export function useAutoSave({
  initialId,
  name,
  onSave,
  serialize,
}: {
  initialId: string | null;
  name: string;
  /** Resolves with the ID, which is new when there was none. */
  onSave: (document: Contents & { id: string | null; name: string }) => Promise<string>;
  /** Returns nothing while there is nothing to save yet. */
  serialize: () => Contents | null;
}) {
  const [id, setId] = useState(initialId);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savePromiseRef = useRef<Promise<string | null>>(Promise.resolve(null));
  const lastSavedRef = useRef<string | null>(null);
  const changeCountRef = useRef(0);

  // Saves run from timers and after other saves, so they read the current values instead of the ones they started with
  const latestRef = useRef({ id, name, onSave, serialize });
  useEffect(() => {
    latestRef.current = { id, name, onSave, serialize };
  }, [id, name, onSave, serialize]);

  const save = useCallback(async ({ force, nameOverride }: SaveOptions) => {
    const { id, name, onSave, serialize } = latestRef.current;
    const changeCount = changeCountRef.current;

    try {
      const contents = serialize();
      if (!contents) return id;

      const document = { ...contents, name: nameOverride ?? name };
      const fingerprint = JSON.stringify(document);
      if (!force && id && lastSavedRef.current === fingerprint) {
        setSaveStatus("saved");
        setIsDirty(false);
        return id;
      }

      setSaveStatus("saving");
      const savedId = await onSave({ ...document, id });
      lastSavedRef.current = fingerprint;
      latestRef.current.id = savedId;
      setId(savedId);

      setSaveStatus("saved");
      setLastSavedAt(new Date());
      // Changes made while saving still have their own save coming
      if (changeCountRef.current === changeCount) setIsDirty(false);
      return savedId;
    } catch (error) {
      console.error("Failed to save:", error);
      setSaveStatus("error");
      return null;
    }
  }, []);

  const saveNow = useCallback(
    (options: SaveOptions = {}) => {
      // One save at a time, so a new document is created once and the newest data is written last
      savePromiseRef.current = savePromiseRef.current.then(() => save(options));
      return savePromiseRef.current;
    },
    [save],
  );

  const triggerAutoSave = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    changeCountRef.current++;
    setIsDirty(true);
    timeoutRef.current = setTimeout(() => void saveNow(), SAVE_DELAY_MS);
  }, [saveNow]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return { id, isDirty, lastSavedAt, saveNow, saveStatus, triggerAutoSave };
}
