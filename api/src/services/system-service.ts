type SystemStats = {
  statusRows: Array<{ status: string; _count: { _all: number } }>
  categoryRows: Array<{ category: string | null; _count: { _all: number } }>
  priorityRows: Array<{ priority: string | null; _count: { _all: number } }>
}

export interface SystemRepository {
  isDatabaseAvailable(): Promise<void>
  stats(): Promise<SystemStats>
}

export class SystemService {
  constructor(private repository: SystemRepository) {}

  async isDatabaseAvailable() {
    return this.repository.isDatabaseAvailable()
  }

  async stats() {
    const { statusRows, categoryRows, priorityRows } = await this.repository.stats()
    const byStatus: Record<string, number> = { open: 0, in_progress: 0, resolved: 0 }
    for (const row of statusRows) byStatus[row.status] = row._count._all

    const byCategory: Record<string, number> = { billing: 0, technical: 0, account: 0, other: 0, untriaged: 0 }
    for (const row of categoryRows) byCategory[row.category || 'untriaged'] = row._count._all

    const byPriority: Record<string, number> = { low: 0, medium: 0, high: 0, urgent: 0, untriaged: 0 }
    for (const row of priorityRows) byPriority[row.priority || 'untriaged'] = row._count._all
    return { byStatus, byCategory, byPriority }
  }
}
