import { useEffect, useState } from 'react'
import { Alert, ScrollView, Text, View, Pressable, StyleSheet } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { QuestionsStackParamList } from '../../navigation/types'
import {
  ErrorState,
  Field,
  Heading,
  LoadingState,
  PrimaryButton,
  Screen,
} from '../../components/ui'
import { listTechnologies, listTopics } from '../../api/resources'
import {
  createQuestion,
  getQuestion,
  updateQuestion,
} from '../../api/questions'
import { colors } from '../../theme/colors'
import { MongoObjectIdSchema } from '@developer-prep/shared'

type Props = NativeStackScreenProps<QuestionsStackParamList, 'QuestionForm'>
const difficulties = ['EASY', 'MEDIUM', 'HARD'] as const

export function QuestionFormScreen({ route, navigation }: Props) {
  const id = route.params.id
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [technologyId, setTechnologyId] = useState('')
  const [topicId, setTopicId] = useState('')
  const [difficulty, setDifficulty] =
    useState<(typeof difficulties)[number]>('MEDIUM')
  const [tagNames, setTagNames] = useState('')
  const [answer, setAnswer] = useState('')

  const technologiesQuery = useQuery({
    queryKey: ['technologies', 'form'],
    queryFn: () => listTechnologies(1, 100),
  })
  const topicsQuery = useQuery({
    queryKey: ['topics', 'form', technologyId],
    queryFn: () => listTopics(1, 100, technologyId || undefined),
    enabled: Boolean(technologyId),
  })
  const questionQuery = useQuery({
    queryKey: ['question', id],
    queryFn: () => getQuestion(id as string),
    enabled: Boolean(id),
  })

  useEffect(() => {
    const question = questionQuery.data
    if (!question) return
    setTitle(question.title)
    setTechnologyId(question.technologyId)
    setTopicId(question.topicId)
    setDifficulty(question.difficulty)
    setAnswer(question.answer?.content ?? '')
  }, [questionQuery.data])

  const mutation = useMutation({
    mutationFn: () =>
      id
        ? updateQuestion(id, {
            title,
              technologyId: MongoObjectIdSchema.parse(technologyId),
              topicId: MongoObjectIdSchema.parse(topicId),
            difficulty,
            tagNames: tagNames
              .split(',')
              .map((name) => name.trim())
              .filter(Boolean),
          })
        : createQuestion({
            title,
            technologyId: MongoObjectIdSchema.parse(technologyId),
            topicId: MongoObjectIdSchema.parse(topicId),
            difficulty,
            tagNames: tagNames
              .split(',')
              .map((name) => name.trim())
              .filter(Boolean),
            answer: answer
              ? { content: answer, format: 'MARKDOWN' }
              : undefined,
          }),
    onSuccess: async (question) => {
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
      await queryClient.invalidateQueries({ queryKey: ['question', question.id] })
      if (id) {
        navigation.replace('QuestionDetail', { id: question.id })
      } else {
        navigation.replace('QuestionDetail', { id: question.id })
      }
    },
  })

  if (id && questionQuery.isLoading) {
    return <LoadingState label="Loading question" />
  }
  if (technologiesQuery.error) {
    return (
      <ErrorState
        message={
          technologiesQuery.error instanceof Error
            ? technologiesQuery.error.message
            : 'Could not load technologies.'
        }
        onRetry={() => void technologiesQuery.refetch()}
      />
    )
  }

  const canSave =
    title.trim().length > 0 && technologyId.length > 0 && topicId.length > 0

  return (
    <Screen scroll>
      <Heading
        title={id ? 'Edit question' : 'New question'}
        subtitle="Use Markdown for the answer."
      />
      <Field
        label="Title"
        value={title}
        onChangeText={setTitle}
        placeholder="What is closure in JavaScript?"
      />

      <Text style={styles.label}>Technology</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.choiceRow}>
          {(technologiesQuery.data?.items ?? []).map((technology) => (
            <Pressable
              key={technology.id}
              onPress={() => {
                setTechnologyId(technology.id)
                setTopicId('')
              }}
              style={[
                styles.choice,
                technologyId === technology.id ? styles.choiceActive : null,
              ]}
            >
              <Text
                style={[
                  styles.choiceText,
                  technologyId === technology.id
                    ? styles.choiceTextActive
                    : null,
                ]}
              >
                {technology.name}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {technologyId ? (
        <>
          <Text style={styles.label}>Topic</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.choiceRow}>
              {(topicsQuery.data?.items ?? []).map((topic) => (
                <Pressable
                  key={topic.id}
                  onPress={() => setTopicId(topic.id)}
                  style={[
                    styles.choice,
                    topicId === topic.id ? styles.choiceActive : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.choiceText,
                      topicId === topic.id ? styles.choiceTextActive : null,
                    ]}
                  >
                    {topic.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </>
      ) : null}

      <Text style={styles.label}>Difficulty</Text>
      <View style={styles.choiceRow}>
        {difficulties.map((value) => (
          <Pressable
            key={value}
            onPress={() => setDifficulty(value)}
            style={[
              styles.choice,
              difficulty === value ? styles.choiceActive : null,
            ]}
          >
            <Text
              style={[
                styles.choiceText,
                difficulty === value ? styles.choiceTextActive : null,
              ]}
            >
              {value}
            </Text>
          </Pressable>
        ))}
      </View>

      <Field
        label="Tags (comma separated)"
        value={tagNames}
        onChangeText={setTagNames}
        placeholder="javascript, functions"
      />
      <Field
        label="Answer"
        multiline
        value={answer}
        onChangeText={setAnswer}
        placeholder="Write a Markdown answer"
      />
      {mutation.error ? (
        <Text style={styles.error}>
          {mutation.error instanceof Error
            ? mutation.error.message
            : 'Could not save question.'}
        </Text>
      ) : null}
      <PrimaryButton
        label={mutation.isPending ? 'Saving...' : 'Save question'}
        disabled={!canSave || mutation.isPending}
        onPress={() =>
          mutation.mutate(undefined, {
            onError: (error) =>
              Alert.alert(
                'Could not save',
                error instanceof Error ? error.message : 'Unknown error',
              ),
          })
        }
      />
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
  error: { color: colors.danger, marginBottom: 8 },
})
