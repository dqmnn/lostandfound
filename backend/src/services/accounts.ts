import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { auth } from '../config/rules.ts'
import { AppError } from '../errors.ts'
import { User, type UserDoc } from '../models/User.ts'
import type { Role } from '../models/statuses.ts'
import { publicUser } from '../serializers.ts'

export const hashPassword = (password: string) => bcrypt.hash(password, auth.bcryptCost)

function session(user: UserDoc, secret: string) {
  const token = jwt.sign({}, secret, {
    algorithm: 'HS256',
    subject: user.id,
    expiresIn: `${auth.tokenDays}d`,
  })
  return { token, user: publicUser(user) }
}

export function isDuplicateKey(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 11000
}

export async function register(
  details: { name: string; email: string; password: string; phone?: string | undefined },
  { secret, demo }: { secret: string; demo: boolean },
) {
  const { name, email, password, phone } = details
  try {
    const passwordHash = await hashPassword(password)
    const user = await User.create({ name, email, phone, passwordHash, contactHidden: demo })
    return session(user, secret)
  } catch (error) {
    if (isDuplicateKey(error)) throw new AppError(409, 'EMAIL_TAKEN')
    throw error
  }
}

let unknownEmailHash: Promise<string> | undefined

export async function login(email: string, password: string, secret: string) {
  const user = await User.findOne({ email })
  // An unknown email takes as long as a wrong password, so timing does not tell them apart.
  unknownEmailHash ??= hashPassword('no account has this password')
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await unknownEmailHash))
  if (!user || !matches) throw new AppError(401, 'BAD_CREDENTIALS')
  if (user.banned) throw new AppError(403, 'BANNED')
  return session(user, secret)
}

export async function demoSignIn(role: Role, secret: string) {
  const user = await User.findOne({ demo: true, role })
  if (!user) throw new AppError(404, 'NOT_FOUND')
  if (user.banned) throw new AppError(403, 'BANNED')
  return session(user, secret)
}
