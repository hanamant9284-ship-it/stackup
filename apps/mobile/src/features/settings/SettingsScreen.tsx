import { useEffect, useState } from 'react'
import { Alert, Text, StyleSheet } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useQueryClient } from '@tanstack/react-query'
import {
  Card,
  Field,
  Heading,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from '../../components/ui'
import {
  getApiBaseUrl,
  loadApiBaseUrl,
  setApiBaseUrl,
} from '../../api/config'
import { createQuestion } from '../../api/questions'
import { colors } from '../../theme/colors'
import { MongoObjectIdSchema } from '@developer-prep/shared'

export function SettingsScreen() {
  const [url, setUrl] = useState(getApiBaseUrl())
  const [saving, setSaving] = useState(false)
  const [importing, setImporting] = useState(false)
  const queryClient = useQueryClient()

  useEffect(() => {
    void loadApiBaseUrl().then(setUrl)
  }, [])

  const saveUrl = async () => {
    setSaving(true)
    try {
      await setApiBaseUrl(url)
      await queryClient.invalidateQueries()
      Alert.alert('Backend updated', 'The app will use the new API URL.')
    } catch (error) {
      Alert.alert(
        'Could not update URL',
        error instanceof Error ? error.message : 'Unknown error',
      )
    } finally {
      setSaving(false)
    }
  }

  const importJson = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    })
    if (result.canceled || !result.assets[0]) return
    setImporting(true)
    try {
      const response = await fetch(result.assets[0].uri)
      const payload: unknown = await response.json()
      if (!Array.isArray(payload)) {
        throw new Error('The JSON file must contain an array of questions.')
      }
      let imported = 0
      for (const item of payload) {
        if (
          typeof item !== 'object' ||
          item === null ||
          !('title' in item) ||
          !('technologyId' in item) ||
          !('topicId' in item)
        ) {
          continue
        }
        const record = item as Record<string, unknown>
        await createQuestion({
          title: String(record.title),
          technologyId: MongoObjectIdSchema.parse(String(record.technologyId)),
          topicId: MongoObjectIdSchema.parse(String(record.topicId)),
          difficulty:
            record.difficulty === 'EASY' ||
            record.difficulty === 'HARD'
              ? record.difficulty
              : 'MEDIUM',
          tagNames: Array.isArray(record.tagNames)
            ? record.tagNames.map(String)
            : [],
          answer:
            typeof record.answer === 'object' && record.answer !== null
              ? {
                  content:
                    'content' in record.answer
                      ? String(record.answer.content)
                      : '',
                  format: 'MARKDOWN',
                }
              : undefined,
        })
        imported += 1
      }
      await queryClient.invalidateQueries({ queryKey: ['questions'] })
      Alert.alert('Import complete', `${imported} questions imported.`)
    } catch (error) {
      Alert.alert(
        'Could not import',
        error instanceof Error ? error.message : 'Unknown error',
      )
    } finally {
      setImporting(false)
    }
  }

  return (
    <Screen scroll>
      <Heading
        title="Settings"
        subtitle="Configure the API and import question data."
      />
      <Card>
        <Field
          label="Backend API base URL"
          value={url}
          onChangeText={setUrl}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://api.example.com/api/v1"
        />
        <Text style={styles.help}>
          Include /api/v1. This can be changed on the device.
        </Text>
        <PrimaryButton
          label={saving ? 'Saving...' : 'Save backend URL'}
          disabled={saving}
          onPress={() => void saveUrl()}
        />
      </Card>
      <Card>
        <Text style={styles.cardTitle}>Import</Text>
        <Text style={styles.help}>
          Import questions from a JSON array. Technology and topic IDs must
          already exist.
        </Text>
        <SecondaryButton
          label={importing ? 'Importing...' : 'Choose JSON file'}
          disabled={importing}
          onPress={() => void importJson()}
        />
      </Card>
    </Screen>
  )
}

const styles = StyleSheet.create({
  help: { color: colors.textMuted, lineHeight: 20, marginVertical: 10 },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
})
