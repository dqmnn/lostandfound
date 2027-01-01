import { once } from 'node:events'
import { rm } from 'node:fs/promises'
import type { TestProject } from 'vitest/node'
import { startReplSet, temporaryUri } from '../scripts/replSet.ts'

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUri: string
  }
}

/** One replica set for the whole run. Each test file takes its own database from it. */
export default async function setup(project: TestProject) {
  const replSet = await startReplSet()
  project.provide('mongoUri', temporaryUri(replSet))
  const servers = replSet.servers.map((server) => server.instanceInfo!)
  return async () => {
    // A normal stop first saves every database, which takes over ten seconds, only to delete them.
    for (const { instance, dbPath } of servers) {
      const mongod = instance.mongodProcess
      // The library lets Node end while it runs, which would be before its folder is deleted.
      mongod?.ref()
      if (mongod?.kill()) await once(mongod, 'exit')
      await rm(dbPath, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    }
    await replSet.stop({ doCleanup: false })
  }
}
