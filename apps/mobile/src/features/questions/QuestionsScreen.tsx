import { useMemo, useRef, useState } from 'react'
import {
  Animated,
  FlatList,
  Modal,
  PanResponder,
  Pressable,
  TextInput,
  Text,
  View,
  StyleSheet,
} from 'react-native'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import type { QuestionsStackParamList } from '../../navigation/types'
import {
  Card,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  Screen,
} from '../../components/ui'
import {
  listQuestions,
  updateQuestionCompletion,
  updateQuestion,
} from '../../api/questions'
import {
  listTags,
  listTechnologies,
  listTopics,
} from '../../api/resources'
import { colors } from '../../theme/colors'
import type { QuestionListItem } from '@developer-prep/shared'
import { MongoObjectIdSchema } from '@developer-prep/shared'

type Props = NativeStackScreenProps<
  QuestionsStackParamList,
  'QuestionList'
>

function SwipeableQuestionCard({
  item,
  tagNames,
  onOpen,
  onComplete,
  onOpenTags,
}: {
  item: QuestionListItem
  tagNames: string[]
  onOpen: () => void
  onComplete: () => void
  onOpenTags: () => void
}) {
  const translateX = useRef(new Animated.Value(0)).current
  const panResponder = useRef(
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
            duration: 220,
            useNativeDriver: true,
          }).start(() => {
            translateX.setValue(0)
            onComplete()
          })
          return
        }
        if (gesture.dx < -80) {
          Animated.timing(translateX, {
            toValue: -120,
            duration: 160,
            useNativeDriver: true,
          }).start(() => {
            translateX.setValue(0)
            onOpenTags()
          })
          return
        }
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
        }).start()
        if (Math.abs(gesture.dx) < 8) {
          onOpen()
        }
      },
    }),
  ).current

  return (
    <View style={styles.swipeContainer}>
      <View style={styles.leftSwipeAction}>
        <Text style={styles.swipeActionText}>Tags</Text>
      </View>
      <View style={styles.rightSwipeAction}>
        <Text style={styles.swipeActionText}>Completed</Text>
      </View>
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.swipeCard,
          { transform: [{ translateX }] },
        ]}
      >
        <Card
          style={
            item.isCompleted
              ? { ...styles.questionCard, ...styles.completedCard }
              : styles.questionCard
          }
        >
          <View style={styles.cardTop}>
            <View style={styles.questionContent}>
              <Text
                style={[
                  styles.questionTitle,
                  item.isCompleted ? styles.completedTitle : null,
                ]}
              >
                {item.title}
              </Text>
              <Text style={styles.muted}>
                {item.hasAnswer ? 'Answer available' : 'Answer pending'}
              </Text>
            </View>
            <View style={styles.levelColumn}>
              <Text style={styles.badge}>{item.difficulty}</Text>
              {tagNames.length > 0 ? (
                <View style={styles.cardTags}>
                  {tagNames.map((tagName) => (
                    <Text key={tagName} style={styles.cardTag}>
                      {tagName}
                    </Text>
                  ))}
                </View>
              ) : null}
            </View>
          </View>
        </Card>
      </Animated.View>
    </View>
  )
}

export function QuestionsScreen({ navigation }: Props) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<
    'PENDING' | 'COMPLETED'
  >('PENDING')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [technologyId, setTechnologyId] = useState<string | undefined>()
  const [topicId, setTopicId] = useState<string | undefined>()
  const [difficulty, setDifficulty] =
    useState<'EASY' | 'MEDIUM' | 'HARD' | undefined>()
  const [answerStatus, setAnswerStatus] =
    useState<'ANSWERED' | 'UNANSWERED' | undefined>()
  const [sortBy, setSortBy] = useState<
    'updatedAt' | 'title' | 'difficulty'
  >('updatedAt')
  const [tagModalQuestion, setTagModalQuestion] =
    useState<QuestionListItem | null>(null)
  const [selectedTagNames, setSelectedTagNames] = useState<string[]>([])
  const queryClient = useQueryClient()
  const tagsQuery = useQuery({
    queryKey: ['tags', 'question-card'],
    queryFn: () => listTags(1, 100),
  })
  const technologiesQuery = useQuery({
    queryKey: ['technologies', 'question-filters'],
    queryFn: () => listTechnologies(1, 100),
  })
  const topicsQuery = useQuery({
    queryKey: ['topics', 'question-filters', technologyId],
    queryFn: () => listTopics(1, 100, technologyId),
  })
  const queryInput = useMemo(
    () => ({
      limit: 100,
      sortBy,
      sortOrder: 'desc' as const,
      includeArchived: false,
      tagIds: [],
      search: search.trim() || undefined,
      technologyId: technologyId
        ? MongoObjectIdSchema.parse(technologyId)
        : undefined,
      topicId: topicId ? MongoObjectIdSchema.parse(topicId) : undefined,
      difficulty,
      answerStatus,
      completionStatus: category === 'COMPLETED'
        ? ('COMPLETED' as const)
        : ('UNCOMPLETED' as const),
    }),
    [
      search,
      category,
      technologyId,
      topicId,
      difficulty,
      answerStatus,
    ],
  )
  const query = useInfiniteQuery({
    queryKey: ['questions', 'infinite', queryInput],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      listQuestions({
        ...queryInput,
        page: pageParam,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.page < lastPage.pagination.totalPages
        ? lastPage.pagination.page + 1
        : undefined,
  })
  const questionItems =
    query.data?.pages.flatMap((page) => page.items) ?? []
  const completionMutation = useMutation({
    mutationFn: ({
      id,
      isCompleted,
    }: {
      id: string
      isCompleted: boolean
    }) => updateQuestionCompletion(id, isCompleted),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['questions', 'infinite'],
      })
    },
  })
  const tagMutation = useMutation({
    mutationFn: ({
      id,
      tagNames,
    }: {
      id: string
      tagNames: string[]
    }) => updateQuestion(id, { tagNames }),
    onSuccess: async () => {
      setTagModalQuestion(null)
      await queryClient.invalidateQueries({
        queryKey: ['questions', 'infinite'],
      })
    },
  })
  const tagsById = new Map(
    (tagsQuery.data?.items ?? []).map((tag) => [tag.id, tag.name]),
  )

  return (
    <Screen>
      <View style={styles.appTitleRow}>
        <Text style={styles.appTitle}>Developer Prep</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          style={styles.profileButton}
        >
          <Text style={styles.profileIcon}>◎</Text>
        </Pressable>
      </View>
      <View style={styles.questionsTitleRow}>
        <Text style={styles.questionsTitle}>Questions</Text>
        <Text style={styles.totalBadge}>
          {query.data?.pages[0]?.pagination.totalItems ?? 0} Total
        </Text>
      </View>
      <View style={styles.searchRow}>
        <View style={styles.searchInputWrap}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search questions..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open filters"
          onPress={() => setFiltersOpen((open) => !open)}
          style={[
            styles.filterButton,
            filtersOpen ? styles.filterButtonActive : null,
          ]}
        >
          <Text style={styles.filterButtonText}>≡</Text>
        </Pressable>
      </View>
      <View style={styles.categoryRow}>
        {(['PENDING', 'COMPLETED'] as const).map((value) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            onPress={() => setCategory(value)}
            style={[
              styles.categoryButton,
              category === value ? styles.categoryButtonActive : null,
            ]}
          >
            <Text
              style={[
                styles.categoryText,
                category === value ? styles.categoryTextActive : null,
              ]}
            >
              {value === 'COMPLETED' ? 'Completed' : 'Pending'}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.summaryRow}>
        <Text style={styles.showingText}>
          Showing {questionItems.length} questions
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            setSortBy((current) =>
              current === 'updatedAt'
                ? 'title'
                : current === 'title'
                  ? 'difficulty'
                  : 'updatedAt',
            )
          }
          style={styles.sortButton}
        >
          <Text style={styles.sortText}>
            Sort: {sortBy === 'updatedAt'
              ? 'Recent'
              : sortBy === 'title'
                ? 'Title'
                : 'Difficulty'}⌄
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add question"
          onPress={() => navigation.navigate('QuestionForm', {})}
          style={styles.addButton}
        >
          <Text style={styles.addButtonText}>+</Text>
        </Pressable>
      </View>
      {filtersOpen ? (
        <Card style={styles.filtersCard}>
          <Text style={styles.filterLabel}>Technology</Text>
          <View style={styles.filterChoices}>
            {(technologiesQuery.data?.items ?? []).map((technology) => (
              <Pressable
                key={technology.id}
                onPress={() => {
                  setTechnologyId((current) =>
                    current === technology.id ? undefined : technology.id,
                  )
                  setTopicId(undefined)
                }}
                style={[
                  styles.filterChoice,
                  technologyId === technology.id
                    ? styles.filterChoiceActive
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.filterChoiceText,
                    technologyId === technology.id
                      ? styles.filterChoiceTextActive
                      : null,
                  ]}
                >
                  {technology.name}
                </Text>
              </Pressable>
            ))}
          </View>

          {technologyId ? (
            <>
              <Text style={styles.filterLabel}>Topic</Text>
              <View style={styles.filterChoices}>
                {(topicsQuery.data?.items ?? []).map((topic) => (
                  <Pressable
                    key={topic.id}
                    onPress={() =>
                      setTopicId((current) =>
                        current === topic.id ? undefined : topic.id,
                      )
                    }
                    style={[
                      styles.filterChoice,
                      topicId === topic.id
                        ? styles.filterChoiceActive
                        : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChoiceText,
                        topicId === topic.id
                          ? styles.filterChoiceTextActive
                          : null,
                      ]}
                    >
                      {topic.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          ) : null}

          <Text style={styles.filterLabel}>Difficulty</Text>
          <View style={styles.filterChoices}>
            {(['EASY', 'MEDIUM', 'HARD'] as const).map((value) => (
              <Pressable
                key={value}
                onPress={() =>
                  setDifficulty((current) =>
                    current === value ? undefined : value,
                  )
                }
                style={[
                  styles.filterChoice,
                  difficulty === value ? styles.filterChoiceActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.filterChoiceText,
                    difficulty === value
                      ? styles.filterChoiceTextActive
                      : null,
                  ]}
                >
                  {value}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.filterLabel}>Answer</Text>
          <View style={styles.filterChoices}>
            {(['ANSWERED', 'UNANSWERED'] as const).map((value) => (
              <Pressable
                key={value}
                onPress={() =>
                  setAnswerStatus((current) =>
                    current === value ? undefined : value,
                  )
                }
                style={[
                  styles.filterChoice,
                  answerStatus === value ? styles.filterChoiceActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.filterChoiceText,
                    answerStatus === value
                      ? styles.filterChoiceTextActive
                      : null,
                  ]}
                >
                  {value}
                </Text>
              </Pressable>
            ))}
          </View>

          <SecondaryButton
            label="Clear filters"
            onPress={() => {
              setTechnologyId(undefined)
              setTopicId(undefined)
              setDifficulty(undefined)
              setAnswerStatus(undefined)
            }}
          />
        </Card>
      ) : null}
      <Modal
        animationType="fade"
        transparent
        visible={tagModalQuestion !== null}
        onRequestClose={() => setTagModalQuestion(null)}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setTagModalQuestion(null)}
          style={styles.modalBackdrop}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => undefined}
            style={styles.tagModal}
          >
            <Text style={styles.tagModalTitle}>Select tags</Text>
            <View style={styles.tagModalChoices}>
              {(tagsQuery.data?.items ?? []).map((tag) => {
                const selected = selectedTagNames.includes(tag.name)
                return (
                  <Pressable
                    key={tag.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    onPress={() =>
                      setSelectedTagNames((current) =>
                        selected
                          ? current.filter((name) => name !== tag.name)
                          : [...current, tag.name],
                      )
                    }
                    style={[
                      styles.tagModalChoice,
                      selected ? styles.tagModalChoiceActive : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tagModalChoiceText,
                        selected ? styles.tagModalChoiceTextActive : null,
                      ]}
                    >
                      {tag.name}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
            <PrimaryButton
              label={tagMutation.isPending ? 'Saving...' : 'Save tags'}
              disabled={tagMutation.isPending || tagModalQuestion === null}
              onPress={() => {
                if (tagModalQuestion) {
                  tagMutation.mutate({
                    id: tagModalQuestion.id,
                    tagNames: selectedTagNames,
                  })
                }
              }}
            />
            <SecondaryButton
              label="Cancel"
              onPress={() => setTagModalQuestion(null)}
            />
          </Pressable>
        </Pressable>
      </Modal>
      {query.isLoading ? (
        <LoadingState label="Loading questions" />
      ) : query.error ? (
        <ErrorState
          message={
            query.error instanceof Error
              ? query.error.message
              : 'Could not load questions.'
          }
          onRetry={() => void query.refetch()}
        />
      ) : (
        <FlatList
          contentContainerStyle={styles.list}
          data={questionItems}
          keyExtractor={(item: QuestionListItem) => item.id}
          onEndReached={() => {
            if (query.hasNextPage && !query.isFetchingNextPage) {
              void query.fetchNextPage()
            }
          }}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={
            <Card>
              <Text style={styles.muted}>No questions found.</Text>
            </Card>
          }
          renderItem={({ item }: { item: QuestionListItem }) => (
            <SwipeableQuestionCard
              item={item}
              tagNames={item.tagIds.flatMap((tagId) => {
                const tagName = tagsById.get(tagId)
                return tagName ? [tagName] : []
              })}
              onOpen={() =>
                navigation.navigate('QuestionDetail', { id: item.id })
              }
              onComplete={() =>
                completionMutation.mutate({
                  id: item.id,
                  isCompleted: true,
                })
              }
              onOpenTags={() => {
                setSelectedTagNames(
                  item.tagIds.flatMap((tagId) => {
                    const tagName = tagsById.get(tagId)
                    return tagName ? [tagName] : []
                  }),
                )
                setTagModalQuestion(item)
              }}
            />
          )}
          ListFooterComponent={
            query.isFetchingNextPage ? (
              <LoadingState label="Loading more questions" />
            ) : undefined
          }
        />
      )}
    </Screen>
  )
}

const styles = StyleSheet.create({
  actions: { marginVertical: 12 },
  appTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  appTitle: {
    color: colors.text,
    fontSize: 25,
    fontWeight: '800',
  },
  profileButton: {
    alignItems: 'center',
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  profileIcon: {
    color: colors.text,
    fontSize: 20,
  },
  questionsTitleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  questionsTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
  },
  totalBadge: {
    backgroundColor: colors.primaryMuted,
    borderRadius: 18,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  searchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  searchInputWrap: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    height: 44,
  },
  searchIcon: {
    color: colors.textMuted,
    fontSize: 20,
    marginLeft: 12,
  },
  searchInput: {
    color: colors.text,
    flex: 1,
    fontSize: 14,
    paddingHorizontal: 8,
  },
  filterButton: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  filterButtonActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  filterButtonText: {
    color: colors.primary,
    fontSize: 22,
  },
  modalBackdrop: {
    backgroundColor: 'rgba(23,32,51,0.45)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  tagModal: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    gap: 12,
    padding: 16,
  },
  tagModalTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  tagModalChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagModalChoice: {
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tagModalChoiceActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  tagModalChoiceText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  tagModalChoiceTextActive: { color: colors.primary },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 12,
  },
  summaryRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginBottom: 8,
  },
  showingText: {
    color: colors.textMuted,
    flex: 1,
    fontSize: 13,
  },
  sortButton: {
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  sortText: {
    color: colors.textMuted,
    fontSize: 12,
  },
  addButton: {
    alignItems: 'center',
    backgroundColor: colors.primaryMuted,
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  addButtonText: {
    color: colors.primary,
    fontSize: 24,
    lineHeight: 26,
  },
  filtersCard: { gap: 10, marginBottom: 12 },
  filterLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  filterChoices: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChoice: {
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  filterChoiceActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  filterChoiceText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  filterChoiceTextActive: { color: colors.primary },
  categoryRow: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: 22,
    flexDirection: 'row',
    gap: 8,
    marginVertical: 10,
    padding: 4,
  },
  categoryButton: {
    borderRadius: 18,
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  categoryButtonActive: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  categoryText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  categoryTextActive: { color: colors.primary },
  list: { gap: 10, paddingBottom: 24 },
  swipeContainer: {
    overflow: 'hidden',
    borderRadius: 14,
  },
  swipeCard: {
    width: '100%',
  },
  leftSwipeAction: {
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 14,
    bottom: 0,
    justifyContent: 'center',
    position: 'absolute',
    right: 0,
    top: 0,
    width: 120,
  },
  rightSwipeAction: {
    alignItems: 'center',
    backgroundColor: colors.success,
    borderRadius: 14,
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    top: 0,
    width: 120,
  },
  swipeActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  questionCard: { gap: 8 },
  completedCard: {
    backgroundColor: colors.surfaceMuted,
  },
  cardTop: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
  },
  levelColumn: {
    alignItems: 'flex-end',
    gap: 8,
    maxWidth: 120,
  },
  cardTags: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  cardTag: {
    backgroundColor: colors.primaryMuted,
    borderRadius: 8,
    color: colors.primary,
    fontSize: 10,
    fontWeight: '700',
    overflow: 'hidden',
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  questionContent: { flex: 1, gap: 6 },
  titleRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
  },
  questionTitle: {
    color: colors.text,
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  completedTitle: {
    color: colors.textMuted,
  },
  badge: {
    backgroundColor: colors.primaryMuted,
    borderRadius: 8,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  muted: { color: colors.textMuted },
})
