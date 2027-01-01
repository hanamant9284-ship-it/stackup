export type QuestionsStackParamList = {
  QuestionList: undefined
  QuestionDetail: { id: string }
  QuestionForm: { id?: string }
}

export type PracticeStackParamList = {
  PracticeSetup: undefined
  PracticeSession: { id: string }
  PracticeSummary: { id: string }
  Flashcards: undefined
}

export type PrivateStackParamList = {
  PrivateList: undefined
  PrivateDetail: { id: string }
}

export type RootTabParamList = {
  Questions: undefined
  Practice: undefined
  Resources: undefined
  Private: undefined
  Settings: undefined
}
