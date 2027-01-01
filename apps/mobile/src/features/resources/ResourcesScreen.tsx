import { useState } from 'react'
import { Alert, FlatList, Pressable, Text, View, StyleSheet } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Card,
  Field,
  Heading,
  LoadingState,
  PrimaryButton,
  Screen,
} from '../../components/ui'
import {
  createTag,
  createTechnology,
  createTopic,
  deleteTag,
  deleteTechnology,
  deleteTopic,
  listTags,
  listTechnologies,
  listTopics,
} from '../../api/resources'
import { colors } from '../../theme/colors'
import { MongoObjectIdSchema } from '@developer-prep/shared'

type ResourceKind = 'Technologies' | 'Topics' | 'Tags'

export function ResourcesScreen() {
  const [kind, setKind] = useState<ResourceKind>('Technologies')
  const [name, setName] = useState('')
  const [technologyId, setTechnologyId] = useState('')
  const queryClient = useQueryClient()

  const technologiesQuery = useQuery({
    queryKey: ['technologies', 'resources'],
    queryFn: () => listTechnologies(1, 100),
  })
  const topicsQuery = useQuery({
    queryKey: ['topics', 'resources', technologyId],
    queryFn: () => listTopics(1, 100, technologyId || undefined),
  })
  const tagsQuery = useQuery({
    queryKey: ['tags', 'resources'],
    queryFn: () => listTags(1, 100),
  })

  const createMutation = useMutation({
    mutationFn: async () => {
      if (kind === 'Technologies') {
        return createTechnology({ name })
      }
      if (kind === 'Topics') {
        if (!technologyId) throw new Error('Select a technology first.')
        return createTopic({
          technologyId: MongoObjectIdSchema.parse(technologyId),
          name,
        })
      }
      return createTag({ name })
    },
    onSuccess: async () => {
      setName('')
      await queryClient.invalidateQueries({ queryKey: [kind.toLowerCase()] })
    },
  })

  const items = (
    kind === 'Technologies'
      ? technologiesQuery.data?.items ?? []
      : kind === 'Topics'
        ? topicsQuery.data?.items ?? []
        : tagsQuery.data?.items ?? []
  ).map((item) => ({ id: item.id, name: item.name }))

  const removeItem = (id: string, label: string) => {
    Alert.alert(`Delete ${label}?`, 'This may fail if it is still referenced.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          const mutation =
            kind === 'Technologies'
              ? deleteTechnology(id)
              : kind === 'Topics'
                ? deleteTopic(id)
                : deleteTag(id)
          void mutation
            .then(() =>
              queryClient.invalidateQueries({
                queryKey: [kind.toLowerCase()],
              }),
            )
            .catch((error) =>
              Alert.alert(
                'Could not delete',
                error instanceof Error ? error.message : 'Unknown error',
              ),
            )
        },
      },
    ])
  }

  if (
    technologiesQuery.isLoading ||
    topicsQuery.isLoading ||
    tagsQuery.isLoading
  ) {
    return <LoadingState label="Loading resources" />
  }

  return (
    <Screen>
      <Heading
        title="Resources"
        subtitle="Manage technologies, topics, and tags."
      />
      <View style={styles.tabs}>
        {(['Technologies', 'Topics', 'Tags'] as const).map((value) => (
          <Pressable
            key={value}
            onPress={() => setKind(value)}
            style={[styles.tab, kind === value ? styles.tabActive : null]}
          >
            <Text
              style={[
                styles.tabText,
                kind === value ? styles.tabTextActive : null,
              ]}
            >
              {value}
            </Text>
          </Pressable>
        ))}
      </View>

      {kind === 'Topics' ? (
        <>
          <Text style={styles.label}>Technology</Text>
          <View style={styles.choiceRow}>
            {(technologiesQuery.data?.items ?? []).map((technology) => (
              <Pressable
                key={technology.id}
                onPress={() => setTechnologyId(technology.id)}
                style={[
                  styles.choice,
                  technologyId === technology.id
                    ? styles.choiceActive
                    : null,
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
        </>
      ) : null}

      <Field
        label={`New ${kind.slice(0, -1).toLowerCase()} name`}
        value={name}
        onChangeText={setName}
        placeholder="Name"
      />
      {createMutation.error ? (
        <Text style={styles.error}>
          {createMutation.error instanceof Error
            ? createMutation.error.message
            : 'Could not create resource.'}
        </Text>
      ) : null}
      <PrimaryButton
        label={createMutation.isPending ? 'Adding...' : `Add ${kind.slice(0, -1).toLowerCase()}`}
        disabled={!name.trim() || createMutation.isPending}
        onPress={() => createMutation.mutate()}
      />

      <FlatList
        contentContainerStyle={styles.list}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => removeItem(item.id, item.name)}
            style={styles.item}
          >
            <Text style={styles.itemName}>{item.name}</Text>
            <Text style={styles.delete}>Delete</Text>
          </Pressable>
        )}
      />
    </Screen>
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  tab: {
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    flex: 1,
    paddingVertical: 8,
  },
  tabActive: { backgroundColor: colors.primaryMuted, borderColor: colors.primary },
  tabText: { color: colors.textMuted, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  tabTextActive: { color: colors.primary },
  label: { color: colors.text, fontSize: 14, fontWeight: '700', marginBottom: 6 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  choice: {
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  choiceActive: { backgroundColor: colors.primaryMuted, borderColor: colors.primary },
  choiceText: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  choiceTextActive: { color: colors.primary },
  error: { color: colors.danger, marginBottom: 8 },
  list: { gap: 8, marginTop: 12, paddingBottom: 24 },
  item: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  itemName: { color: colors.text, fontWeight: '700' },
  delete: { color: colors.danger, fontSize: 12, fontWeight: '700' },
})
