import { prisma } from './prisma'

export const systemRepository = {
  async isDatabaseAvailable() {
    await prisma.$queryRaw`SELECT 1`
  },
  async stats() {
    const [statusRows, categoryRows, priorityRows] = await Promise.all([
      prisma.ticket.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.ticket.groupBy({ by: ['category'], _count: { _all: true } }),
      prisma.ticket.groupBy({ by: ['priority'], _count: { _all: true } }),
    ])
    return { statusRows, categoryRows, priorityRows }
  },
}
