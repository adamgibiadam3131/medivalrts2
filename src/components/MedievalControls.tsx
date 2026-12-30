import type { ReactNode } from 'react';

interface MedievalSliderProps {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
  compact?: boolean;
}

export function MedievalSlider({
  label,
  valueText,
  value,
  min,
  max,
  step,
  onChange,
  compact = false,
}: MedievalSliderProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(0.0001, max - min)) * 100));

  return (
    <div className={compact ? 'flex flex-col gap-1.5' : 'flex flex-col gap-2'}>
      <div className="flex items-center justify-between">
        <span className={compact ? 'text-[10px] text-[#cbbda4]' : 'text-xs font-medium text-[#e0d4be]'}>
          {label}
        </span>
        <span className={compact ? 'font-mono-num text-[10px] font-semibold text-[#e2be76]' : 'font-mono-num text-[11px] font-semibold text-[#e2be76]'}>
          {valueText}
        </span>
      </div>
      <div className="relative flex h-5 items-center">
        {/* Forged-iron recessed groove */}
        <div className="h-[5px] w-full rounded-[2px] border border-[#5a472f]/70 bg-[#120e0b] shadow-inner">
          <div
            className="h-full rounded-[1px] bg-gradient-to-r from-[#8f6d37] to-[#d9b25f]"
            style={{ width: `${pct}%` }}
          />
        </div>
        {/* Riveted brass diamond thumb */}
        <div
          className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[1px] border border-[#f2d692] bg-gradient-to-br from-[#e2bc6b] to-[#8e6a32] shadow-[0_1px_4px_rgba(0,0,0,0.65)]"
          style={{ left: `${pct}%` }}
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </div>
    </div>
  );
}

interface MedievalToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  compact?: boolean;
}

export function MedievalToggle({
  label,
  description,
  checked,
  onChange,
  compact = false,
}: MedievalToggleProps) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full cursor-pointer items-center justify-between gap-3 text-left"
    >
      <div className="min-w-0">
        <div className={compact ? 'text-[10px] text-[#cbbda4]' : 'text-xs font-medium text-[#e0d4be]'}>
          {label}
        </div>
        {description && !compact && (
          <div className="mt-0.5 text-[10px] text-[#9b8d74]">{description}</div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {!compact && (
          <span className={`text-[10px] font-semibold uppercase tracking-wide ${checked ? 'text-[#e2be76]' : 'text-[#8c7f6b]'}`}>
            {checked ? 'Açık' : 'Kapalı'}
          </span>
        )}
        <div
          className={`relative h-5 w-10 rounded-[2px] border transition-colors ${
            checked
              ? 'border-[#d3ab59] bg-[#3d2f1a]'
              : 'border-[#5a4b38] bg-[#14100d]'
          }`}
        >
          <span
            className={`absolute top-[2px] h-[14px] w-[16px] rounded-[1px] border transition-all ${
              checked
                ? 'left-[20px] border-[#f4d996] bg-gradient-to-b from-[#e0b865] to-[#9a7235]'
                : 'left-[2px] border-[#6e604c] bg-gradient-to-b from-[#544a3d] to-[#342c24]'
            }`}
          />
        </div>
      </div>
    </button>
  );
}

interface SegmentOption<T extends string | number> {
  value: T;
  label: ReactNode;
}

interface MedievalSegmentedProps<T extends string | number> {
  label?: string;
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (val: T) => void;
  compact?: boolean;
}

export function MedievalSegmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  compact = false,
}: MedievalSegmentedProps<T>) {
  return (
    <div className={compact ? 'flex flex-col gap-1' : 'flex flex-col gap-2'}>
      {label && (
        <span className={compact ? 'text-[10px] text-[#cbbda4]' : 'text-xs font-medium text-[#e0d4be]'}>
          {label}
        </span>
      )}
      <div className="flex overflow-hidden rounded-[2px] border border-[#5f4d36] bg-[#120e0b] p-0.5">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={String(opt.value)}
              type="button"
              onClick={() => onChange(opt.value)}
              className={`flex-1 cursor-pointer rounded-[1px] px-2 font-semibold transition-colors ${
                compact ? 'py-1 text-[10px]' : 'py-1.5 text-[11px]'
              } ${
                active
                  ? 'border border-[#d9b25f]/70 bg-gradient-to-b from-[#4f3b21] to-[#312414] text-[#f5dfae]'
                  : 'border border-transparent text-[#9c8e76] hover:text-[#dfd2ba]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
