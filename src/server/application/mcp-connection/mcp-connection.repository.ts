import type { PrismaClient } from '@prisma/client'

export class McpConnectionRepository {
  constructor(private db: PrismaClient) {}

  async findClient(clientId: string) {
    return this.db.oauthClient.findUnique({
      where: { clientId },
      select: { name: true },
    })
  }
}
