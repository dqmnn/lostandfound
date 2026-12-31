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

/**
 * The address of a database in it. Writes do not wait for the disk, as the data is thrown away:
 * the demo seed alone would wait over 200 times, which is half a minute on a slow disk.
 */
export function temporaryUri(replSet: MongoMemoryReplSet, database?: string): string {
  const uri = new URL(replSet.getUri(database))
  uri.searchParams.set('w', '1')
  uri.searchParams.set('journal', 'false')
  return uri.href
}
