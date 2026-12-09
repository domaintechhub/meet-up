# Follow-up: `fetchTotalUnreadMessagesCount` `.limit(200)` can undercount

Confirmed read-only finding; **not fixed here**. Current `fetchTotalUnreadMessagesCount`
( in `src/lib/messagesService.ts` ):

1. Loads conversations for `uid`.
2. Loads messages `.in(conversation_id, ids)`, filters `.neq(sender_user_id, uid)`,
   `.order(created_at desc)`, `.limit(200)` **across all conversations**.
3. Computes unread per conversation against `sender_last_read_at` /
   `recipient_last_read_at` in JS.

Because `.limit(200)` applies globally before per-conversation `last_read`
filtering, older unread messages in any conversation can be truncated; conversations
with no recent traffic can show `0` incorrectly.

## Recommended follow-up (do not change blindly)
- Add `public.fetch_total_unread_count(p_user_id uuid) RETURNS integer`
  `SECURITY DEFINER` `search_path=public`, **or** server view keyed by user, that
  returns `COUNT(*) FROM messages m JOIN conversations c ON c.id=m.conversation_id`
  where `m.sender_user_id <> p_user_id`, `m.created_at >` appropriate
  `last_read` for user side (`c.sender_last_read_at` / `c.recipient_last_read_at`
  matching `c.sender_user_id` / `c.recipient_user_id`), `m.created_at` + read
  watermark; `created_at` + read timestamps are `timestamptz`. 
- Called only after verifying `auth.uid() = p_user_id` (or `is_admin` + review);
  restrict execute `authenticated`; fixed `search_path`; tests with >200 messages
  in one conversation + >200 across conversations + read watermarks + no
  unread + own messages + blocked + permission denied. 
- Client calls RPC instead of paging global `.limit(200)`, or implement
  per-conversation `.or(created_at.gt...)` + pagination. **Not a blind
  `.limit` removal.** 
- Relevant existing indexes: `idx_messages_conversation_created`,
  `idx_conversation...`, `idx_conversations_sender`, `idx_conversations_recipient`;
  `EXPLAIN (ANALYZE,BUFFERS)` on representative data.
