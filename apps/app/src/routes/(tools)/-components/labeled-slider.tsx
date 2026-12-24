import { Label } from "#/components/ui/label";
import { Slider } from "#/components/ui/slider";

type LabeledSliderProps = {
  disabled?: boolean;
  /** The value as people read it, such as `45°`. */
  display: string;
  label: string;
  max?: number;
  min?: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
  /** Runs once when someone lets go, after any number of changes. */
  onCommit?: () => void;
};

export function LabeledSlider({
  disabled,
  display,
  label,
  max = 100,
  min = 0,
  onChange,
  onCommit,
  step = 1,
  value,
}: LabeledSliderProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <span className="text-xs text-muted-foreground">{display}</span>
      </div>
      <Slider
        aria-label={label}
        disabled={disabled}
        max={max}
        min={min}
        onValueChange={([next]) => onChange(next)}
        onValueCommit={onCommit}
        step={step}
        value={[value]}
      />
    </div>
  );
}
