import mongoose from 'mongoose'

export async function connectToDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri)
  console.info('MongoDB connection established.')
}

export async function disconnectFromDatabase(): Promise<void> {
  await mongoose.disconnect()
  console.info('MongoDB connection closed.')
}
