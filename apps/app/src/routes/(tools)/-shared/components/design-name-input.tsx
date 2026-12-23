import {
  type ChangeEvent,
  forwardRef,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

import { Input } from "#/components/ui/input";

const NAME_DEBOUNCE_MS = 800;

export type DesignNameInputHandle = {
  flush: () => string;
};

type DesignNameInputProps = {
  placeholder?: string;
  value: string;
  onChange: (name: string) => void;
  onCommit?: (name: string) => void;
};

/** Names a design or an imprint. It reports the name once typing pauses, and commits it on Enter or on leaving. */
export const DesignNameInput = forwardRef<DesignNameInputHandle, DesignNameInputProps>(function DesignNameInput(
  { onChange, onCommit, placeholder, value },
  ref,
) {
  const [localValue, setLocalValue] = useState(value);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const localValueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    setLocalValue(value);
    localValueRef.current = value;
  }, [value]);

  const flush = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    const latestValue = localValueRef.current;
    onChangeRef.current(latestValue);
    return latestValue;
  }, []);

  useImperativeHandle(ref, () => ({ flush }), [flush]);

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    setLocalValue(next);
    localValueRef.current = next;

    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      onChangeRef.current(next);
      timeoutRef.current = null;
    }, NAME_DEBOUNCE_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return (
    <Input
      aria-label="Name"
      className="h-8 min-w-0 flex-1 border-transparent bg-transparent px-2 text-sm font-medium shadow-none hover:border-input md:w-48 md:flex-none dark:bg-transparent"
      onBlur={() => onCommit?.(flush())}
      onChange={handleChange}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === "Enter") onCommit?.(flush());
      }}
      placeholder={placeholder}
      value={localValue}
    />
  );
});
