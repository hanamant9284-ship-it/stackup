import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  PanResponder,
  Pressable,
  Text,
  View,
  StyleSheet,
} from 'react-native'
import Markdown from 'react-native-markdown-display'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PracticeStackParamList } from '../../navigation/types'
import {
  Card,
  ErrorState,
  Heading,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  Screen,
} from '../../components/ui'
import {
  completePracticeSession,
  createPracticeSession,
  getFlashcards,
  getPracticeMetrics,
  getPracticeQuestion,
  getPracticeSession,
  getPracticeSessionSummary,
  revealPracticeAnswer,
  updatePracticeAttempt,
  updatePracticeProgress,
} from '../../api/practice'
import { getQuestion } from '../../api/questions'
import { listTopics } from '../../api/resources'
import { colors } from '../../theme/colors'
import { MongoObjectIdSchema } from '@developer-prep/shared'

type SetupProps = NativeStackScreenProps<
  PracticeStackParamList,
  'PracticeSetup'
>

export function PracticeSetupScreen({ navigation }: SetupProps) {
  const [difficulty, setDifficulty] =
    useState<'ALL' | 'EASY' | 'MEDIUM' | 'HARD'>('ALL')
  const [questionCount, setQuestionCount] =
    useState<'5' | '10' | '20' | 'ALL'>('10')
  const [topicIds, setTopicIds] = useState<string[]>([])
  const topicsQuery = useQuery({
    queryKey: ['topics', 'practice'],
    queryFn: () => listTopics(1, 100),
  })
  const metricsQuery = useQuery({
    queryKey: ['practice-metrics'],
    queryFn: getPracticeMetrics,
  })
  const createMutation = useMutation({
    mutationFn: () =>
      createPracticeSession({
        topicIds: topicIds.map((id) => MongoObjectIdSchema.parse(id)),
        difficulty,
        questionCount,
      }),
    onSuccess: (session) =>
      navigation.navigate('PracticeSession', { id: session.id }),
  })

  return (
    <Screen scroll>
      <Heading
        title="Practice"
        subtitle="Build a randomized practice session."
      />
      {metricsQuery.data ? (
        <Card>
          <Text style={styles.sectionTitle}>Metrics</Text>
          <Text style={styles.metric}>
            {metricsQuery.data.completedSessions} completed sessions
          </Text>
          <Text style={styles.metric}>
            {metricsQuery.data.answeredQuestions} questions answered
          </Text>
        </Card>
      ) : null}

      <Text style={styles.label}>Difficulty</Text>
      <View style={styles.choiceRow}>
        {(['ALL', 'EASY', 'MEDIUM', 'HARD'] as const).map((value) => (
          <Choice
            key={value}
            label={value}
            active={difficulty === value}
            onPress={() => setDifficulty(value)}
          />
        ))}
      </View>

      <Text style={styles.label}>Question count</Text>
      <View style={styles.choiceRow}>
        {(['5', '10', '20', 'ALL'] as const).map((value) => (
          <Choice
            key={value}
            label={value}
            active={questionCount === value}
            onPress={() => setQuestionCount(value)}
          />
        ))}
      </View>

      <Text style={styles.label}>Topics</Text>
      <View style={styles.choiceRow}>
        {(topicsQuery.data?.items ?? []).map((topic) => {
          const active = topicIds.includes(topic.id)
          return (
            <Choice
              key={topic.id}
              label={topic.name}
              active={active}
              onPress={() =>
                setTopicIds((current) =>
                  active
                    ? current.filter((id) => id !== topic.id)
                    : [...current, topic.id],
                )
              }
            />
          )
        })}
      </View>

      {createMutation.error ? (
        <Text style={styles.error}>
          {createMutation.error instanceof Error
            ? createMutation.error.message
            : 'Could not create session.'}
        </Text>
      ) : null}
      <PrimaryButton
        label={createMutation.isPending ? 'Starting...' : 'Start practice'}
        disabled={createMutation.isPending}
        onPress={() => createMutation.mutate()}
      />
      <SecondaryButton
        label="Flashcards"
        onPress={() => navigation.navigate('Flashcards')}
      />
    </Screen>
  )
}

function Choice({
  label,
  active,
  onPress,
}: {
  label: string
  active: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.choice, active ? styles.choiceActive : null]}
    >
      <Text style={[styles.choiceText, active ? styles.choiceTextActive : null]}>
        {label}
      </Text>
    </Pressable>
  )
}

type SessionProps = NativeStackScreenProps<
  PracticeStackParamList,
  'PracticeSession'
>

export function PracticeSessionScreen({
  route,
  navigation,
}: SessionProps) {
  const queryClient = useQueryClient()
  const sessionQuery = useQuery({
    queryKey: ['practice-session', route.params.id],
    queryFn: () => getPracticeSession(route.params.id),
  })
  const session = sessionQuery.data
  const current =
    session?.questions[session.currentQuestionIndex] ?? undefined
  const questionQuery = useQuery({
    queryKey: [
      'practice-question',
      route.params.id,
      current?.questionId,
    ],
    queryFn: () =>
      getPracticeQuestion(route.params.id, current?.questionId as string),
    enabled: Boolean(current?.questionId),
  })

  const revealMutation = useMutation({
    mutationFn: () =>
      revealPracticeAnswer(route.params.id, current?.questionId as string),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [
          'practice-question',
          route.params.id,
          current?.questionId,
        ],
      })
    },
  })

  const attemptMutation = useMutation({
    mutationFn: (input: { confidence: 'L1' | 'L2' | 'L3' | 'L4' } | { status: 'SKIPPED' }) =>
      updatePracticeAttempt(
        route.params.id,
        current?.questionId as string,
        input,
      ),
  })

  const progressMutation = useMutation({
    mutationFn: (index: number) =>
      updatePracticeProgress(route.params.id, index),
  })

  const completeMutation = useMutation({
    mutationFn: () => completePracticeSession(route.params.id),
    onSuccess: () =>
      navigation.replace('PracticeSummary', { id: route.params.id }),
  })

  if (sessionQuery.isLoading) {
    return <LoadingState label="Loading practice session" />
  }
  if (sessionQuery.error) {
    return (
      <ErrorState
        message={
          sessionQuery.error instanceof Error
            ? sessionQuery.error.message
            : 'Could not load session.'
        }
        onRetry={() => void sessionQuery.refetch()}
      />
    )
  }
  if (!session || !current) {
    return <ErrorState message="This practice session has no questions." />
  }

  const moveTo = async (index: number) => {
    await progressMutation.mutateAsync(index)
    await sessionQuery.refetch()
  }

  const recordAndContinue = async (
    input: { confidence: 'L1' | 'L2' | 'L3' | 'L4' } | { status: 'SKIPPED' },
  ) => {
    await attemptMutation.mutateAsync(input)
    await queryClient.invalidateQueries({
      queryKey: ['practice-session', route.params.id],
    })
    if (session.currentQuestionIndex + 1 < session.questions.length) {
      await moveTo(session.currentQuestionIndex + 1)
    } else {
      completeMutation.mutate()
    }
  }

  const question = questionQuery.data

  return (
    <Screen scroll>
      <Text style={styles.progress}>
        Question {session.currentQuestionIndex + 1} of {session.questions.length}
      </Text>
      <Heading title={current.title} />
      {questionQuery.isLoading ? (
        <LoadingState label="Loading question" />
      ) : question?.answer?.content ? (
        <>
          <Card>
            <Markdown>{question.answer.content}</Markdown>
          </Card>
          <Text style={styles.label}>Confidence</Text>
          <View style={styles.choiceRow}>
            {(['L1', 'L2', 'L3', 'L4'] as const).map((confidence) => (
              <Choice
                key={confidence}
                label={confidence}
                active={false}
                onPress={() => void recordAndContinue({ confidence })}
              />
            ))}
          </View>
          <SecondaryButton
            label="Skip"
            onPress={() => void recordAndContinue({ status: 'SKIPPED' })}
          />
        </>
      ) : (
        <PrimaryButton
          label={revealMutation.isPending ? 'Revealing...' : 'Reveal answer'}
          disabled={revealMutation.isPending}
          onPress={() => revealMutation.mutate()}
        />
      )}
      {session.currentQuestionIndex > 0 ? (
        <SecondaryButton
          label="Previous"
          onPress={() => void moveTo(session.currentQuestionIndex - 1)}
        />
      ) : null}
    </Screen>
  )
}

type SummaryProps = NativeStackScreenProps<
  PracticeStackParamList,
  'PracticeSummary'
>

export function PracticeSummaryScreen({ route }: SummaryProps) {
  const query = useQuery({
    queryKey: ['practice-summary', route.params.id],
    queryFn: () => getPracticeSessionSummary(route.params.id),
  })
  if (query.isLoading) return <LoadingState label="Loading summary" />
  if (query.error) {
    return (
      <ErrorState
        message={
          query.error instanceof Error
            ? query.error.message
            : 'Could not load summary.'
        }
      />
    )
  }
  const summary = query.data
  return (
    <Screen scroll>
      <Heading title="Practice summary" />
      {summary ? (
        <Card>
          <Text style={styles.metric}>Answered: {summary.answeredQuestions}</Text>
          <Text style={styles.metric}>Skipped: {summary.skippedQuestions}</Text>
          <Text style={styles.metric}>Pending: {summary.pendingQuestions}</Text>
          <Text style={styles.metric}>Answers revealed: {summary.answersRevealed}</Text>
        </Card>
      ) : null}
    </Screen>
  )
}

function SwipeFlashcard({
  title,
  index,
  total,
  revealed,
  answerContent,
  onFlip,
  onPrevious,
  onNext,
}: {
  title: string
  index: number
  total: number
  revealed: boolean
  answerContent: string
  onFlip: () => void
  onPrevious: () => void
  onNext: () => void
}) {
  const translateX = useRef(new Animated.Value(0)).current
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 8,
        onPanResponderMove: (_, gesture) => {
          translateX.setValue(gesture.dx)
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx > 80) {
            Animated.timing(translateX, {
              toValue: 500,
              duration: 180,
              useNativeDriver: true,
            }).start(() => {
              translateX.setValue(0)
              onNext()
            })
            return
          }
          if (gesture.dx < -80) {
            Animated.timing(translateX, {
              toValue: -500,
              duration: 180,
              useNativeDriver: true,
            }).start(() => {
              translateX.setValue(0)
              onPrevious()
            })
            return
          }
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
          }).start()
          if (Math.abs(gesture.dx) < 8) {
            onFlip()
          }
        },
      }),
    [onFlip, onNext, onPrevious, translateX],
  )

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[styles.flashcardContainer, { transform: [{ translateX }] }]}
    >
      <Card style={styles.flashcardCard}>
        <View style={styles.flashcardProgress}>
          <View
            style={[
              styles.flashcardProgressFill,
              { width: `${((index + 1) / total) * 100}%` },
            ]}
          />
        </View>
        <View style={styles.flashcardHeader}>
          <Text style={revealed ? styles.answerChip : styles.difficultyChip}>
            {revealed ? '✓ Answer' : 'Medium'}
          </Text>
          <Text style={styles.bookmark}>▰</Text>
        </View>
        {revealed ? (
          <Markdown>{answerContent || 'No answer has been saved.'}</Markdown>
        ) : (
          <Text style={styles.flashcardTitle}>{title}</Text>
        )}
      </Card>
    </Animated.View>
  )
}

export function FlashcardsScreen() {
  const [cards, setCards] = useState<{ questionId: string; title: string }[]>([])
  const [revealed, setRevealed] = useState(false)
  const [index, setIndex] = useState(0)
  const [answerContent, setAnswerContent] = useState('')
  const mutation = useMutation({
    mutationFn: () =>
      getFlashcards({
        topicIds: [],
        difficulty: 'ALL',
        questionCount: '10',
      }),
    onSuccess: (result) => {
      setCards(result)
      setIndex(0)
      setRevealed(false)
      setAnswerContent('')
    },
  })
  const answerMutation = useMutation({
    mutationFn: (questionId: string) => getQuestion(questionId),
    onSuccess: (question) => {
      setAnswerContent(question.answer?.content ?? '')
      setRevealed(true)
    },
  })
  useEffect(() => {
    setRevealed(false)
    setAnswerContent('')
  }, [index])
  const card = cards[index]
  return (
    <Screen scroll>
      <PrimaryButton
        label={mutation.isPending ? 'Loading...' : 'Load deck'}
        onPress={() => mutation.mutate()}
      />
      {card ? (
        <SwipeFlashcard
          title={card.title}
          index={index}
          total={cards.length}
          revealed={revealed}
          answerContent={answerContent}
          onFlip={() => {
            if (revealed) {
              setRevealed(false)
            } else if (answerContent) {
              setRevealed(true)
            } else {
              answerMutation.mutate(card.questionId)
            }
          }}
          onPrevious={() => {
            if (index > 0) {
              setIndex((value) => value - 1)
            }
          }}
          onNext={() => {
            if (index + 1 < cards.length) {
              setIndex((value) => value + 1)
            }
          }}
        />
      ) : null}
    </Screen>
  )
}

const styles = StyleSheet.create({
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  choice: {
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  choiceActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  choiceText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  choiceTextActive: { color: colors.primary },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  metric: { color: colors.text, lineHeight: 22 },
  progress: { color: colors.textMuted, fontSize: 13, marginBottom: 4 },
  error: { color: colors.danger, marginBottom: 8 },
  flashcardTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    marginVertical: 16,
    textAlign: 'center',
  },
  flashcardContainer: {
    marginTop: 12,
  },
  flashcardCard: {
    minHeight: 220,
  },
  flashcardProgress: {
    backgroundColor: '#D7E2F3',
    borderRadius: 4,
    height: 7,
    marginBottom: 14,
    overflow: 'hidden',
  },
  flashcardProgressFill: {
    backgroundColor: colors.primary,
    borderRadius: 4,
    height: 7,
  },
  flashcardHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  difficultyChip: {
    backgroundColor: '#FFF7E8',
    borderRadius: 12,
    color: colors.warning,
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  answerChip: {
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
    color: colors.success,
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  bookmark: {
    color: colors.primary,
    fontSize: 22,
  },
  muted: { color: colors.textMuted },
})
