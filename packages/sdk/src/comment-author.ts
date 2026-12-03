export const FORMER_MEMBER_LABEL = 'Former member'

/** Select the surviving owning principal. Display identity is resolved separately below. */
export function commentAuthor<T>(
  message: { authorUserId: string | null; authorApiKeyId: string | null },
  readers: { user: (id: string) => T; apiKey: (id: string) => T; formerMember: () => T },
): T {
  if (message.authorUserId) return readers.user(message.authorUserId)
  if (message.authorApiKeyId) return readers.apiKey(message.authorApiKeyId)
  return readers.formerMember()
}

/** Reported client metadata is display-only, bounded before transport and persistence. */
export function cleanCommentClientName(value: string | null | undefined): string | null {
  const clean = value?.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\ud800-\udfff]/gu, '').trim()
  return clean ? Array.from(clean).slice(0, 128).join('') : null
}

export interface CommentIdentitySource {
  authorUserId: string | null
  authorApiKeyId: string | null
  writtenByAgent?: 'connector' | 'in_app' | null
  authorClientName?: string | null
  authorChannel?: 'mcp' | 'cli' | 'api' | null
  authorConnection?: 'oauth' | 'api_key' | 'in_app' | null
}

export interface CommentIdentity {
  name: string
  photoUrl: string | null
  agent: boolean
  brandKey: string | null
  /** Full display attribution for tooltips, without transport or credential labels. */
  tooltipLabel: string
  participantKey: string
}

/** Display identity never changes the principal used for permissions or notification recipients. */
export function resolveCommentIdentity(
  message: CommentIdentitySource,
  readers: {
    user: (id: string) => { name: string; photoUrl: string | null } | undefined
    keyCreator: (id: string) => { id: string; name: string | null } | undefined
    brand: (name: string | null) => { key: string; name: string } | null
  },
): CommentIdentity {
  const person = message.authorUserId ? readers.user(message.authorUserId) : undefined
  const agent = !!message.writtenByAgent || !!message.authorApiKeyId || !!message.authorConnection
  if (!agent) return {
    name: person?.name ?? FORMER_MEMBER_LABEL, photoUrl: person?.photoUrl ?? null,
    agent: false, brandKey: null, tooltipLabel: person?.name ?? FORMER_MEMBER_LABEL,
    participantKey: message.authorUserId ?? 'former-member',
  }
  const inApp = message.writtenByAgent === 'in_app' || message.authorConnection === 'in_app'
  const product = inApp ? null : readers.brand(cleanCommentClientName(message.authorClientName))
  const name = inApp ? 'ContentHero' : product?.name ?? 'AI agent'
  const brandKey = inApp ? 'contenthero' : product?.key ?? null
  const creator = message.authorApiKeyId ? readers.keyCreator(message.authorApiKeyId) : undefined
  const byKey = message.authorConnection === 'api_key' || !!message.authorApiKeyId
  const owner = byKey ? creator?.id ?? message.authorApiKeyId ?? 'deleted-key' : message.authorUserId ?? 'deleted-user'
  const personName = byKey ? creator?.name : person?.name
  return {
    name, photoUrl: null, agent: true, brandKey,
    tooltipLabel: !inApp && personName ? `${name} via ${personName}` : name,
    participantKey: `agent:${brandKey ?? 'unknown'}:${owner}`,
  }
}
