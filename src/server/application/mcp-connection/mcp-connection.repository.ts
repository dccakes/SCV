import type { PrismaClient } from '@prisma/client'

export class McpConnectionRepository {
  constructor(private db: PrismaClient) {}

  async findWeddingsForUser(userId: string) {
    return this.db.wedding.findMany({
      where: { organization: { members: { some: { userId } } } },
      orderBy: { createdAt: 'asc' },
      select: {
        organizationId: true,
        brideFirstName: true,
        groomFirstName: true,
        nameOrder: true,
      },
    })
  }

  async findClient(clientId: string) {
    return this.db.oauthClient.findUnique({
      where: { clientId },
      select: { name: true },
    })
  }
}
