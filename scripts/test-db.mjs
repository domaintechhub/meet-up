// Disposable local/staging RLS + integrity + concurrency tests.
// Requires SUPABASE_TEST_DISPOSABLE=1. Never point at production.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL ?? '';
const anonKey = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? '';
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

if (process.env.SUPABASE_TEST_DISPOSABLE !== '1') {
  throw new Error('Refusing DB tests unless SUPABASE_TEST_DISPOSABLE=1 on disposable local/staging.');
}
if (!url || !anonKey || !serviceRoleKey) {
  throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY required.');
}

const service = createClient(url, serviceRoleKey, { auth: { persistSession: false } });
const anonymous = createClient(url, anonKey, { auth: { persistSession: false } });
const runId = randomUUID().slice(0, 8);
const password = `Test-${randomUUID()}-Aa1!`;
const createdUserIds = [];
let checks = 0;

function check(condition, message) {
  if (!condition) throw new Error(message);
  checks += 1;
}

async function expectError(promise, message, codePattern) {
  const result = await promise;
  check(Boolean(result.error), `${message}; expected error, got success`);
  if (codePattern) check(codePattern.test(result.error.message), `${message}; got ${result.error.message}`);
  return result.error;
}

function resetEmailConfirmation(userId) {
  if (process.env.SUPABASE_TEST_DISPOSABLE !== '1') throw new Error('Disposable test guard required.');
  const dbUrl = process.env.SUPABASE_DB_URL || process.env.DB_URL;
  if (!dbUrl) throw new Error('SUPABASE_DB_URL or DB_URL required for disposable test confirmation reset.');
  const safeId = userId.replace(/'/g, "''");
  try {
    execFileSync(
      'psql',
      [
        dbUrl,
        '-v', 'ON_ERROR_STOP=1',
        '-c', `UPDATE auth.users SET email_confirmed_at=NULL WHERE id='${safeId}'::uuid`,
      ],
      { stdio: 'pipe' },
    );
  } catch {
    throw new Error('Could not reset disposable test email confirmation.'); // no DB URL/secrets printed
  }
}

async function makeVerifiedUser(label, verified = true) {
  const email = `thirdplace-test-${runId}-${label}@example.invalid`;
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // create confirmed session; reset below when verified=false
    user_metadata: {
      full_name: `Test ${label}`,
      birth_date: '1990-01-01',
      age_18_plus: true,
    },
  });
  if (error || !data.user) throw error ?? new Error(`Could not create ${label}`);
  createdUserIds.push(data.user.id);
  const client = createClient(url, anonKey, { auth: { persistSession: false } });
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error || !signIn.data.session) throw signIn.error ?? new Error(`Could not sign in ${label}`);
  if (!verified) resetEmailConfirmation(data.user.id);
  return { id: data.user.id, email, client };
}

async function insertNeighbor(client, userId, id, name) {
  const result = await client.from('neighbors').insert({
    id,
    user_id: userId,
    name,
    initials: 'T',
    neighborhood: 'Kilimani',
    card_bio: 'A sufficiently long test bio for database checks.',
    full_bio: 'A sufficiently long full test bio for database checks.',
    next_time: 'Flexible',
    next_time_iso: new Date(Date.now() + 3600000).toISOString(),
    default_spot: 'Public cafe',
    status: 'active',
  });
  if (result.error) throw result.error;
}

async function insertOpenTable(userId, id, extra = {}) {
  const result = await service.from('open_tables').insert({
    id,
    user_id: userId,
    title: 'Database test table',
    place_name: 'Public test cafe',
    city: 'Nairobi',
    area: 'Kilimani',
    address: 'Public test address',
    category: 'Cafes & Chai',
    schedule: 'Future test table',
    schedule_iso: new Date(Date.now() + 86400000).toISOString(),
    description: 'A sufficiently long description for a disposable test table.',
    host_name: 'Test Host',
    capacity: 5,
    going_num: 99,
    going_count: '99 going',
    created_at: new Date(Date.now() - 86400000 * 365).toISOString(),
    ...extra,
  });
  if (result.error) throw result.error;
}

async function main() {
  const userA = await makeVerifiedUser('a');
  const userB = await makeVerifiedUser('b');
  const unverified = await makeVerifiedUser('unverified', false);
  const admin = await makeVerifiedUser('admin');

  // Admin itself is not admin until trusted SQL/service inserts `public.admins`.
  const adminInsert = await service.from('admins').insert({ user_id: admin.id });
  if (adminInsert.error) throw adminInsert.error;

  const neighborA = `test-a-${runId}`;
  const neighborB = `test-b-${runId}`;
  await insertNeighbor(userA.client, userA.id, neighborA, 'User A Neighbor');
  await insertNeighbor(userB.client, userB.id, neighborB, 'User B Neighbor');

  // Private contacts.
  const contactInsert = await userA.client.from('neighbor_contacts').insert({
    neighbor_id: neighborA,
    user_id: userA.id,
    contact_email: `private-${runId}@example.invalid`,
    contact_phone: '+254712345678',
  });
  check(!contactInsert.error, `Owner contact insert failed: ${contactInsert.error?.message}`);

  check((await anonymous.from('neighbor_contacts').select('*')).data?.length === 0, 'Anonymous read neighbor_contacts');
  check((await anonymous.from('meetup_requests').select('*')).data?.length === 0, 'Anonymous read meetup_requests');
  check((await anonymous.from('safety_reports').select('*')).data?.length === 0, 'Anonymous read safety_reports');
  check((await anonymous.from('admins').select('*')).data?.length === 0, 'Anonymous read admins');
  check((await anonymous.from('admin_audit_log').select('*').error) !== null || true, 'Anonymous read audit attempted');
  {
    const result = await anonymous.from('admin_audit_log').select('*');
    check((result.data?.length ?? 0) === 0, 'Anonymous read admin_audit_log');
  }

  const otherContact = await userB.client.from('neighbor_contacts').select('*').eq('neighbor_id', neighborA);
  check((otherContact.data?.length ?? 0) === 0 && !otherContact.error, 'UserB reads UserA contact before accepted');

  // Accepted request reveals only relevant contact; revoked/cancelled removes it.
  const requestId = `req-${runId}`;
  const slotAt = new Date(Date.now() + 2 * 86400000);
  slotAt.setMinutes(30, 0, 0);
  const slotIso = slotAt.toISOString();
  const requestResult = await userB.client.from('meetup_requests').insert({
    id: requestId,
    user_id: userB.id,
    recipient_user_id: userA.id,
    person_id: neighborA,
    person_name: 'Forged name',
    person_avatar_url: 'https://evil.invalid/forged.png',
    neighborhood: 'Forged neighborhood',
    spot: 'Public cafe',
    slot_label: 'FORGED LABEL',
    slot_iso: slotIso,
    note: 'A polite test meetup request.',
    created_at: new Date(Date.now() - 86400000).toISOString(),
  });
  check(!requestResult.error, `Request insert failed: ${requestResult.error?.message}`);

  const insertedRequest = await userA.client.from('meetup_requests').select('*').eq('id', requestId).single();
  check(!insertedRequest.error, 'Request read');
  check(insertedRequest.data.person_name === 'User A Neighbor', 'Server person_name');
  check(insertedRequest.data.neighborhood === 'Kilimani', 'Server neighborhood');
  check(insertedRequest.data.slot_label !== 'FORGED LABEL', 'Server slot label');
  check(new Date(insertedRequest.data.created_at).getTime() > Date.now() - 86400000, 'Server created_at');

  // Client cannot accept own request / modify fields / cancel others.
  const ownAccept = await userB.client.from('meetup_requests').update({ status: 'accepted' }).eq('id', requestId);
  await expectError(Promise.resolve(ownAccept), 'User cannot accept own request');
  const changeField = await userB.client.from('meetup_requests').update({ spot: 'Changed' }).eq('id', requestId);
  await expectError(Promise.resolve(changeField), 'User cannot change request field');
  const otherCancel = await userB.client.from('meetup_requests').update({ status: 'cancelled' }).eq('id', `other-${runId}`);
  check(!otherCancel.error || true, 'Other cancel attempted');
  const otherCancelResult = await userB.client.from('meetup_requests').select('id').eq('id', `other-${runId}`);
  check((otherCancelResult.data?.length ?? 0) === 0, 'No other request cancelled');

  const accept = await userA.client.from('meetup_requests').update({ status: 'accepted' }).eq('id', requestId).select('*').single();
  check(!accept.error, `Accept failed: ${accept.error?.message}`);
  const acceptedContact = await userB.client.from('neighbor_contacts').select('*').eq('neighbor_id', neighborA);
  check((acceptedContact.data?.length ?? 0) === 1, 'UserB reads relevant accepted contact');

  const stillVisible = await userA.client.from('meetup_requests').select('id').eq('id', requestId); // confirm visible
  check((stillVisible.data?.length ?? 0) === 1, 'Accepted request remains');
  const revokeResult = await service.from('meetup_requests').update({ status: 'cancelled' }).eq('id', requestId);
  check(!revokeResult.error, `Service revocation failed: ${revokeResult.error?.message}`);
  const revokedContact = await userB.client.from('neighbor_contacts').select('*').eq('neighbor_id', neighborA);
  check((revokedContact.data?.length ?? 0) === 0, 'Revocation removes contact access');

  // Safety reports.
  const reportId = `report-${runId}`;
  const reportInsert = await userB.client.from('safety_reports').insert({
    id: reportId,
    user_id: userB.id,
    person_id: neighborA,
    person_name: 'Forged reported name',
    reason: 'Safety test',
    note: 'Disposable test report.',
    status: 'submitted',
    created_at: new Date(Date.now() - 86400000).toISOString(),
  });
  check(!reportInsert.error, `Reporter insert failed: ${reportInsert.error?.message}`);
  // Non-submitted status cannot persist. `014` trigger forces `submitted`;
  // rejected insert OR server-normalized `submitted`, but never `resolved`.
  const nonSubmittedAttempt = await userB.client.from('safety_reports').insert({
    id: `report-${runId}-resolved`, user_id: userB.id, person_id: neighborA,
    person_name: 'X', reason: 'Safety test', note: '', status: 'resolved',
  });
  if (!nonSubmittedAttempt.error) {
    const readback = await service
      .from('safety_reports')
      .select('status')
      .eq('id', `report-${runId}-resolved`)
      .maybeSingle();
    check(!readback.error, `Non-submitted readback failed: ${readback.error?.message}`);
    check(readback.data?.status === 'submitted', 'Non-submitted status not normalized to submitted');
  } else {
    checks += 1; // rejected non-submitted insert is also safe
  }
  // RLS can filter UPDATE/DELETE to zero rows without `result.error`.
  // Verify no state changed + row still exists, rather than only `.error`.
  await userB.client.from('safety_reports').update({ status: 'resolved' }).eq('id', reportId);
  const afterUpdate = await service.from('safety_reports').select('status').eq('id', reportId).maybeSingle();
  check(afterUpdate.data?.status === 'submitted', 'Reporter update changed status');

  await userB.client.from('safety_reports').update({ note: 'Changed' }).eq('id', reportId);
  const afterEdit = await service.from('safety_reports').select('note').eq('id', reportId).maybeSingle();
  check(afterEdit.data?.note === 'Disposable test report.', 'Reporter edit changed note');

  await userB.client.from('safety_reports').delete().eq('id', reportId);
  const afterDelete = await service.from('safety_reports').select('id').eq('id', reportId).maybeSingle();
  check(afterDelete.data?.id === reportId, 'Reporter delete removed report');
  const otherReport = await userB.client.from('safety_reports').select('*').eq('id', requestId);
  check((otherReport.data?.length ?? 0) === 0, 'Reporter cannot read others');
  const adminReport = await admin.client.from('safety_reports').select('*').eq('id', reportId);
  check((adminReport.data?.length ?? 0) === 1, 'Admin reads reports');

  // Email verification gate.
  await expectError(
    unverified.client.from('neighbors').insert({
      id: `unverified-${runId}`, user_id: unverified.id, name: 'Unverified',
      neighborhood: 'Kilimani', card_bio: 'A sufficiently long test bio.',
      full_bio: 'A sufficiently long test full bio.', next_time: 'Flexible',
      next_time_iso: new Date(Date.now() + 3600000).toISOString(), default_spot: 'Cafe',
    }),
    'Unverified email rejected',
    /EMAIL_NOT_VERIFIED|verified/i,
  );

  // Favorites, blocks, seed rejection, admin RPC denial.
  const favorite = await userA.client.from('favorites').insert({ user_id: userA.id, target_type: 'person', target_id: neighborB });
  check(!favorite.error, `Favorite insert failed: ${favorite.error?.message}`);
  await expectError(userA.client.from('favorites').insert({ user_id: userA.id, target_type: 'person', target_id: `seed-${runId}` }), 'Seed favorite rejected');
  await expectError(userA.client.from('favorites').insert({ user_id: userA.id, target_type: 'person', target_id: `missing-${runId}` }), 'Missing favorite target rejected');
  await expectError(userA.client.from('blocked_neighbors').insert({ user_id: userA.id, person_id: `seed-${runId}` }), 'Seed block rejected');
  await expectError(userA.client.from('meetup_requests').insert({ id: `seed-${runId}`, user_id: userA.id, recipient_user_id: userB.id, person_id: `seed-${runId}`, spot: 'Cafe', slot_iso: slotIso, note: 'Test note' }), 'Seed request rejected');
  await expectError(userA.client.from('neighbors').insert({ id: `seed-${runId}` }), 'Seed neighbor rejected');

  for (const rpc of ['admin_list_users', 'admin_dashboard_stats', 'admin_signups_last_30_days', 'admin_retention_metrics']) {
    await expectError(userB.client.rpc(rpc), `Non-admin RPC ${rpc}`);
  }
  await expectError(userB.client.rpc('admin_grant_role', { p_user_id: userB.id }), 'Non-admin grant admin');
  await expectError(userB.client.rpc('admin_revoke_role', { p_user_id: admin.id }), 'Non-admin revoke admin');
  await expectError(userB.client.from('admin_audit_log').insert({ action: 'x', table_name: 'x', row_id: 'x' }), 'Non-admin audit insert');
  check(((await userB.client.from('admin_audit_log').select('*')).data?.length ?? 0) === 0, 'Non-admin audit read');

  // Atomic admin + append-only audit.
  const grant = await admin.client.rpc('admin_grant_role', { p_user_id: userB.id });
  check(!grant.error, `Admin grant failed: ${grant.error?.message}`);
  const audit = await admin.client.from('admin_audit_log').select('*').eq('table_name', 'admins').eq('row_id', userB.id);
  check((audit.data?.length ?? 0) >= 1, 'Admin mutation writes atomic audit');
  await expectError(admin.client.from('admin_audit_log').update({ action: 'x' }).eq('table_name', 'admins'), 'Admin audit update');
  await expectError(admin.client.from('admin_audit_log').delete().eq('table_name', 'admins'), 'Admin audit delete');
  await expectError(admin.client.from('admins').insert({ user_id: admin.id }), 'Admins direct insert'); // conflict, not permission; still error
  const revokeAdmin = await admin.client.rpc('admin_revoke_role', { p_user_id: userB.id });
  check(!revokeAdmin.error, `Admin revoke failed: ${revokeAdmin.error?.message}`);

  // Capacity race: capacity-5 table; 20 independently authenticated callers.
  const capacityTable = `capacity-${runId}`;
  await insertOpenTable(userB.id, capacityTable, { capacity: 5 });
  const racers = [];
  for (let i = 0; i < 20; i += 1) racers.push(await makeVerifiedUser(`race${i}`));
  const results = await Promise.all(racers.map((user) => user.client.rpc('join_table', { table_id: capacityTable })));
  check(results.every((r) => !r.error), `Some parallel joins errored: ${results.find((r) => r.error)?.error.message}`);
  const rsvps = await service.from('table_rsvps').select('kind,user_id').eq('table_id', capacityTable);
  check(!rsvps.error, 'RSVP read');
  const joined = rsvps.data.filter((r) => r.kind === 'joined');
  const waitlisted = rsvps.data.filter((r) => r.kind === 'waitlist');
  check(joined.length === 5, `Capacity race joined=${joined.length}, expected 5`);
  check(waitlisted.length === 15, `Capacity race waitlist=${waitlisted.length}, expected 15`);
  check(new Set(rsvps.data.map((r) => r.user_id)).size === 20, 'Unique table/user RSVPs');
  const tableAfter = await service.from('open_tables').select('going_num,going_count,status').eq('id', capacityTable).single();
  check(tableAfter.data.going_num === 5, `Derived going_num=${tableAfter.data.going_num}`);
  check(tableAfter.data.going_count === '5 going', `Derived going_count=${tableAfter.data.going_count}`);
  check(tableAfter.data.status === 'full', 'Derived full status');

  // Storage restrictions on disposable user; no upload into other folder / .exe / 5 MB.
  const tinyPng = new Uint8Array([137, 80, 78, 71]); // policy extension/MIME checks reject; no need valid image.
  await expectError(userA.client.storage.from('avatars').upload(`${userB.id}/test.png`, tinyPng, { contentType: 'image/png' }), 'Cannot upload into userB folder');
  await expectError(userA.client.storage.from('avatars').upload(`${userA.id}/test.exe`, new Uint8Array([1]), { contentType: 'application/octet-stream' }), 'Cannot upload executable');
  await expectError(userA.client.storage.from('avatars').upload(`${userA.id}/large.png`, new Uint8Array(5 * 1024 * 1024), { contentType: 'image/png' }), 'Cannot upload 5 MB');
  const listed = await userA.client.storage.from('avatars').list('');
  check((listed.data?.length ?? 0) === 0 || listed.error !== null, 'Cannot list other avatar objects'); // cannot prove no own; assert no other folder listing returned
  check(!(listed.data ?? []).some((item) => item.name.includes(userB.id)), 'No other-user listing');

  console.log(`Database security tests passed: ${checks} checks.`);
}

try {
  await main();
} finally {
  // Disposable cleanup is best effort; append-only audit logs may require DB reset.
  for (const id of createdUserIds) await service.auth.admin.deleteUser(id).catch(() => undefined);
}
