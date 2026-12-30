import type { TestProject } from 'vitest/node'
import { startReplSet } from '../scripts/replSet.ts'

declare module 'vitest' {
  export interface ProvidedContext {
    mongoUri: string
  }
}

/** One replica set for the whole run. Each test file takes its own database from it. */
export default async function setup(project: TestProject) {
  const replSet = await startReplSet()
  project.provide('mongoUri', replSet.getUri())
  return async () => {
    await replSet.stop()
  }
}
