import {
  CreateQuestionInputSchema,
  QuestionImportFormatSchema,
  QuestionListQuerySchema,
  slugifyName,
} from '@developer-prep/shared'
import type {
  CreateQuestionInput,
  QuestionImportFormat,
  QuestionListItem,
} from '@developer-prep/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, FileUp, TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState } from '@/components/states/ErrorState'
import { LoadingState } from '@/components/states/LoadingState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ApiError } from '@/lib/api-client'
import { loadAllPages, questionLookupPageSize, useQuestionLookups } from '@/features/questions/question-data'
import { createQuestion, listQuestions } from '@/features/questions/question-api'
import { parseQuestionImport } from './question-import-parser'
import type { ParsedImport, ParsedImportRecord } from './question-import-parser'

const maximumImportBytes = 5 * 1024 * 1024

interface PreparedRecord {
  index: number
  record?: NonNullable<ParsedImportRecord['record']>
  input?: CreateQuestionInput
  errors: string[]
  duplicate: boolean
}

interface ImportFailure {
  index: number
  message: string
}

interface ImportResult {
  created: number
  failures: ImportFailure[]
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

function normalizeTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function duplicateKey(
  title: string,
  technologyId: string,
  topicId: string,
): string {
  return `${normalizeTitle(title)}|${technologyId}|${topicId}`
}

function getImportedCreateInput(
  record: NonNullable<ParsedImportRecord['record']>,
  technologyId: string,
  topicId: string,
): CreateQuestionInput {
  return CreateQuestionInputSchema.parse({
    title: record.title,
    technologyId,
    topicId,
    difficulty: record.difficulty,
    tagNames: record.tags,
    ...(record.answer ? { answer: record.answer } : {}),
  })
}

function prepareRecords(
  parsed: ParsedImport | undefined,
  technologies: Array<{ id: string; slug: string }>,
  topics: Array<{ id: string; technologyId: string; slug: string }>,
  existingQuestions: QuestionListItem[] | undefined,
): PreparedRecord[] {
  if (!parsed || parsed.fatalError) return []

  const existingKeys = new Set(
    (existingQuestions ?? []).map((question) =>
      duplicateKey(
        question.title,
        question.technologyId,
        question.topicId,
      ),
    ),
  )
  const seenKeys = new Set<string>()

  return parsed.records.map((parsedRecord) => {
    const errors = [...parsedRecord.errors]
    const record = parsedRecord.record
    if (!record) {
      return {
        index: parsedRecord.index,
        errors,
        duplicate: false,
      }
    }

    const technologySlug = slugifyName(record.technology)
    const technology = technologies.find(
      (candidate) => candidate.slug === technologySlug,
    )
    if (!technology) {
      errors.push(
        `Technology "${record.technology}" was not found. Create it before importing.`,
      )
    }
    const topicSlug = slugifyName(record.topic)
    const topic = technology
      ? topics.find(
          (candidate) =>
            candidate.technologyId === technology.id &&
            candidate.slug === topicSlug,
        )
      : undefined
    if (technology && !topic) {
      errors.push(
        `Topic "${record.topic}" was not found under "${record.technology}". Create it before importing.`,
      )
    }
    if (!technology || !topic || errors.length > 0) {
      return {
        index: parsedRecord.index,
        record,
        errors,
        duplicate: false,
      }
    }

    const input = getImportedCreateInput(record, technology.id, topic.id)
    const key = duplicateKey(input.title, technology.id, topic.id)
    const duplicate = existingKeys.has(key) || seenKeys.has(key)
    seenKeys.add(key)
    return {
      index: parsedRecord.index,
      record,
      input,
      errors,
      duplicate,
    }
  })
}

async function loadExistingQuestions(): Promise<QuestionListItem[]> {
  const query = QuestionListQuerySchema.parse({
    page: 1,
    limit: questionLookupPageSize,
    sortBy: 'createdAt',
    sortOrder: 'desc',
    includeArchived: true,
  })
  return loadAllPages<QuestionListItem>((page) =>
    listQuestions({ ...query, page }),
  )
}

async function saveSelectedRecords(
  records: PreparedRecord[],
): Promise<ImportResult> {
  let created = 0
  const failures: ImportFailure[] = []
  for (const record of records) {
    if (!record.input) continue
    try {
      await createQuestion(record.input)
      created += 1
    } catch (error) {
      failures.push({ index: record.index, message: getErrorMessage(error) })
    }
  }
  return { created, failures }
}

function errorText(errors: string[]): string {
  return errors.join(' ')
}

export function ImportPage() {
  const queryClient = useQueryClient()
  const [source, setSource] = useState('')
  const [format, setFormat] = useState<QuestionImportFormat>('markdown')
  const [parsed, setParsed] = useState<ParsedImport>()
  const [selectionOverrides, setSelectionOverrides] = useState<
    Record<number, boolean>
  >({})
  const [sourceError, setSourceError] = useState<string>()
  const [importResult, setImportResult] = useState<ImportResult>()
  const { technologiesQuery, topicsQuery } = useQuestionLookups({
    includeTags: false,
  })
  const existingQuery = useQuery({
    queryKey: ['questions', 'import-duplicates'],
    queryFn: loadExistingQuestions,
    enabled:
      parsed !== undefined &&
      parsed.records.some((record) => record.record !== undefined),
  })
  const saveMutation = useMutation({
    mutationFn: saveSelectedRecords,
    onSuccess: async (result) => {
      setImportResult(result)
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
    },
  })

  const preparedRecords = useMemo(
    () =>
      prepareRecords(
        parsed,
        technologiesQuery.data ?? [],
        topicsQuery.data ?? [],
        existingQuery.data,
      ),
    [
      existingQuery.data,
      parsed,
      technologiesQuery.data,
      topicsQuery.data,
    ],
  )
  const isPreparing =
    Boolean(parsed?.records.some((record) => record.record)) &&
    (existingQuery.isLoading ||
      technologiesQuery.isLoading ||
      topicsQuery.isLoading)
  const lookupsError =
    existingQuery.error ??
    technologiesQuery.error ??
    topicsQuery.error
  const selectedRecords = preparedRecords.filter(
    (record) =>
      record.input &&
      (selectionOverrides[record.index] ?? !record.duplicate),
  )

  function parseSource() {
    setSourceError(undefined)
    setImportResult(undefined)
    if (new TextEncoder().encode(source).length > maximumImportBytes) {
      setSourceError('Import content exceeds the 5 MB limit.')
      setParsed(undefined)
      return
    }
    setParsed(parseQuestionImport(source, format))
    setSelectionOverrides({})
  }

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return

    setParsed(undefined)
    setSelectionOverrides({})
    setImportResult(undefined)
    setSourceError(undefined)
    setSource('')
    const extension = file.name.split('.').pop()?.toLowerCase()
    const fileFormat =
      extension === 'md'
        ? 'markdown'
        : extension === 'json'
          ? 'json'
          : undefined
    if (!fileFormat) {
      setSourceError('Choose a Markdown (.md) or JSON (.json) file.')
      return
    }
    const allowedMimeTypes = [
      '',
      'application/json',
      'text/markdown',
      'text/plain',
      'application/octet-stream',
    ]
    if (file.type && !allowedMimeTypes.includes(file.type)) {
      setSourceError('The selected file type is not supported.')
      return
    }
    if (file.size > maximumImportBytes) {
      setSourceError('The selected file exceeds the 5 MB limit.')
      return
    }
    try {
      const content = await file.text()
      setSource(content)
      setFormat(fileFormat)
    } catch (error) {
      setSourceError(`Could not read the selected file: ${getErrorMessage(error)}`)
    }
  }

  function toggleSelection(index: number, checked: boolean) {
    setSelectionOverrides((current) => ({ ...current, [index]: checked }))
  }

  function confirmImport() {
    if (selectedRecords.length === 0) return
    const duplicateCount = selectedRecords.filter(
      (record) => record.duplicate,
    ).length
    const duplicateNote =
      duplicateCount > 0
        ? ` ${duplicateCount} selected record(s) may duplicate existing or imported questions; no existing question will be overwritten.`
        : ''
    if (
      window.confirm(
        `Create ${selectedRecords.length} selected question(s)?${duplicateNote}`,
      )
    ) {
      saveMutation.mutate(selectedRecords)
    }
  }

  const duplicateQuestions = existingQuery.data ?? []

  return (
    <div className="page-stack">
      <PageHeader
        actions={
          <Link className="text-sm underline-offset-4 hover:underline" to="/questions">
            Back to question bank
          </Link>
        }
        description="Preview and validate each record before selecting questions to save. Uploading or parsing never writes to the question bank."
        eyebrow="IMPORT CENTER"
        title="Import questions"
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Upload or paste content</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="question-import-file">
              Choose a Markdown or JSON file (maximum 5 MB)
            </label>
            <input
              accept=".md,.json, text/markdown, application/json"
              className="block w-full text-sm"
              id="question-import-file"
              onChange={(event) => void handleFileChange(event)}
              type="file"
            />
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="question-import-format">
              Pasted content format
            </label>
            <select
              className="border-input bg-background rounded-lg border px-3 py-2 text-sm"
              id="question-import-format"
              onChange={(event) =>
                {
                  setFormat(QuestionImportFormatSchema.parse(event.target.value))
                  setParsed(undefined)
                  setSelectionOverrides({})
                  setImportResult(undefined)
                  setSourceError(undefined)
                }
              }
              value={format}
            >
              <option value="markdown">Markdown / direct text paste</option>
              <option value="json">JSON</option>
            </select>
          </div>
          <div className="grid gap-1.5">
            <label className="text-sm font-medium" htmlFor="question-import-source">
              Import content
            </label>
            <textarea
              className="border-input bg-background min-h-56 rounded-lg border px-3 py-2 font-mono text-sm"
              id="question-import-source"
              onChange={(event) => {
                setSource(event.target.value)
                setParsed(undefined)
                setSelectionOverrides({})
                setImportResult(undefined)
                setSourceError(undefined)
              }}
              placeholder={
                format === 'json'
                  ? '{ "questions": [{ "title": "...", "technology": "...", "topic": "...", "difficulty": "MEDIUM" }] }'
                  : '## Question: What is a closure?\nTechnology: JavaScript\nTopic: Closures\nDifficulty: MEDIUM\n\n### Explanation\n...'
              }
              value={source}
            />
          </div>
          {sourceError && (
            <ErrorState message={sourceError} title="Could not read import source" />
          )}
          <div>
            <Button
              disabled={source.length === 0}
              onClick={parseSource}
              type="button"
              variant="outline"
            >
              <FileUp aria-hidden="true" size={16} />
              Parse and preview
            </Button>
          </div>
        </CardContent>
      </Card>

      {parsed?.fatalError && (
        <ErrorState message={parsed.fatalError} title="Could not parse import" />
      )}

      {parsed && !parsed.fatalError && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Preview ({parsed.records.length} record
              {parsed.records.length === 1 ? '' : 's'})
            </CardTitle>
            <p className="text-muted-foreground text-sm">
              Invalid rows are retained below and cannot be selected. Possible
              duplicates are unchecked by default; review them before confirming.
            </p>
          </CardHeader>
          <CardContent className="grid gap-4">
            {isPreparing && <LoadingState label="Validating records and checking duplicates" />}
            {lookupsError && (
              <ErrorState
                action={
                  <Button
                    onClick={() => {
                      void existingQuery.refetch()
                      void technologiesQuery.refetch()
                      void topicsQuery.refetch()
                    }}
                    type="button"
                    variant="outline"
                  >
                    Retry checks
                  </Button>
                }
                message={getErrorMessage(lookupsError)}
                title="Could not validate all records"
              />
            )}
            {preparedRecords.map((item) => {
              const input = item.input
              const isSelected =
                item.input &&
                (selectionOverrides[item.index] ?? !item.duplicate)
              const duplicateQuestion = input
                ? duplicateQuestions.find(
                    (question) =>
                      duplicateKey(
                        question.title,
                        question.technologyId,
                        question.topicId,
                      ) ===
                      duplicateKey(
                        input.title,
                        input.technologyId,
                        input.topicId,
                      ),
                  )
                : undefined
              return (
                <article
                  className="grid gap-3 rounded-xl border p-4"
                  key={item.index}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      {item.input && (
                        <input
                          aria-label={`Select question ${item.index + 1}`}
                          checked={Boolean(isSelected)}
                          disabled={isPreparing || Boolean(lookupsError)}
                          onChange={(event) =>
                            toggleSelection(item.index, event.target.checked)
                          }
                          type="checkbox"
                        />
                      )}
                      <div>
                        <h3 className="font-semibold">
                          {item.record?.title ?? `Record ${item.index + 1}`}
                        </h3>
                        <p className="text-muted-foreground mt-1 text-sm">
                          {item.record
                            ? `${item.record.technology} · ${item.record.topic} · ${item.record.difficulty}`
                            : 'Required fields could not be validated.'}
                        </p>
                      </div>
                    </div>
                    {item.duplicate ? (
                      <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-800">
                        Possible duplicate
                      </Badge>
                    ) : item.errors.length > 0 ? (
                      <Badge className="border-destructive/20 bg-destructive/5 text-destructive">
                        Invalid
                      </Badge>
                    ) : (
                      <Badge>
                        <CheckCircle2 aria-hidden="true" size={13} />
                        Valid
                      </Badge>
                    )}
                  </div>
                  {item.duplicate && (
                    <p className="text-amber-800 text-sm">
                      Matches an existing/imported title and technology/topic.
                      {duplicateQuestion
                        ? ` Existing question: "${duplicateQuestion.title}".`
                        : ' Another imported record has the same normalized key.'}
                    </p>
                  )}
                  {item.errors.length > 0 && (
                    <div className="text-destructive flex items-start gap-2 text-sm">
                      <TriangleAlert
                        aria-hidden="true"
                        className="mt-0.5 shrink-0"
                        size={15}
                      />
                      <p>{errorText(item.errors)}</p>
                    </div>
                  )}
                  {item.record && (
                    <div className="text-muted-foreground grid gap-1 text-sm">
                      {item.record.tags.length > 0 && (
                        <p>Tags: {item.record.tags.join(', ')}</p>
                      )}
                      {item.record.answer && (
                        <p className="line-clamp-3 whitespace-pre-wrap">
                          Answer preview: {item.record.answer.content || '(empty answer)'}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              )
            })}
            {saveMutation.error && (
              <ErrorState
                message={getErrorMessage(saveMutation.error)}
                title="Import failed"
              />
            )}
            {importResult && (
              <div className="rounded-xl border p-4" role="status">
                <p className="font-semibold">
                  Created {importResult.created} question
                  {importResult.created === 1 ? '' : 's'}.
                </p>
                {importResult.failures.length > 0 && (
                  <ul className="text-destructive mt-2 list-inside list-disc text-sm">
                    {importResult.failures.map((failure) => (
                      <li key={failure.index}>
                        Record {failure.index + 1}: {failure.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-muted-foreground text-sm">
                {selectedRecords.length} of {preparedRecords.filter((item) => item.input).length} valid record
                {preparedRecords.filter((item) => item.input).length === 1 ? '' : 's'} selected.
              </p>
              <Button
                disabled={
                  selectedRecords.length === 0 ||
                  isPreparing ||
                  Boolean(lookupsError) ||
                  saveMutation.isPending
                }
                onClick={confirmImport}
                type="button"
              >
                {saveMutation.isPending ? 'Saving selected…' : 'Confirm and import'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
