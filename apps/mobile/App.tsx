import { StatusBar } from 'expo-status-bar'
import { NavigationContainer } from '@react-navigation/native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Text } from 'react-native'
import type {
  PracticeStackParamList,
  PrivateStackParamList,
  QuestionsStackParamList,
  RootTabParamList,
} from './src/navigation/types'
import { QuestionsScreen } from './src/features/questions/QuestionsScreen'
import { QuestionDetailScreen } from './src/features/questions/QuestionDetailScreen'
import { QuestionFormScreen } from './src/features/questions/QuestionFormScreen'
import {
  FlashcardsScreen,
  PracticeSessionScreen,
  PracticeSetupScreen,
  PracticeSummaryScreen,
} from './src/features/practice/PracticeScreens'
import { ResourcesScreen } from './src/features/resources/ResourcesScreen'
import {
  PrivateDetailScreen,
  PrivateListScreen,
} from './src/features/private/PrivateScreen'
import { SettingsScreen } from './src/features/settings/SettingsScreen'
import { colors } from './src/theme/colors'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
})

const Tab = createBottomTabNavigator<RootTabParamList>()
const QuestionsStack =
  createNativeStackNavigator<QuestionsStackParamList>()
const PracticeStack =
  createNativeStackNavigator<PracticeStackParamList>()
const PrivateStack =
  createNativeStackNavigator<PrivateStackParamList>()

function QuestionsNavigator() {
  return (
    <QuestionsStack.Navigator
      screenOptions={{ headerShown: false }}
    >
      <QuestionsStack.Screen
        name="QuestionList"
        component={QuestionsScreen}
        options={{ title: 'Developer Prep' }}
      />
      <QuestionsStack.Screen
        name="QuestionDetail"
        component={QuestionDetailScreen}
        options={{ title: 'Question' }}
      />
      <QuestionsStack.Screen
        name="QuestionForm"
        component={QuestionFormScreen}
        options={{ title: 'Question editor' }}
      />
    </QuestionsStack.Navigator>
  )
}

function PracticeNavigator() {
  return (
    <PracticeStack.Navigator
      screenOptions={{ headerShown: false }}
    >
      <PracticeStack.Screen
        name="PracticeSetup"
        component={PracticeSetupScreen}
        options={{ title: 'Practice' }}
      />
      <PracticeStack.Screen
        name="PracticeSession"
        component={PracticeSessionScreen}
        options={{ title: 'Practice session' }}
      />
      <PracticeStack.Screen
        name="PracticeSummary"
        component={PracticeSummaryScreen}
        options={{ title: 'Summary' }}
      />
      <PracticeStack.Screen
        name="Flashcards"
        component={FlashcardsScreen}
        options={{ title: 'Flashcards' }}
      />
    </PracticeStack.Navigator>
  )
}

function PrivateNavigator() {
  return (
    <PrivateStack.Navigator
      screenOptions={{ headerShown: false }}
    >
      <PrivateStack.Screen
        name="PrivateList"
        component={PrivateListScreen}
        options={{ title: 'Private' }}
      />
      <PrivateStack.Screen
        name="PrivateDetail"
        component={PrivateDetailScreen}
        options={{ title: 'Private question' }}
      />
    </PrivateStack.Navigator>
  )
}

function TabLabel({ label, focused }: { label: string; focused: boolean }) {
  return (
    <Text
      style={{
        color: focused ? colors.primary : colors.textMuted,
        fontSize: 12,
        fontWeight: focused ? '800' : '600',
      }}
    >
      {label}
    </Text>
  )
}

function TabIcon({
  symbol,
  focused,
}: {
  symbol: string
  focused: boolean
}) {
  return (
    <Text
      style={{
        color: focused ? colors.primary : colors.textMuted,
        fontSize: 20,
        lineHeight: 22,
        textAlign: 'center',
      }}
    >
      {symbol}
    </Text>
  )
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer>
          <StatusBar style="dark" />
          <Tab.Navigator
            screenOptions={{
              headerShown: false,
              tabBarActiveTintColor: colors.primary,
              tabBarInactiveTintColor: colors.textMuted,
              tabBarStyle: {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
              },
            }}
          >
            <Tab.Screen
              name="Questions"
              component={QuestionsNavigator}
              options={{
                tabBarIcon: ({ focused }) =>
                  TabIcon({ symbol: '▤', focused }),
                tabBarLabel: ({ focused }) =>
                  TabLabel({ label: 'Questions', focused }),
              }}
            />
            <Tab.Screen
              name="Practice"
              component={PracticeNavigator}
              options={{
                tabBarIcon: ({ focused }) =>
                  TabIcon({ symbol: '◉', focused }),
                tabBarLabel: ({ focused }) =>
                  TabLabel({ label: 'Practice', focused }),
              }}
            />
            <Tab.Screen
              name="Resources"
              component={ResourcesScreen}
              options={{
                tabBarIcon: ({ focused }) =>
                  TabIcon({ symbol: '▥', focused }),
                tabBarLabel: ({ focused }) =>
                  TabLabel({ label: 'Resources', focused }),
              }}
            />
            <Tab.Screen
              name="Private"
              component={PrivateNavigator}
              options={{
                tabBarIcon: ({ focused }) =>
                  TabIcon({ symbol: '▣', focused }),
                tabBarLabel: ({ focused }) =>
                  TabLabel({ label: 'Private', focused }),
              }}
            />
            <Tab.Screen
              name="Settings"
              component={SettingsScreen}
              options={{
                tabBarIcon: ({ focused }) =>
                  TabIcon({ symbol: '⚙', focused }),
                tabBarLabel: ({ focused }) =>
                  TabLabel({ label: 'Settings', focused }),
              }}
            />
          </Tab.Navigator>
        </NavigationContainer>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
