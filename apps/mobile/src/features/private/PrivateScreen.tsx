import { useEffect, useState } from 'react'
import { Alert, FlatList, Pressable, Text, StyleSheet } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { useQuery } from '@tanstack/react-query'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { PrivateStackParamList } from '../../navigation/types'
import {
  Card,
  ErrorState,
  Field,
  Heading,
  LoadingState,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from '../../components/ui'
import { getPrivateQuestion, listPrivateQuestions } from '../../api/private'
import { colors } from '../../theme/colors'

const PRIVATE_PASSWORD_KEY = 'developer-prep-private-password'

export function PrivateListScreen({
  navigation,
}: NativeStackScreenProps<PrivateStackParamList, 'PrivateList'>) {
  const [password, setPassword] = useState('')
  const [unlocked, setUnlocked] = useState(false)

  useEffect(() => {
    void SecureStore.getItemAsync(PRIVATE_PASSWORD_KEY).then((value) => {
      if (value) {
        setPassword(value)
        setUnlocked(true)
      }
    })
  }, [])

  const query = useQuery({
    queryKey: ['private-questions', password],
    queryFn: () => listPrivateQuestions(password),
    enabled: unlocked && Boolean(password),
  })

  if (!unlocked) {
    return (
      <Screen scroll>
        <Heading
          title="Private questions"
          subtitle="Enter the password to unlock private questions."
        />
        <Field
          label="Password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
          placeholder="Private password"
        />
        <PrimaryButton
          label="Unlock"
          disabled={!password}
          onPress={() => {
            void SecureStore.setItemAsync(PRIVATE_PASSWORD_KEY, password).then(
              () => setUnlocked(true),
            )
          }}
        />
      </Screen>
    )
  }

  return (
    <Screen>
      <Heading title="Private questions" subtitle="Password-protected library." />
      <SecondaryButton
        label="Lock"
        onPress={() => {
          void SecureStore.deleteItemAsync(PRIVATE_PASSWORD_KEY).then(() => {
            setPassword('')
            setUnlocked(false)
          })
        }}
      />
      {query.isLoading ? (
        <LoadingState label="Loading private questions" />
      ) : query.error ? (
        <ErrorState
          message={
            query.error instanceof Error
              ? query.error.message
              : 'Could not unlock private questions.'
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={query.data?.items ?? []}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={
            <Card>
              <Text style={styles.muted}>No private questions found.</Text>
            </Card>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() =>
                navigation.navigate('PrivateDetail', { id: item.id })
              }
            >
              <Card>
                <Text style={styles.questionTitle}>{item.title}</Text>
                <Text style={styles.muted}>
                  {item.hasAnswer ? 'Answer available' : 'Answer pending'}
                </Text>
              </Card>
            </Pressable>
          )}
        />
      )}
    </Screen>
  )
}

export function PrivateDetailScreen({
  route,
}: NativeStackScreenProps<PrivateStackParamList, 'PrivateDetail'>) {
  const [password, setPassword] = useState('')
  useEffect(() => {
    void SecureStore.getItemAsync(PRIVATE_PASSWORD_KEY).then((value) =>
      setPassword(value ?? ''),
    )
  }, [])
  const query = useQuery({
    queryKey: ['private-question', route.params.id, password],
    queryFn: () => getPrivateQuestion(route.params.id, password),
    enabled: Boolean(password),
  })

  if (!password || query.isLoading) {
    return <LoadingState label="Loading private question" />
  }
  if (query.error) {
    return (
      <ErrorState
        message={
          query.error instanceof Error
            ? query.error.message
            : 'Could not load private question.'
        }
        onRetry={() => void query.refetch()}
      />
    )
  }
  const question = query.data
  return (
    <Screen scroll>
      <Heading title={question?.title ?? 'Private question'} />
      <Card>
        <Text style={styles.questionTitle}>Answer</Text>
        <Text style={styles.muted}>
          {question?.answer?.content || 'No answer has been saved.'}
        </Text>
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  list: { gap: 10, marginTop: 12, paddingBottom: 24 },
  questionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 6,
  },
  muted: { color: colors.textMuted },
})
