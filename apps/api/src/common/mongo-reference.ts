import mongoose from 'mongoose'
import type { MongoObjectId } from '@developer-prep/shared'

export async function hasMongoReference(
  collectionName: string,
  fieldName: string,
  referencedId: MongoObjectId,
): Promise<boolean> {
  const database = mongoose.connection.db
  if (!database) {
    throw new Error('Cannot check references before MongoDB connects.')
  }

  const document = await database
    .collection(collectionName)
    .findOne(
      { [fieldName]: new mongoose.Types.ObjectId(referencedId) },
      { projection: { _id: 1 } },
    )
  return document !== null
}
