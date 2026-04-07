type SessionReleaseHandler = () => Promise<void> | void

type ActiveIMSession = {
  ownerId: string
  scope: string
  release: SessionReleaseHandler
  updatedAt: number
}

let activeSession: ActiveIMSession | null = null
let operationQueue: Promise<void> = Promise.resolve()

// 跨分包 IM 交接必须串行，否则会出现前一个会话还没释放、后一个会话已经登录的竞态。
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const nextTask = operationQueue.then(task, task)
  operationQueue = nextTask.then(() => undefined, () => undefined)
  return nextTask
}

export function createIMSessionOwnerId(scope: string): string {
  return `${scope}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`
}

export function getActiveIMSession(): Omit<ActiveIMSession, 'release'> | null {
  if (!activeSession) {
    return null
  }

  const { ownerId, scope, updatedAt } = activeSession
  return { ownerId, scope, updatedAt }
}

export async function acquireExclusiveIMSession(session: {
  ownerId: string
  scope: string
  release: SessionReleaseHandler
}): Promise<void> {
  await enqueue(async () => {
    if (activeSession?.ownerId === session.ownerId) {
      activeSession = {
        ...session,
        updatedAt: Date.now(),
      }
      return
    }

    const previousSession = activeSession
    if (previousSession) {
      try {
        // 由前一个 owner 自己做清理，注册表只负责按顺序切换持有权。
        await previousSession.release()
      }
      catch (error) {
        console.warn('[IMSessionRegistry] Failed to release previous session', {
          ownerId: previousSession.ownerId,
          scope: previousSession.scope,
          error,
        })
      }
    }

    activeSession = {
      ...session,
      updatedAt: Date.now(),
    }
  })
}

export async function releaseExclusiveIMSession(ownerId: string): Promise<void> {
  await enqueue(async () => {
    if (activeSession?.ownerId === ownerId) {
      activeSession = null
    }
  })
}
