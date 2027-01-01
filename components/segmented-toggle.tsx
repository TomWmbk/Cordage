import { cn } from '@/lib/utils'

export function SegmentedToggle<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void }) {
    return (
        <div role="group" aria-label={label} className="flex gap-1 bg-surface-strong p-1">
            {options.map(([key, text]) => (
                <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}
                    className={cn('min-h-9 px-3 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acid', value === key ? 'bg-ink text-white dark:bg-foreground dark:text-background' : 'text-muted')}>{text}</button>
            ))}
        </div>
    )
}
