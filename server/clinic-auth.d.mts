export type AuthReply = {status: number; json: Record<string, unknown>}
export function hashPassword(password: string, salt?: Uint8Array): string
export function verifyPassword(password: string, stored: string | undefined): boolean
export function handleClinicAuth(body: unknown, ip: string, env: Record<string, string | undefined>, now?: number): AuthReply
export function clientIp(headers: Record<string, unknown> | undefined, socket?: {remoteAddress?: string}): string
