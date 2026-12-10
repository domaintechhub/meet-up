import { readStorage, writeStorage } from '../hooks/useLocalStorage';
import { configuredSiteUrl } from './appMode';
import { STORAGE_KEYS } from './storageKeys';
import { isSupabaseConfigured, supabase } from '../supabaseClient';
import { SupabaseBackendUnresponsiveError, supabaseRequest } from './supabaseResilient';
import type { InviteCode, InviteRedeemResult, InviteRedemption } from '../types';

export const CONNECTOR_THRESHOLD = 3;
export const MAX_INVITES_PER_DAY = 10;
export const INVITES_UPDATED_EVENT = 'thirdplace:invites-updated';
const PENDING_INVITE_STORAGE_KEY = 'thirdplace_pending_invite_v1';

interface LocalInvitesStore {
  invites: InviteCode[];
  redemptions: InviteRedemption[];
}

function isBackendEnabled(): boolean {
  return Boolean(isSupabaseConfigured && supabase);
}

export function emitInvitesUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(INVITES_UPDATED_EVENT));
  }
}

export function normalizeInviteCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 20);
}

export function generateInviteCodeString(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `TP-${suffix}`;
}

export function buildInviteUrl(code: string): string {
  const cleanCode = normalizeInviteCode(code);
  const origin =
    (typeof window !== 'undefined' && window.location.origin) ||
    configuredSiteUrl ||
    '';
  return `${origin.replace(/\/$/, '')}/invite/${encodeURIComponent(cleanCode)}`;
}

export function storePendingInviteCode(code: string): void {
  if (typeof window === 'undefined') return;
  const clean = normalizeInviteCode(code);
  if (!clean) return;
  try {
    window.sessionStorage.setItem(PENDING_INVITE_STORAGE_KEY, clean);
    window.localStorage.setItem(PENDING_INVITE_STORAGE_KEY, clean);
  } catch {
    // ignore storage errors
  }
}

export function getPendingInviteCode(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.sessionStorage.getItem(PENDING_INVITE_STORAGE_KEY) ||
      window.localStorage.getItem(PENDING_INVITE_STORAGE_KEY);
    const clean = raw ? normalizeInviteCode(raw) : '';
    return clean.length >= 4 ? clean : null;
  } catch {
    return null;
  }
}

export function clearPendingInviteCode(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
    window.localStorage.removeItem(PENDING_INVITE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getLocalInvitesStore(): LocalInvitesStore {
  const raw = readStorage<LocalInvitesStore>(STORAGE_KEYS.invites, {
    invites: [],
    redemptions: [],
  });
  return {
    invites: Array.isArray(raw?.invites) ? raw.invites : [],
    redemptions: Array.isArray(raw?.redemptions) ? raw.redemptions : [],
  };
}

function writeLocalInvitesStore(store: LocalInvitesStore): void {
  writeStorage(STORAGE_KEYS.invites, store);
}

function mapRowToInvite(row: Record<string, unknown>): InviteCode {
  const maxUses = Number(row.max_uses ?? 10);
  const usesCount = Number(row.uses_count ?? 0);
  const expiresAtIso = row.expires_at ? String(row.expires_at) : null;
  const isExpired = expiresAtIso ? new Date(expiresAtIso).getTime() <= Date.now() : false;
  return {
    id: String(row.id),
    code: String(row.code),
    creatorUserId: String(row.creator_user_id || ''),
    creatorName: typeof row.creator_name === 'string' ? row.creator_name : 'A ThirdPlace neighbor',
    tableId: row.table_id ? String(row.table_id) : null,
    tableTitle: row.table_title ? String(row.table_title) : null,
    maxUses,
    usesCount,
    expiresAtIso,
    createdAtIso: String(row.created_at || new Date().toISOString()),
    isValid:
      typeof row.is_valid === 'boolean'
        ? row.is_valid
        : usesCount < maxUses && !isExpired,
  };
}

export function isInviteCurrentlyValid(invite: InviteCode, nowMs = Date.now()): boolean {
  if (invite.usesCount >= invite.maxUses) return false;
  if (invite.expiresAtIso && new Date(invite.expiresAtIso).getTime() <= nowMs) return false;
  return true;
}

export function getLocalConnectorUserIds(): Set<string> {
  const store = getLocalInvitesStore();
  const counts = new Map<string, number>();
  for (const inv of store.invites) {
    counts.set(inv.creatorUserId, (counts.get(inv.creatorUserId) ?? 0) + inv.usesCount);
  }
  const connectors = new Set<string>();
  for (const [uid, total] of counts.entries()) {
    if (total >= CONNECTOR_THRESHOLD) connectors.add(uid);
  }
  return connectors;
}

export async function fetchConnectorUserIds(): Promise<Set<string>> {
  if (!isBackendEnabled() || !supabase) {
    return getLocalConnectorUserIds();
  }
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    // Signed out: return empty list, no RPC call, no 401
    return new Set();
  }
  const { data, error } = await supabaseRequest<{ data: unknown; error: unknown }>(
    'get_connector_user_ids',
    () => supabase!.rpc('get_connector_user_ids'),
  );
  if (error || !Array.isArray(data)) {
    return new Set();
  }
  const connectors = new Set<string>();
  for (const row of data) {
    const uid = (row as Record<string, unknown>).user_id;
    if (typeof uid === 'string' && uid) connectors.add(uid);
  }
  return connectors;
}

export async function createInvite(params: {
  creatorUserId?: string;
  creatorName?: string;
  tableId?: string | null;
  tableTitle?: string | null;
  maxUses?: number;
  expiresInDays?: number | null;
}): Promise<InviteCode> {
  const creatorUserId = params.creatorUserId || 'local-demo-user';
  const creatorName = (params.creatorName || '').trim() || 'A ThirdPlace neighbor';
  const maxUses = Math.min(100, Math.max(1, Math.round(params.maxUses ?? 10)));
  const expiresAtIso =
    params.expiresInDays && params.expiresInDays > 0
      ? new Date(Date.now() + params.expiresInDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      throw new Error('Sign in to create an invite link.');
    }
    const id = `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const code = generateInviteCodeString();
    const { data, error } = await supabase
      .from('invites')
      .insert({
        id,
        code,
        creator_user_id: session.user.id,
        creator_name: creatorName,
        table_id: params.tableId || null,
        table_title: params.tableTitle || null,
        max_uses: maxUses,
        expires_at: expiresAtIso,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Could not create invite link.');
    }
    emitInvitesUpdated();
    return mapRowToInvite(data as Record<string, unknown>);
  }

  const store = getLocalInvitesStore();
  const oneDayAgoMs = Date.now() - 24 * 60 * 60 * 1000;
  const createdToday = store.invites.filter(
    (inv) =>
      inv.creatorUserId === creatorUserId &&
      new Date(inv.createdAtIso).getTime() >= oneDayAgoMs,
  ).length;
  if (createdToday >= MAX_INVITES_PER_DAY) {
    throw new Error(`Maximum of ${MAX_INVITES_PER_DAY} invite links per day reached.`);
  }

  let code = generateInviteCodeString();
  while (store.invites.some((inv) => inv.code === code)) {
    code = generateInviteCodeString();
  }

  const created: InviteCode = {
    id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    code,
    creatorUserId,
    creatorName,
    tableId: params.tableId || null,
    tableTitle: params.tableTitle || null,
    maxUses,
    usesCount: 0,
    expiresAtIso,
    createdAtIso: new Date().toISOString(),
    isValid: true,
  };

  writeLocalInvitesStore({
    ...store,
    invites: [created, ...store.invites],
  });
  emitInvitesUpdated();
  return created;
}

function mapPreviewRowToInvite(row: Record<string, unknown>): InviteCode {
  // Anon-safe preview shape (migration 022): no creator_user_id / id / created_at.
  return mapRowToInvite({
    id: '',
    created_at: '',
    creator_user_id: '', // not revealed to anonymous viewers
    ...row,
  });
}

export async function lookupInviteByCode(code: string): Promise<InviteCode | null> {
  const clean = normalizeInviteCode(code);
  if (!clean) return null;

  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    // Signed out: use anon-safe read-only preview instead of authenticated-only
    // `lookup_invite`, which would return 401 permission denied.
    if (!session?.user) {
      const { data, error } = await supabaseRequest<{ data: unknown; error: { message?: string } | null }>(
        `lookup_invite_preview:${clean}`,
        () => supabase!.rpc('lookup_invite_preview', { p_code: clean }),
      );
      if (error) throw new SupabaseBackendUnresponsiveError(error.message || 'Could not check this invite.');
      if (!Array.isArray(data) || data.length === 0) return null; // truly not found
      return mapPreviewRowToInvite(data[0] as Record<string, unknown>);
    }

    const { data, error } = await supabaseRequest<{ data: unknown; error: { message?: string } | null }>(
      `lookup_invite:${clean}`,
      () => supabase!.rpc('lookup_invite', { p_code: clean }),
    );
    if (error) throw new SupabaseBackendUnresponsiveError(error.message || 'Could not check this invite.');
    if (!Array.isArray(data) || data.length === 0) return null; // truly not found
    return mapRowToInvite(data[0] as Record<string, unknown>);
  }

  const store = getLocalInvitesStore();
  const found = store.invites.find((inv) => inv.code === clean);
  if (!found) return null;
  return {
    ...found,
    isValid: isInviteCurrentlyValid(found),
  };
}

export async function redeemInviteCode(
  code: string,
  invitedUserId = 'local-demo-user',
): Promise<InviteRedeemResult> {
  const clean = normalizeInviteCode(code);
  if (!clean) {
    throw new Error('Invalid invite code.');
  }

  if (isBackendEnabled() && supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      throw new Error('Sign in to accept this invite.');
    }
    const { data, error } = await supabase.rpc('redeem_invite', { p_code: clean });
    if (error || !data) {
      throw new Error(error?.message || 'Could not redeem invite.');
    }
    const payload = data as Record<string, unknown>;
    clearPendingInviteCode();
    emitInvitesUpdated();
    return {
      status: payload.status === 'already_redeemed' ? 'already_redeemed' : 'redeemed',
      inviteId: String(payload.invite_id || ''),
      code: String(payload.code || clean),
      tableId: payload.table_id ? String(payload.table_id) : null,
      creatorName: String(payload.creator_name || 'A ThirdPlace neighbor'),
    };
  }

  const store = getLocalInvitesStore();
  const idx = store.invites.findIndex((inv) => inv.code === clean);
  if (idx < 0) {
    throw new Error('Invite link was not found.');
  }
  const invite = store.invites[idx];
  if (invite.creatorUserId === invitedUserId) {
    throw new Error('You cannot redeem your own invite link.');
  }
  if (invite.expiresAtIso && new Date(invite.expiresAtIso).getTime() <= Date.now()) {
    throw new Error('This invite link has expired.');
  }
  const alreadyRedeemed = store.redemptions.some(
    (r) => r.inviteId === invite.id && r.invitedUserId === invitedUserId,
  );
  if (alreadyRedeemed) {
    clearPendingInviteCode();
    return {
      status: 'already_redeemed',
      inviteId: invite.id,
      code: invite.code,
      tableId: invite.tableId,
      creatorName: invite.creatorName,
    };
  }
  if (invite.usesCount >= invite.maxUses) {
    throw new Error('This invite link has reached its maximum uses.');
  }

  const redemption: InviteRedemption = {
    id: `red-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    inviteId: invite.id,
    invitedUserId,
    redeemedAtIso: new Date().toISOString(),
  };

  const nextInvites = store.invites.map((inv, i) =>
    i === idx ? { ...inv, usesCount: inv.usesCount + 1 } : inv,
  );
  writeLocalInvitesStore({
    invites: nextInvites,
    redemptions: [redemption, ...store.redemptions],
  });
  clearPendingInviteCode();
  emitInvitesUpdated();
  return {
    status: 'redeemed',
    inviteId: invite.id,
    code: invite.code,
    tableId: invite.tableId,
    creatorName: invite.creatorName,
  };
}

export function getLocalMyInvites(creatorUserId = 'local-demo-user'): {
  invites: InviteCode[];
  totalRedemptions: number;
  isConnector: boolean;
} {
  const store = getLocalInvitesStore();
  const invites = store.invites
    .filter((inv) => inv.creatorUserId === creatorUserId)
    .map((inv) => ({ ...inv, isValid: isInviteCurrentlyValid(inv) }));
  const totalRedemptions = invites.reduce((sum, inv) => sum + inv.usesCount, 0);
  return {
    invites,
    totalRedemptions,
    isConnector: totalRedemptions >= CONNECTOR_THRESHOLD,
  };
}

export async function fetchMyInvites(creatorUserId?: string): Promise<{
  invites: InviteCode[];
  totalRedemptions: number;
  isConnector: boolean;
}> {
  if (!isBackendEnabled() || !supabase) {
    return getLocalMyInvites(creatorUserId || 'local-demo-user');
  }
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const uid = session?.user?.id || creatorUserId;
  if (!uid) {
    return { invites: [], totalRedemptions: 0, isConnector: false };
  }

  const { data, error } = await supabase
    .from('invites')
    .select('*')
    .eq('creator_user_id', uid)
    .order('created_at', { ascending: false });

  if (error || !Array.isArray(data)) {
    return { invites: [], totalRedemptions: 0, isConnector: false };
  }
  const invites = data.map((row) => mapRowToInvite(row as Record<string, unknown>));
  const totalRedemptions = invites.reduce((sum, inv) => sum + inv.usesCount, 0);
  return {
    invites,
    totalRedemptions,
    isConnector: totalRedemptions >= CONNECTOR_THRESHOLD,
  };
}

export async function deleteInvite(inviteId: string): Promise<void> {
  if (isBackendEnabled() && supabase) {
    const { error } = await supabase.from('invites').delete().eq('id', inviteId);
    if (error) {
      throw new Error(error.message || 'Could not revoke invite.');
    }
    emitInvitesUpdated();
    return;
  }

  const store = getLocalInvitesStore();
  writeLocalInvitesStore({
    invites: store.invites.filter((i) => i.id !== inviteId),
    redemptions: store.redemptions.filter((r) => r.inviteId !== inviteId),
  });
  emitInvitesUpdated();
}
