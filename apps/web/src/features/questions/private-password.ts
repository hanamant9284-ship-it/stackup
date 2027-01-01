const PRIVATE_PASSWORD_KEY = 'developer-prep-private-password'

export function getPrivatePassword(): string {
  return window.sessionStorage.getItem(PRIVATE_PASSWORD_KEY) ?? ''
}

export function setPrivatePassword(password: string): void {
  window.sessionStorage.setItem(PRIVATE_PASSWORD_KEY, password)
}

export function clearPrivatePassword(): void {
  window.sessionStorage.removeItem(PRIVATE_PASSWORD_KEY)
}
