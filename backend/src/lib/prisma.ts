import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'

dotenv.config({
  path: fileURLToPath(new URL('../../../.env', import.meta.url)),
})

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL não está definida.')
}

const adapter = new PrismaPg({
  connectionString,
})

export const prisma = new PrismaClient({
  adapter,
})
