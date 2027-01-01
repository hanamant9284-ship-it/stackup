import { useState } from 'react'
import { Alert, Pressable, Text, StyleSheet, View } from 'react-native'
import Markdown from 'react-native-markdown-display'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { QuestionsStackParamList } from '../../navigation/types'
import {
  Card,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  Screen,
  Field,
} from '../../components/ui'
import {
  archiveQuestion,
  deleteQuestion,
  getQuestion,
  updateQuestionAnswer,
} from '../../api/questions'
import { colors } from '../../theme/colors'

type Props = NativeStackScreenProps<
  QuestionsStackParamList,
  'QuestionDetail'
>

export function QuestionDetailScreen({ route, navigation }: Props) {
  const queryClient = useQueryClient()
  const [editingAnswer, setEditingAnswer] = useState(false)
  const [answer, setAnswer] = useState('')
  const query = useQuery({
    queryKey: ['question', route.params.id],
    queryFn: () => getQuestion(route.params.id),
  })

  const answerMutation = useMutation({
    mutationFn: () =>
      updateQuestionAnswer(route.params.id, {
        content: answer,
        format: 'MARKDOWN',
      }),
    onSuccess: async () => {
      setEditingAnswer(false)
      await queryClient.invalidateQueries({ queryKey: ['question', route.params.id] })
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
    },
  })

  const archiveMutation = useMutation({
    mutationFn: () => archiveQuestion(route.params.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
      navigation.goBack()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteQuestion(route.params.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
      navigation.goBack()
    },
  })

  if (query.isLoading) return <LoadingState label="Loading question" />
  if (query.error) {
    return (
      <ErrorState
        message={
          query.error instanceof Error
            ? query.error.message
            : 'Could not load question.'
        }
        onRetry={() => void query.refetch()}
      />
    )
  }

  const question = query.data
  if (!question) return <ErrorState message="Question not found." />

  return (
    <Screen scroll>
      <Text style={styles.title}>{question.title}</Text>
      <View style={styles.meta}>
        <Text style={styles.badge}>{question.difficulty}</Text>
        <Text style={styles.status}>{question.status}</Text>
      </View>

      <Card>
        <Text style={styles.sectionTitle}>Answer</Text>
        {editingAnswer ? (
          <>
            <Field
              label="Markdown answer"
              multiline
              value={answer}
              onChangeText={setAnswer}
            />
            {answerMutation.error ? (
              <Text style={styles.error}>
                {answerMutation.error instanceof Error
                  ? answerMutation.error.message
                  : 'Could not save answer.'}
              </Text>
            ) : null}
            <PrimaryButton
              label={answerMutation.isPending ? 'Saving...' : 'Save answer'}
              disabled={answerMutation.isPending}
              onPress={() => answerMutation.mutate()}
            />
          </>
        ) : question.answer?.content ? (
          <>
            <Markdown>{question.answer.content}</Markdown>
            <SecondaryButton
              label="Edit answer"
              onPress={() => {
                setAnswer(question.answer?.content ?? '')
                setEditingAnswer(true)
              }}
            />
          </>
        ) : (
          <PrimaryButton
            label="Add answer"
            onPress={() => {
              setAnswer('')
              setEditingAnswer(true)
            }}
          />
        )}
      </Card>

      <View style={styles.actions}>
        <SecondaryButton
          label="Edit question"
          onPress={() =>
            navigation.navigate('QuestionForm', { id: question.id })
          }
        />
        <PrimaryButton
          label={archiveMutation.isPending ? 'Archiving...' : 'Archive'}
          disabled={archiveMutation.isPending}
          onPress={() => archiveMutation.mutate()}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert(
              'Delete question?',
              'This action cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: () => deleteMutation.mutate(),
                },
              ],
            )
          }
        >
          <Text style={styles.deleteText}>
            {deleteMutation.isPending ? 'Deleting...' : 'Delete question'}
          </Text>
        </Pressable>
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  title: { color: colors.text, fontSize: 24, fontWeight: '800' },
  meta: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  badge: {
    backgroundColor: colors.primaryMuted,
    borderRadius: 8,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  status: { color: colors.textMuted, fontSize: 13, paddingTop: 4 },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  actions: { gap: 10, marginTop: 16 },
  deleteText: {
    color: colors.danger,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  error: { color: colors.danger, marginBottom: 8 },
})
