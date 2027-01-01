import AsyncStorage from '@react-native-async-storage/async-storage'

const API_BASE_URL_KEY = 'developer-prep-api-base-url'
const DEFAULT_API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ??
  'https://hush-wagon-daily.ngrok-free.dev/api/v1'

let apiBaseUrl = DEFAULT_API_BASE_URL

export function getApiBaseUrl(): string {
  return apiBaseUrl
}

export async function loadApiBaseUrl(): Promise<string> {
  const stored = await AsyncStorage.getItem(API_BASE_URL_KEY)
  apiBaseUrl = (stored?.trim() || DEFAULT_API_BASE_URL).replace(/\/+$/, '')
  return apiBaseUrl
}

export async function setApiBaseUrl(value: string): Promise<string> {
  let normalized = value.trim().replace(/\/+$/, '')
  if (!/^https?:\/\//i.test(normalized)) {
    throw new Error('Enter a complete URL starting with http:// or https://.')
  }
  if (!normalized.endsWith('/api/v1')) {
    normalized = `${normalized}/api/v1`
  }
  apiBaseUrl = normalized
  await AsyncStorage.setItem(API_BASE_URL_KEY, normalized)
  return normalized
}
