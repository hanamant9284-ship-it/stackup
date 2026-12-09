import {
  QuestionImportDocumentSchema,
  QuestionImportRecordSchema,
} from '@developer-prep/shared'
import type {
  QuestionImportFormat,
  QuestionImportRecord,
} from '@developer-prep/shared'
import type { ZodIssue } from 'zod'

export interface ParsedImportRecord {
  index: number
  record?: QuestionImportRecord
  errors: string[]
}

export interface ParsedImport {
  records: ParsedImportRecord[]
  fatalError?: string
}

const sectionNames = [
  'Hint',
  'Short Answer',
  'Explanation',
  'Example',
  'Key Takeaways',
] as const

function issueMessage(issue: ZodIssue): string {
  const field = issue.path.length > 0 ? `${issue.path.join('.')}: ` : ''
  return `${field}${issue.message}`
}

function validateRecord(value: unknown, index: number): ParsedImportRecord {
  const result = QuestionImportRecordSchema.safeParse(value)
  return result.success
    ? { index, record: result.data, errors: [] }
    : { index, errors: result.error.issues.map(issueMessage) }
}

function parseJson(content: string): ParsedImport {
  let value: unknown
  try {
    value = JSON.parse(content)
  } catch (error) {
    if (error instanceof SyntaxError) {
      return { records: [], fatalError: `Malformed JSON: ${error.message}` }
    }
    throw error
  }

  const document = QuestionImportDocumentSchema.safeParse(value)
  if (!document.success) {
    return {
      records: [],
      fatalError: document.error.issues.map(issueMessage).join(' '),
    }
  }
  return {
    records: document.data.questions.map(validateRecord),
  }
}

function parseMarkdownQuestion(
  lines: string[],
  index: number,
): ParsedImportRecord {
  const titleMatch = lines[0]?.match(/^#{1,2}\s+Question\s*:\s*(.*)$/i)
  const metadata: Record<string, unknown> = {
    title: titleMatch?.[1]?.trim() ?? '',
  }
  const sectionContent = new Map<string, string[]>()
  const errors: string[] = []
  let activeSection: string | undefined

  for (const line of lines.slice(1)) {
    const trimmed = line.trim()
    if (!trimmed) {
      if (activeSection) sectionContent.get(activeSection)?.push(line)
      continue
    }

    const sectionMatch = line.match(/^###\s+(.+?)\s*$/)
    if (sectionMatch) {
      const requestedSection = sectionMatch[1]?.trim() ?? ''
      const supportedSection = sectionNames.find(
        (name) => name.toLowerCase() === requestedSection.toLowerCase(),
      )
      if (supportedSection) {
        activeSection = supportedSection
        if (!sectionContent.has(activeSection)) {
          sectionContent.set(activeSection, [])
        } else {
          sectionContent.get(activeSection)?.push('')
        }
        continue
      }
    }

    if (activeSection) {
      sectionContent.get(activeSection)?.push(line)
      continue
    }

    const fieldMatch = trimmed.match(/^(Technology|Topic|Difficulty|Tags)\s*:\s*(.*)$/i)
    if (!fieldMatch) {
      errors.push(`Unsupported metadata line: "${trimmed}"`)
      continue
    }
    const fieldName = fieldMatch[1]?.toLowerCase()
    const fieldValue = fieldMatch[2]?.trim() ?? ''
    const key =
      fieldName === 'technology'
        ? 'technology'
        : fieldName === 'topic'
          ? 'topic'
          : fieldName === 'difficulty'
            ? 'difficulty'
            : 'tags'
    if (Object.hasOwn(metadata, key)) {
      errors.push(`The ${key} field is specified more than once.`)
      continue
    }
    metadata[key] =
      key === 'tags'
        ? fieldValue
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean)
        : fieldValue
  }

  const answerSections = sectionNames.flatMap((name) => {
    const content = sectionContent.get(name)?.join('\n').trim()
    return content ? [`### ${name}\n\n${content}`] : []
  })
  const candidate = {
    ...metadata,
    ...(answerSections.length > 0
      ? {
          answer: {
            content: answerSections.join('\n\n'),
            format: 'MARKDOWN',
          },
        }
      : {}),
  }
  const validated = validateRecord(candidate, index)
  const recordErrors = [...errors, ...validated.errors]
  if (recordErrors.length > 0) {
    return { index, errors: recordErrors }
  }
  return {
    ...validated,
    errors: [],
  }
}

function parseMarkdown(content: string): ParsedImport {
  const lines = content.replace(/\r\n?/g, '\n').split('\n')
  const starts: number[] = []
  lines.forEach((line, index) => {
    if (/^#{1,2}\s+Question\s*:/i.test(line)) starts.push(index)
  })
  if (starts.length === 0) {
    return {
      records: [],
      fatalError:
        'No question boundaries found. Start each record with "## Question: <title>".',
    }
  }
  if (lines.slice(0, starts[0]).some((line) => line.trim().length > 0)) {
    return {
      records: [],
      fatalError:
        'Content before the first question boundary is not supported.',
    }
  }

  return {
    records: starts.map((start, index) =>
      parseMarkdownQuestion(
        lines.slice(start, starts[index + 1] ?? lines.length),
        index,
      ),
    ),
  }
}

export function parseQuestionImport(
  content: string,
  format: QuestionImportFormat,
): ParsedImport {
  return format === 'json' ? parseJson(content) : parseMarkdown(content)
}
