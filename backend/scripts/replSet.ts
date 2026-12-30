import { MongoMemoryReplSet } from 'mongodb-memory-server'

/**
 * A temporary one-member replica set on 127.0.0.1, for the demo and the tests.
 * The MongoDB version is set in package.json, so run from the backend folder.
 */
export function startReplSet(): Promise<MongoMemoryReplSet> {
  return MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger', ip: '127.0.0.1' },
  })
}
