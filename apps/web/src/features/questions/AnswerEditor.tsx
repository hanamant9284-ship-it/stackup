import {
  AnswerFormatSchema,
  type QuestionAnswerInput,
} from '@developer-prep/shared'
import { Eye, Pencil } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { AnswerContent } from './AnswerContent'

interface AnswerEditorProps {
  value: QuestionAnswerInput
  onChange: (value: QuestionAnswerInput) => void
  onSave?: (value: QuestionAnswerInput) => void
  onCancel?: () => void
  isSaving?: boolean
  saveLabel?: string
}

export function AnswerEditor({
  value,
  onChange,
  onSave,
  onCancel,
  isSaving = false,
  saveLabel = 'Save answer',
}: AnswerEditorProps) {
  const id = useId()
  const [mode, setMode] = useState<'write' | 'preview'>('write')

  function changeFormat(format: string) {
    const parsedFormat = AnswerFormatSchema.safeParse(format)
    if (parsedFormat.success) {
      onChange({ ...value, format: parsedFormat.data })
    }
  }

  return (
    <section className="grid gap-3" aria-label="Answer editor">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid min-w-48 flex-1 gap-1.5">
          <label className="text-sm font-medium" htmlFor={`${id}-format`}>
            Answer format
          </label>
          <select
            className="border-border bg-card rounded-lg border px-3 py-2.5 text-sm"
            id={`${id}-format`}
            onChange={(event) => changeFormat(event.target.value)}
            value={value.format}
          >
            <option value="MARKDOWN">Markdown</option>
            <option value="PLAIN_TEXT">Plain text</option>
          </select>
        </div>
        <div aria-label="Answer view" className="flex gap-1" role="group">
          <Button
            aria-pressed={mode === 'write'}
            onClick={() => setMode('write')}
            type="button"
            variant={mode === 'write' ? 'secondary' : 'ghost'}
          >
            <Pencil aria-hidden="true" size={15} />
            Write
          </Button>
          <Button
            aria-pressed={mode === 'preview'}
            onClick={() => setMode('preview')}
            type="button"
            variant={mode === 'preview' ? 'secondary' : 'ghost'}
          >
            <Eye aria-hidden="true" size={15} />
            Preview
          </Button>
        </div>
      </div>

      {mode === 'write' ? (
        <div className="grid gap-1.5">
          <label className="text-sm font-medium" htmlFor={`${id}-content`}>
            Answer content
          </label>
          <textarea
            className="border-border focus-visible:ring-primary bg-card min-h-56 resize-y rounded-xl border px-3 py-2.5 font-mono text-sm leading-6 outline-none focus-visible:ring-2"
            id={`${id}-content`}
            onChange={(event) =>
              onChange({ ...value, content: event.target.value })
            }
            placeholder="Write an answer, or leave it blank to save it later."
            value={value.content}
          />
          <p className="text-muted-foreground text-xs">
            Markdown source is saved as text. Raw HTML is not rendered.
          </p>
          <div className="grid gap-1.5">
            <div className="grid gap-1.5">
              <label
                className="text-sm font-medium"
                htmlFor={`${id}-short-answer`}
              >
                Short answer
              </label>
              <textarea
                className="border-border focus-visible:ring-primary bg-card min-h-24 resize-y rounded-xl border px-3 py-2.5 text-sm leading-6 outline-none focus-visible:ring-2"
                id={`${id}-short-answer`}
                onChange={(event) =>
                  onChange({ ...value, shortAnswer: event.target.value })
                }
                placeholder="Write the concise answer."
                value={value.shortAnswer ?? ''}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="border-border bg-card min-h-40 rounded-xl border p-4">
          <AnswerContent answer={value} />
        </div>
      )}

      {(onSave || onCancel) && (
        <div className="flex flex-wrap gap-2">
          {onSave && (
            <Button
              disabled={isSaving}
              onClick={() => onSave(value)}
              type="button"
            >
              {isSaving ? 'Saving…' : saveLabel}
            </Button>
          )}
          {onCancel && (
            <Button
              disabled={isSaving}
              onClick={onCancel}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
