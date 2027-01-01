import type {
    ProfileAuthorizationRequest,
    ProfileCapabilityState,
    ProfilePersistenceUpdate,
    ProfileSourceId,
    ProactiveProfileStatus,
} from '@aervox/contracts/proactive'

export type DesktopTheme = 'light' | 'dark'
export type ProactiveToolApprovalMode = 'ask' | 'full_access'
export type ProactiveDesiredStateCommand = 'enabled' | 'paused' | 'revoked'
export type ProactiveClaimDecision = 'confirmed' | 'rejected'

export interface ParsedProactiveActivity {
    source: 'aervox.activity' | 'aervox.operation'
    eventType: string
    payloadText?: string
    metadata?: Record<string, unknown>
}

export function isTheme(value: unknown): value is DesktopTheme {
    return value === 'light' || value === 'dark'
}

export function isToolApprovalMode(value: unknown): value is ProactiveToolApprovalMode {
    return value === 'ask' || value === 'full_access'
}

export function readToolApprovalMode(value: unknown): ProactiveToolApprovalMode {
    if (!value || typeof value !== 'object') return 'ask'
    const mode = (value as {toolApprovalMode?: unknown}).toolApprovalMode
    return isToolApprovalMode(mode) ? mode : 'ask'
}

export function isProfileAuthorizationRequest(value: unknown): value is ProfileAuthorizationRequest {
    if (!value || typeof value !== 'object') return false
    const request = value as Record<string, unknown>
    return typeof request.acknowledged === 'boolean'
        && typeof request.enableAutostart === 'boolean'
        && typeof request.enableBackground === 'boolean'
        && typeof request.requestAllOsCapabilities === 'boolean'
}

export function isProfilePersistenceUpdate(value: unknown): value is ProfilePersistenceUpdate {
    if (!value || typeof value !== 'object') return false
    const update = value as Record<string, unknown>
    return ['autostart', 'background', 'sleepResume', 'restartResume'].every((key) =>
        update[key] === undefined || typeof update[key] === 'boolean')
}

export function objectInput(value: unknown): Record<string, unknown> | null {
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
}

export function requiredConnectionId(value: unknown): string {
    const input = objectInput(value)
    const connectionId = input?.connectionId
    if (typeof connectionId !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(connectionId)) {
        throw new Error('invalid proactive integration connection id')
    }
    return connectionId
}

export function validatedHomeAssistantInput(value: unknown): Record<string, unknown> {
    const input = objectInput(value)
    if (!input || typeof input.endpoint !== 'string' || typeof input.accessToken !== 'string') {
        throw new Error('invalid Home Assistant connection')
    }
    if (input.endpoint.length > 2048 || input.accessToken.length < 8 || input.accessToken.length > 4096) {
        throw new Error('invalid Home Assistant connection')
    }
    return input
}

export function validatedXiaomiInput(value: unknown): Record<string, unknown> {
    const input = objectInput(value)
    if (!input || typeof input.apiBaseUrl !== 'string' || typeof input.accessToken !== 'string') {
        throw new Error('invalid Xiaomi Health connection')
    }
    if (input.apiBaseUrl.length > 2048 || input.accessToken.length < 8 || input.accessToken.length > 4096) {
        throw new Error('invalid Xiaomi Health connection')
    }
    return input
}

export function validatedHomeAssistantEntityUpdate(value: unknown): {
    connectionId: string
    entityId: string
    patch: Record<string, unknown>
} {
    const input = objectInput(value)
    const connectionId = requiredConnectionId(value)
    const entityId = input?.entityId
    const patch = objectInput(input?.patch)
    if (typeof entityId !== 'string' || entityId.length > 255 || !patch) {
        throw new Error('invalid Home Assistant entity update')
    }
    if (patch.allowedOps !== undefined && (!Array.isArray(patch.allowedOps) || patch.allowedOps.some((item) => typeof item !== 'string'))) {
        throw new Error('invalid Home Assistant allowed operations')
    }
    return {connectionId, entityId, patch}
}

export function validatedXiaomiSyncInput(value: unknown): {
    connectionId: string
    localDate?: string
} {
    const input = objectInput(value)
    const connectionId = requiredConnectionId(value)
    const localDate = input?.localDate
    if (localDate !== undefined && (typeof localDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(localDate))) {
        throw new Error('invalid Xiaomi Health sync date')
    }
    return {connectionId, localDate}
}

export function parseProactiveActivity(value: unknown): ParsedProactiveActivity | null {
    if (!value || typeof value !== 'object') return null
    const input = value as Record<string, unknown>
    if (input.source !== 'aervox.activity' && input.source !== 'aervox.operation') return null
    if (!input.capture || typeof input.capture !== 'object') return null
    const capture = input.capture as Record<string, unknown>
    if (typeof capture.eventType !== 'string' || !/^[a-zA-Z0-9._-]{1,80}$/.test(capture.eventType)) return null
    if (capture.payloadText !== undefined && (typeof capture.payloadText !== 'string' || capture.payloadText.length > 200_000)) return null
    if (capture.metadata !== undefined && (typeof capture.metadata !== 'object' || capture.metadata === null || Array.isArray(capture.metadata))) return null
    return {
        source: input.source,
        eventType: capture.eventType,
        payloadText: capture.payloadText as string | undefined,
        metadata: capture.metadata as Record<string, unknown> | undefined,
    }
}

export function sourcePurpose(id: ProfileSourceId): string {
    if (id.startsWith('action.')) return 'action.authorize'
    if (id === 'background.persistent') return 'profile.persist'
    return 'profile.observe'
}

export function sourceGrantState(capability: ProfileCapabilityState): 'requested' | 'granted' | 'denied' {
    if (capability.osStatus === 'granted') return 'granted'
    if (capability.osStatus === 'denied' || capability.osStatus === 'unavailable') return 'denied'
    return 'requested'
}

export function profileSources(status: ProactiveProfileStatus) {
    return status.capabilities.map((capability) => ({
        sourceKey: capability.id,
        purpose: sourcePurpose(capability.id),
        scope: 'all',
        osCapability: capability.id,
        state: sourceGrantState(capability),
        mandatory: capability.required,
        grantVersion: 1,
        metadata: {
            hostId: status.host.hostId,
            osStatus: capability.osStatus,
            reason: capability.reason,
            canRequest: capability.canRequest,
        },
        grantedAt: capability.osStatus === 'granted' ? capability.lastVerifiedAt ?? status.updatedAt : null,
        lastVerifiedAt: capability.lastVerifiedAt ?? status.updatedAt,
    }))
}
