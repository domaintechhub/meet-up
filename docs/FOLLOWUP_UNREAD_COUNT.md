# `fetchTotalUnreadMessagesCount` pagination + correctness

Original finding (issue `#1`, confirmed read-only on original implementation): a
single `.limit(200)` across all conversation messages applies before
per-conversation `last_read` filtering; older unread can truncate; inactive
conversations can show `0`.

## Implemented in this PR

`fetchTotalUnreadMessagesCount` (`src/lib/messagesService.ts`):

1. Loads conversations for `uid`.
2. Pages incoming messages `.in(conversation_id, ids)`, `.neq(sender_user_id,
   uid)`, `.order(created_at desc)`, **`.range(offset, offset + 199)`**, page
   size **200**, until short page; no global `.limit(200)`.
3. Computes unread per conversation against `sender_last_read_at` /
   `recipient_last_read_at`, matching sender/recipient `uid`, created_at vs
   read watermark; skips own messages; `created_at` + read timestamps are
   `timestamptz`. Read watermark selection isn't relaxed.
4. Conversation query `error`, message query `error`, no conversations / no
   unread, permission error paths don't return proven unread. **Permission
   denied returns `0`, not proven accuracy; must not read as "no unread."
   Separate authorization verification required.**

## Regression tests

`src/lib/messagesService.unread.test.ts`, mocked disposable Supabase boundary:
- >200 messages in one conversation;
- >200 across conversations;
- inactive conversation not truncated;
- read + unread + read watermarks;
- own messages;
- empty + no conversations;
- sender + recipient;
- permission denied + query error;
- pagination range calls.

Full app verification at commit: typecheck, `npx vitest run`, build, lint local
PASS; **production unverified; disposable production-shaped DB test + real
`EXPLAIN (ANALYZE,BUFFERS)` + representative data not claimed unless run.**

## Separate, not changed
- `fetchConversationAndMessages` `.limit(200)` conversation history;
- `followupService.fetchFollowupsAndReviews` `.limit(200)` followups +
  `.limit(250)` reviews.
- Not a blanket removal of every `.limit`.

### Server RPC alternative (post-launch, only if needed)
- `public.fetch_total_unread_count(p_user_id uuid) RETURNS integer`
  `SECURITY DEFINER`, `search_path=public`, verify `auth.uid()=p_user_id`
  (or `is_admin` + review); restrict `EXECUTE` `authenticated`; verify
  `m.sender_user_id <> p_user_id`, `m.created_at >` correct `last_read`;
  preserve sender/recipient `c.sender_user_id` / `c.recipient_user_id`.
- Relevant existing indexes `idx_messages_conversation_created`,
  `idx_conversations_sender`, `idx_conversations_recipient`.
