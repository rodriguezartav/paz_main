'use client'

import { X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface ChipPickerProps {
  label: string
  placeholder: string
  emptyText: string
  options: { id: string; label: string }[]
  selected: { id: string; label: string }[]
  onAdd: (id: string) => void
  onRemove: (id: string) => void
  disabled?: boolean
}

export function ChipPicker({ label, placeholder, emptyText, options, selected, onAdd, onRemove, disabled }: ChipPickerProps) {
  const selectedIds = new Set(selected.map((s) => s.id))
  const available = options.filter((o) => !selectedIds.has(o.id))

  return (
    <div className="flex flex-col gap-2">
      <Select value="" onValueChange={onAdd} disabled={disabled || available.length === 0}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue placeholder={available.length === 0 ? emptyText : placeholder} />
        </SelectTrigger>
        <SelectContent>
          {available.map((o) => (
            <SelectItem key={o.id} value={o.id}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={`Selected ${label.toLowerCase()}`}>
          {selected.map((s) => (
            <li key={s.id}>
              <Badge variant="secondary" className="gap-1 py-1 pl-2.5 pr-1 font-normal">
                {s.label}
                <button
                  type="button"
                  onClick={() => onRemove(s.id)}
                  disabled={disabled}
                  className="rounded-sm p-0.5 hover:bg-background/60"
                  aria-label={`Remove ${s.label}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
