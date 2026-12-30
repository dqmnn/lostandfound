import { auth } from '../src/config/rules.ts'

// The real cost makes hashing slow on purpose. rules.test.ts checks that the app itself keeps it.
auth.bcryptCost = 4
