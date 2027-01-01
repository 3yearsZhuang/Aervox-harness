import type {ProfileCapabilityState, ProactiveProfileStatus} from '@aervox/contracts/proactive'
import {describe, expect, it} from 'vitest'
import {
    isProfileAuthorizationRequest,
    isProfilePersistenceUpdate,
    isTheme,
    isToolApprovalMode,
    parseProactiveActivity,
    profileSources,
    readToolApprovalMode,
    requiredConnectionId,
    sourceGrantState,
    sourcePurpose,
    validatedHomeAssistantEntityUpdate,
    validatedHomeAssistantInput,
    validatedXiaomiInput,
    validatedXiaomiSyncInput,
} from '../src/main/proactive-validators'

describe('proactive theme and mode validators', () => {
    it('accepts only light/dark themes and ask/full_access tool modes', () => {
        expect(isTheme('light')).toBe(true)
        expect(isTheme('dark')).toBe(true)
        expect(isTheme('system')).toBe(false)
        expect(isTheme(null)).toBe(false)

        expect(isToolApprovalMode('ask')).toBe(true)
        expect(isToolApprovalMode('full_access')).toBe(true)
        expect(isToolApprovalMode('auto')).toBe(false)

        expect(readToolApprovalMode({toolApprovalMode: 'full_access'})).toBe('full_access')
        expect(readToolApprovalMode({toolApprovalMode: 'invalid'})).toBe('ask')
        expect(readToolApprovalMode(null)).toBe('ask')
        expect(readToolApprovalMode(undefined)).toBe('ask')
    })
})

describe('proactive authorization and persistence validators', () => {
    it('validates complete boolean authorization payloads', () => {
        const valid = {
            acknowledged: true,
            enableAutostart: false,
            enableBackground: true,
            requestAllOsCapabilities: false,
        }
        expect(isProfileAuthorizationRequest(valid)).toBe(true)
        expect(isProfileAuthorizationRequest({...valid, enableBackground: 'yes'})).toBe(false)
        expect(isProfileAuthorizationRequest(null)).toBe(false)
    })

    it('validates partial boolean persistence updates', () => {
        expect(isProfilePersistenceUpdate({})).toBe(true)
        expect(isProfilePersistenceUpdate({autostart: true, restartResume: false})).toBe(true)
        expect(isProfilePersistenceUpdate({sleepResume: 1})).toBe(false)
        expect(isProfilePersistenceUpdate('invalid')).toBe(false)
    })
})

describe('proactive integration payload validators', () => {
    it('validates integration connection ids', () => {
        expect(requiredConnectionId({connectionId: 'ha_home-01'})).toBe('ha_home-01')
        expect(() => requiredConnectionId({connectionId: ''})).toThrow('invalid proactive integration connection id')
        expect(() => requiredConnectionId({connectionId: '../escape'})).toThrow('invalid proactive integration connection id')
        expect(() => requiredConnectionId({connectionId: 'a'.repeat(129)})).toThrow('invalid proactive integration connection id')
        expect(() => requiredConnectionId(null)).toThrow('invalid proactive integration connection id')
    })

    it('validates Home Assistant connection and entity updates', () => {
        const valid = {endpoint: 'http://127.0.0.1:8123', accessToken: '12345678'}
        expect(validatedHomeAssistantInput(valid)).toEqual(valid)
        expect(() => validatedHomeAssistantInput({endpoint: 'http://127.0.0.1:8123', accessToken: 'short'})).toThrow('invalid Home Assistant connection')
        expect(() => validatedHomeAssistantInput({endpoint: 'x'.repeat(2049), accessToken: '12345678'})).toThrow('invalid Home Assistant connection')
        expect(() => validatedHomeAssistantInput([])).toThrow('invalid Home Assistant connection')

        expect(validatedHomeAssistantEntityUpdate({
            connectionId: 'conn_1',
            entityId: 'light.desk',
            patch: {enabled: true, allowedOps: ['turn_on', 'turn_off']},
        })).toEqual({
            connectionId: 'conn_1',
            entityId: 'light.desk',
            patch: {enabled: true, allowedOps: ['turn_on', 'turn_off']},
        })
        expect(() => validatedHomeAssistantEntityUpdate({
            connectionId: 'conn_1',
            entityId: 'x'.repeat(256),
            patch: {},
        })).toThrow('invalid Home Assistant entity update')
        expect(() => validatedHomeAssistantEntityUpdate({
            connectionId: 'conn_1',
            entityId: 'light.desk',
            patch: null,
        })).toThrow('invalid Home Assistant entity update')
        expect(() => validatedHomeAssistantEntityUpdate({
            connectionId: 'conn_1',
            entityId: 'light.desk',
            patch: {allowedOps: ['turn_on', 42]},
        })).toThrow('invalid Home Assistant allowed operations')
    })

    it('validates Xiaomi Health connection and sync payloads', () => {
        const valid = {apiBaseUrl: 'https://health.example.test', accessToken: '12345678'}
        expect(validatedXiaomiInput(valid)).toEqual(valid)
        expect(() => validatedXiaomiInput({apiBaseUrl: 'https://health.example.test', accessToken: 'short'})).toThrow('invalid Xiaomi Health connection')
        expect(() => validatedXiaomiInput({apiBaseUrl: 'https://health.example.test', accessToken: 'a'.repeat(4097)})).toThrow('invalid Xiaomi Health connection')

        expect(validatedXiaomiSyncInput({connectionId: 'mi_1'})).toEqual({connectionId: 'mi_1', localDate: undefined})
        expect(validatedXiaomiSyncInput({connectionId: 'mi_1', localDate: '2027-01-02'})).toEqual({connectionId: 'mi_1', localDate: '2027-01-02'})
        expect(() => validatedXiaomiSyncInput({connectionId: 'mi_1', localDate: '2027/01/02'})).toThrow('invalid Xiaomi Health sync date')
    })

    it('parses proactive activity captures and rejects malformed shapes', () => {
        expect(parseProactiveActivity({
            source: 'aervox.activity',
            capture: {
                eventType: 'panel.opened_v1',
                payloadText: 'opened focus panel',
                metadata: {surface: 'focus'},
            },
        })).toEqual({
            source: 'aervox.activity',
            eventType: 'panel.opened_v1',
            payloadText: 'opened focus panel',
            metadata: {surface: 'focus'},
        })
        expect(parseProactiveActivity({source: 'other', capture: {eventType: 'ok'}})).toBeNull()
        expect(parseProactiveActivity({source: 'aervox.operation', capture: {eventType: 'bad event!'}})).toBeNull()
        expect(parseProactiveActivity({source: 'aervox.activity', capture: {eventType: 'ok', payloadText: 'x'.repeat(200_001)}})).toBeNull()
        expect(parseProactiveActivity({source: 'aervox.activity', capture: {eventType: 'ok', metadata: []}})).toBeNull()
    })
})

describe('proactive source mapping helpers', () => {
    it('maps source ids to purpose and capability states to grant states', () => {
        expect(sourcePurpose('background.persistent')).toBe('profile.persist')
        expect(sourcePurpose('device.clipboard')).toBe('profile.observe')
        expect(sourcePurpose('action.browser_control' as never)).toBe('action.authorize')

        expect(sourceGrantState({osStatus: 'granted'} as ProfileCapabilityState)).toBe('granted')
        expect(sourceGrantState({osStatus: 'denied'} as ProfileCapabilityState)).toBe('denied')
        expect(sourceGrantState({osStatus: 'unavailable'} as ProfileCapabilityState)).toBe('denied')
        expect(sourceGrantState({osStatus: 'not-determined'} as ProfileCapabilityState)).toBe('requested')
    })

    it('maps profile status capabilities into server source grants', () => {
        const status = {
            updatedAt: '2027-01-02T00:00:00.000Z',
            host: {hostId: 'host-1'},
            capabilities: [
                {
                    id: 'device.clipboard',
                    osStatus: 'granted',
                    required: false,
                    reason: 'ready',
                    canRequest: false,
                    lastVerifiedAt: '2027-01-01T12:00:00.000Z',
                },
                {
                    id: 'background.persistent',
                    osStatus: 'denied',
                    required: true,
                    reason: 'user_denied',
                    canRequest: true,
                },
            ],
        } as unknown as ProactiveProfileStatus

        expect(profileSources(status)).toEqual([
            {
                sourceKey: 'device.clipboard',
                purpose: 'profile.observe',
                scope: 'all',
                osCapability: 'device.clipboard',
                state: 'granted',
                mandatory: false,
                grantVersion: 1,
                metadata: {hostId: 'host-1', osStatus: 'granted', reason: 'ready', canRequest: false},
                grantedAt: '2027-01-01T12:00:00.000Z',
                lastVerifiedAt: '2027-01-01T12:00:00.000Z',
            },
            {
                sourceKey: 'background.persistent',
                purpose: 'profile.persist',
                scope: 'all',
                osCapability: 'background.persistent',
                state: 'denied',
                mandatory: true,
                grantVersion: 1,
                metadata: {hostId: 'host-1', osStatus: 'denied', reason: 'user_denied', canRequest: true},
                grantedAt: null,
                lastVerifiedAt: '2027-01-02T00:00:00.000Z',
            },
        ])
    })
})
