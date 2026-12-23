/**
 * Shared auto-save hook for designer and imprinter
 * Implements debounced auto-save with optimistic updates
 */

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export type SaveNowOptions = {
  force?: boolean;
  nameOverride?: string;
};

type AutoSaveOptions<T> = {
  /**
   * ID of the current document (null for new documents)
   */
  id: string | null;

  /**
   * Current document name
   */
  name: string;

  /**
   * Function to serialize the current state to save
   */
  serialize: () => T;

  /**
   * Save function that returns the document ID
   */
  onSave?: (data: { name: string; data: string; currentId: string | null } & Partial<T>) => Promise<{ id: string }>;

  /**
   * Debounce delay in milliseconds (default: 3000)
   */
  delay?: number;

  /**
   * Callback when ID changes (for updating URL)
   */
  onIdChange?: (id: string) => void;
};

type AutoSaveReturn = {
  saveStatus: SaveStatus;
  lastSavedAt: Date | null;
  isDirty: boolean;
  triggerAutoSave: () => void;
  saveNow: (options?: SaveNowOptions) => Promise<string | null>;
  setId: (id: string | null) => void;
};

export function useAutoSave<T extends Record<string, unknown>>({
  id: initialId,
  name,
  serialize,
  onSave,
  delay = 3000,
  onIdChange,
}: AutoSaveOptions<T>): AutoSaveReturn {
  const [id, setId] = useState<string | null>(initialId);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  const autoSaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savePromiseRef = useRef<Promise<string | null> | null>(null);
  const lastSavedFingerprintRef = useRef<string | null>(null);
  const changeCountRef = useRef(0);

  // Update ID when it changes externally
  useEffect(() => {
    if (initialId !== id) {
      setId(initialId);
    }
  }, [initialId, id]);

  // Saves run from timers and after other saves, so they read the current values instead of the ones they started with
  const latestRef = useRef({ id, name, onSave, onIdChange, serialize });
  useEffect(() => {
    latestRef.current = { id, name, onSave, onIdChange, serialize };
  }, [id, name, onSave, onIdChange, serialize]);

  const save = useCallback(async (options?: SaveNowOptions) => {
    const { id, name, onSave, onIdChange, serialize } = latestRef.current;
    if (!onSave) return id;

    const changeCount = changeCountRef.current;

    try {
      setSaveStatus("saving");

      const serializedData = serialize();
      const dataString = JSON.stringify(serializedData);
      const resolvedName = options?.nameOverride ?? name;
      const fingerprint = JSON.stringify({ name: resolvedName, data: dataString });

      // Skip save if data hasn't changed (deduplication)
      if (!options?.force && lastSavedFingerprintRef.current === fingerprint && id) {
        setSaveStatus("saved");
        setIsDirty(false);
        return id;
      }

      const result = await onSave({ name: resolvedName, data: dataString, currentId: id, ...serializedData });

      lastSavedFingerprintRef.current = fingerprint;

      // Update ID if this was a new document
      if (result.id && !id) {
        latestRef.current.id = result.id;
        setId(result.id);
        onIdChange?.(result.id);
      }

      setSaveStatus("saved");
      setLastSavedAt(new Date());
      // Changes made while saving still have their own save coming
      if (changeCountRef.current === changeCount) setIsDirty(false);

      return result.id || id;
    } catch (error) {
      console.error("Save failed:", error);
      setSaveStatus("error");
      return null;
    }
  }, []);

  const saveNow = useCallback(
    (options?: SaveNowOptions) => {
      // One save at a time, so a new document is created once and the newest data is written last
      const promise = (savePromiseRef.current ?? Promise.resolve(null)).then(() => save(options));
      savePromiseRef.current = promise;
      return promise;
    },
    [save],
  );

  const triggerAutoSave = useCallback(() => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    changeCountRef.current++;
    setIsDirty(true);

    autoSaveTimeoutRef.current = setTimeout(() => {
      void saveNow();
    }, delay);
  }, [delay, saveNow]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, []);

  return {
    saveStatus,
    lastSavedAt,
    isDirty,
    triggerAutoSave,
    saveNow,
    setId,
  };
}
