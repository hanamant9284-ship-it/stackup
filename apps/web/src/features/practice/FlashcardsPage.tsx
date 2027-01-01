import { CreatePracticeSessionInputSchema } from '@developer-prep/shared'
import type {
  PracticeConfidence,
  QuestionAnswer,
  QuestionAnswerInput,
} from '@developer-prep/shared'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Pencil, RotateCcw, X } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api-client'
import {
  getQuestion,
  updateQuestionAnswer,
} from '@/features/questions/question-api'
import { getPracticeFlashcardDeck } from './practice-api'
import './flashcards.css'
import '@/features/questions/answer-content.css'

const confidenceOptions: {
  value: PracticeConfidence
  label: string
  description: string
}[] = [
  { value: 'L1', label: 'Unknown', description: 'Could not explain.' },
  { value: 'L2', label: 'Basic', description: 'Partial explanation.' },
  {
    value: 'L3',
    label: 'Good',
    description: 'Correct explanation with an example.',
  },
  {
    value: 'L4',
    label: 'Strong',
    description: 'Internals, trade-offs, and practical scenarios.',
  },
]

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

function toAnswerInput(
  answer: QuestionAnswer | undefined,
): QuestionAnswerInput {
  return {
    content: answer?.content ?? '',
    format: answer?.format ?? 'MARKDOWN',
    ...(answer?.shortAnswer === undefined
      ? {}
      : { shortAnswer: answer.shortAnswer }),
    ...(answer?.mainPoints === undefined
      ? {}
      : { mainPoints: answer.mainPoints }),
    ...(answer?.memoryMap === undefined ? {} : { memoryMap: answer.memoryMap }),
  }
}

export function FlashcardsPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [editing, setEditing] = useState(false)
  const [answerDraft, setAnswerDraft] = useState<QuestionAnswerInput | null>(
    null,
  )
  const [revealedAnswers, setRevealedAnswers] = useState<
    Record<string, string>
  >({})
  const [confidenceByQuestion, setConfidenceByQuestion] = useState<
    Record<string, PracticeConfidence>
  >({})
  const [actionError, setActionError] = useState<string | null>(null)

  const parsedFilters = CreatePracticeSessionInputSchema.safeParse({
    topicIds: searchParams.getAll('topicId'),
    difficulty: searchParams.get('difficulty') ?? 'ALL',
    questionCount: searchParams.get('questionCount') ?? '10',
  })
  const filters = parsedFilters.success ? parsedFilters.data : null
  const deckQuery = useQuery({
    queryKey: ['practice-flashcards', filters],
    queryFn: () => {
      if (!filters) throw new Error('Flashcard filters are invalid.')
      return getPracticeFlashcardDeck(filters)
    },
    enabled: filters !== null,
  })
  const currentCard = deckQuery.data?.[currentIndex]
  const currentAnswer = currentCard
    ? revealedAnswers[currentCard.questionId]
    : undefined

  const revealMutation = useMutation({
    mutationFn: getQuestion,
    onSuccess: (question, questionId) => {
      const shortAnswer = question.answer?.shortAnswer
      if (!shortAnswer?.trim()) {
        setActionError(
          'This question no longer has a saved short answer. Exit and restart flashcards to refresh the deck.',
        )
        return
      }
      setRevealedAnswers((previous) => ({
        ...previous,
        [questionId]: shortAnswer,
      }))
      setIsFlipped(true)
      setActionError(null)
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  })

  const editAnswerMutation = useMutation({
    mutationFn: getQuestion,
    onSuccess: (question) => {
      setAnswerDraft(toAnswerInput(question.answer))
      setEditing(true)
      setActionError(null)
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  })

  const saveAnswerMutation = useMutation({
    mutationFn: ({
      questionId,
      answer,
    }: {
      questionId: string
      answer: QuestionAnswerInput
    }) => updateQuestionAnswer(questionId, answer),
    onSuccess: (question) => {
      const shortAnswer = question.answer?.shortAnswer ?? ''
      setRevealedAnswers((previous) => ({
        ...previous,
        [question.id]: shortAnswer,
      }))
      setAnswerDraft(null)
      setEditing(false)
      setActionError(null)
    },
    onError: (error) => setActionError(getErrorMessage(error)),
  })

  function exitFlashcards() {
    if (!filters) {
      navigate('/practice')
      return
    }
    const params = new URLSearchParams()
    filters.topicIds.forEach((topicId) => params.append('topicId', topicId))
    if (filters.difficulty !== 'ALL') {
      params.set('difficulty', filters.difficulty)
    }
    if (filters.questionCount !== '10') {
      params.set('questionCount', filters.questionCount)
    }
    const query = params.toString()
    navigate(query ? `/practice?${query}` : '/practice')
  }

  function flipCard() {
    if (!currentCard || revealMutation.isPending || editing) return
    setActionError(null)
    if (isFlipped) {
      setIsFlipped(false)
      return
    }
    if (Object.hasOwn(revealedAnswers, currentCard.questionId)) {
      setIsFlipped(true)
      return
    }
    revealMutation.mutate(currentCard.questionId)
  }

  function moveCard(direction: -1 | 1) {
    if (
      !deckQuery.data ||
      revealMutation.isPending ||
      editAnswerMutation.isPending ||
      saveAnswerMutation.isPending
    ) {
      return
    }
    setCurrentIndex((index) => index + direction)
    setIsFlipped(false)
    setEditing(false)
    setAnswerDraft(null)
    setActionError(null)
    revealMutation.reset()
    editAnswerMutation.reset()
    saveAnswerMutation.reset()
  }

  function saveAnswer() {
    if (!currentCard || !answerDraft) return
    saveAnswerMutation.mutate({
      questionId: currentCard.questionId,
      answer: answerDraft,
    })
  }

  if (!parsedFilters.success) {
    return (
      <div className="flashcards-screen">
        <p className="flashcards-notice" role="alert">
          The flashcard filters in this URL are invalid.
        </p>
        <Button onClick={exitFlashcards} type="button" variant="outline">
          Exit flashcards
        </Button>
      </div>
    )
  }

  if (deckQuery.isLoading) {
    return (
      <div className="flashcards-screen" role="status">
        <p className="flashcards-notice">Loading flashcards…</p>
      </div>
    )
  }

  if (deckQuery.error || !deckQuery.data?.length) {
    return (
      <div className="flashcards-screen">
        <div className="flashcards-notice" role="alert">
          {deckQuery.error
            ? getErrorMessage(deckQuery.error)
            : 'No flashcards with saved short answers match these filters.'}
        </div>
        <Button onClick={exitFlashcards} type="button" variant="outline">
          Exit flashcards
        </Button>
      </div>
    )
  }

  if (!currentCard) {
    return (
      <div className="flashcards-screen" role="alert">
        <p className="flashcards-notice">
          The current flashcard could not be loaded.
        </p>
        <Button onClick={exitFlashcards} type="button" variant="outline">
          Exit flashcards
        </Button>
      </div>
    )
  }

  return (
    <main aria-label="Flashcards" className="flashcards-screen">
      <div className="flashcards-shell">
        <div className="flashcards-toolbar">
          <span className="flashcards-label">FLASHCARDS</span>
        </div>

        <div className="flashcard-stage">
          <div className="flashcard-controls-on-card">
            <nav
              aria-label="Flashcard navigation"
              className="flashcard-navigation"
            >
              <Button
                aria-label="Previous card"
                className="flashcard-control-button"
                disabled={
                  currentIndex === 0 ||
                  editing ||
                  revealMutation.isPending ||
                  editAnswerMutation.isPending ||
                  saveAnswerMutation.isPending
                }
                onClick={() => moveCard(-1)}
                size="icon"
                type="button"
                variant="outline"
              >
                <ArrowLeft aria-hidden="true" size={16} />
              </Button>
              <Button
                aria-label="Next card"
                className="flashcard-control-button"
                disabled={
                  currentIndex >= deckQuery.data.length - 1 ||
                  editing ||
                  revealMutation.isPending ||
                  editAnswerMutation.isPending ||
                  saveAnswerMutation.isPending
                }
                onClick={() => moveCard(1)}
                size="icon"
                type="button"
                variant="outline"
              >
                <ArrowRight aria-hidden="true" size={16} />
              </Button>
            </nav>
            <div
              aria-label="Confidence level"
              className="flashcard-confidence-options"
              role="group"
            >
              {confidenceOptions.map((option) => (
                <Button
                  aria-label={`Confidence ${option.value}: ${option.label}. ${option.description}`}
                  aria-pressed={
                    confidenceByQuestion[currentCard.questionId] ===
                    option.value
                  }
                  className="flashcard-confidence-button"
                  disabled={!isFlipped || editing}
                  key={option.value}
                  onClick={() =>
                    setConfidenceByQuestion((previous) => ({
                      ...previous,
                      [currentCard.questionId]: option.value,
                    }))
                  }
                  size="icon"
                  title={option.description}
                  type="button"
                  variant={
                    confidenceByQuestion[currentCard.questionId] ===
                    option.value
                      ? 'default'
                      : 'outline'
                  }
                >
                  {option.value}
                </Button>
              ))}
            </div>
            <Button
              aria-label={isFlipped ? 'Show question' : 'Flip card'}
              className="flashcard-control-button"
              disabled={revealMutation.isPending || editing}
              onClick={flipCard}
              size="icon"
              title={isFlipped ? 'Show question' : 'Flip card'}
              type="button"
              variant="outline"
            >
              <RotateCcw aria-hidden="true" size={16} />
            </Button>
            <Button
              aria-label="Exit flashcards"
              className="flashcard-control-button"
              onClick={exitFlashcards}
              size="icon"
              type="button"
              variant="ghost"
            >
              <X aria-hidden="true" size={16} />
            </Button>
          </div>
          <div
            className={`flashcard ${isFlipped ? 'is-flipped' : ''}`}
            data-testid="flashcard"
            onClick={(event) => {
              if (
                event.target instanceof Element &&
                event.target.closest('button, textarea, label')
              ) {
                return
              }
              flipCard()
            }}
          >
            <section
              aria-hidden={isFlipped}
              className="flashcard-face flashcard-front"
            >
              <span className="flashcard-side-label">QUESTION</span>
              <h1>{currentCard.title}</h1>
            </section>
            <section
              aria-hidden={!isFlipped}
              className="flashcard-face flashcard-back"
            >
              <div className="flashcard-answer-area">
                {editing ? (
                  <div className="flashcard-editor">
                    <label htmlFor="flashcard-short-answer">Short answer</label>
                    <textarea
                      autoFocus
                      id="flashcard-short-answer"
                      onChange={(event) =>
                        setAnswerDraft((draft) =>
                          draft
                            ? { ...draft, shortAnswer: event.target.value }
                            : draft,
                        )
                      }
                      value={answerDraft?.shortAnswer ?? ''}
                    />
                    <div className="flashcard-editor-actions">
                      <Button
                        disabled={saveAnswerMutation.isPending}
                        onClick={saveAnswer}
                        type="button"
                      >
                        {saveAnswerMutation.isPending ? 'Saving…' : 'Save'}
                      </Button>
                      <Button
                        disabled={saveAnswerMutation.isPending}
                        onClick={() => {
                          setEditing(false)
                          setAnswerDraft(null)
                          setActionError(null)
                        }}
                        type="button"
                        variant="outline"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flashcard-answer-heading">
                      <span className="flashcard-side-label">SHORT ANSWER</span>
                      <Button
                        aria-label="Edit short answer"
                        disabled={
                          !isFlipped ||
                          editAnswerMutation.isPending ||
                          revealMutation.isPending
                        }
                        onClick={() =>
                          editAnswerMutation.mutate(currentCard.questionId)
                        }
                        size="icon"
                        type="button"
                        variant="ghost"
                      >
                        <Pencil aria-hidden="true" size={16} />
                      </Button>
                    </div>
                    {editAnswerMutation.isPending ? (
                      <p role="status">Loading answer editor…</p>
                    ) : currentAnswer?.trim() ? (
                      <div className="flashcard-answer markdown-answer">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {currentAnswer}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <p className="flashcard-answer">
                        No short answer is saved yet.
                      </p>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        </div>

        {(actionError ||
          revealMutation.error ||
          editAnswerMutation.error ||
          saveAnswerMutation.error) && (
          <p className="flashcard-error" role="alert">
            {actionError ??
              getErrorMessage(
                revealMutation.error ??
                  editAnswerMutation.error ??
                  saveAnswerMutation.error,
              )}
          </p>
        )}
      </div>
    </main>
  )
}
