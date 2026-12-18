-- Lindenhof demo. Ids match backend/app/fixtures.py.
-- One token per agent (agent_tokens.agent_id is the primary key).
-- grok-build-lena, claude-code-tom, sara-opencode, mock-agent.
-- Run supabase/migrations/0001_init.sql first. scripts/reset.py does both.

insert into public.projects (id, name, client, client_request) values (
  '00000000-0000-0000-0000-000000000001',
  'Email module',
  'Hausverwaltung Lindenhof',
  'We want an email module: incoming tenant emails are sorted automatically, and replies are drafted from our knowledge base.'
);

insert into public.people (id, project_id, name) values
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000001', 'Lena'),
  ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000001', 'Tom'),
  ('00000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000001', 'Sara');

insert into public.agents (id, project_id, kind, name, owner_id, current_task_id, now_doing, last_seen, plan, plan_step) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000001', 'grok_build', 'Grok Build (Lena)', '00000000-0000-0000-0000-000000000011', null, null, now(), '{}', null),
  ('00000000-0000-0000-0000-000000000022', '00000000-0000-0000-0000-000000000001', 'claude_code', 'Claude Code (Tom)', '00000000-0000-0000-0000-000000000012', null, 'Writing the sorting rules', now(), ARRAY['Read 20 sample tenant emails', 'Find the main categories', 'Write the sorting rules', 'Test the rules on the samples'], 3),
  ('00000000-0000-0000-0000-000000000023', '00000000-0000-0000-0000-000000000001', 'opencode', 'OpenCode (Sara)', '00000000-0000-0000-0000-000000000013', null, 'Waiting for Sara''s answer', now(), ARRAY['Read the knowledge base', 'Draft reply templates', 'Handle repair requests', 'Test drafts on sample emails'], 3),
  ('00000000-0000-0000-0000-000000000024', '00000000-0000-0000-0000-000000000001', 'mock', 'Mock', null, null, null, now(), '{}', null);

insert into public.tasks (id, project_id, title, assignee_id, agent_id, status, summary, updated_at) values
  ('00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000001', 'Connect the shared mailbox', '00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000021', 'done', 'The shared mailbox is connected and receiving tenant mail.', '2026-12-18 10:05:00+00'),
  ('00000000-0000-0000-0000-000000000032', '00000000-0000-0000-0000-000000000001', 'Sort incoming tenant emails', '00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000022', 'in_progress', null, '2026-12-18 11:40:00+00'),
  ('00000000-0000-0000-0000-000000000033', '00000000-0000-0000-0000-000000000001', 'Reply drafts from the knowledge base', '00000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000023', 'needs_input', null, '2026-12-18 11:50:00+00'),
  ('00000000-0000-0000-0000-000000000034', '00000000-0000-0000-0000-000000000001', 'Test with 50 real tenant emails', '00000000-0000-0000-0000-000000000011', null, 'up_next', null, '2026-12-18 09:20:00+00');

update public.agents set current_task_id = '00000000-0000-0000-0000-000000000032' where id = '00000000-0000-0000-0000-000000000022';
update public.agents set current_task_id = '00000000-0000-0000-0000-000000000033' where id = '00000000-0000-0000-0000-000000000023';

insert into public.questions (id, project_id, task_id, agent_id, text, options, answer, answered_by, answered_at, created_at) values (
  '00000000-0000-0000-0000-000000000041',
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000033',
  '00000000-0000-0000-0000-000000000023',
  'Repair requests: write a reply draft, or only forward them to the caretaker?',
  ARRAY['Write a reply draft', 'Only forward to the caretaker'],
  null,
  null,
  null,
  '2026-12-18 11:50:00+00'
);

insert into public.events (id, project_id, type, task_id, actor_person_id, actor_agent_id, payload, created_at) values
  (1, '00000000-0000-0000-0000-000000000001', 'client_request', null, null, null, '{"text": "We want an email module: incoming tenant emails are sorted automatically, and replies are drafted from our knowledge base."}'::jsonb, '2026-12-18 09:00:00+00'),
  (2, '00000000-0000-0000-0000-000000000001', 'task_created', '00000000-0000-0000-0000-000000000031', '00000000-0000-0000-0000-000000000011', null, '{"title": "Connect the shared mailbox"}'::jsonb, '2026-12-18 09:05:00+00'),
  (3, '00000000-0000-0000-0000-000000000001', 'task_created', '00000000-0000-0000-0000-000000000032', '00000000-0000-0000-0000-000000000012', null, '{"title": "Sort incoming tenant emails"}'::jsonb, '2026-12-18 09:10:00+00'),
  (4, '00000000-0000-0000-0000-000000000001', 'task_created', '00000000-0000-0000-0000-000000000033', '00000000-0000-0000-0000-000000000013', null, '{"title": "Reply drafts from the knowledge base"}'::jsonb, '2026-12-18 09:15:00+00'),
  (5, '00000000-0000-0000-0000-000000000001', 'task_created', '00000000-0000-0000-0000-000000000034', '00000000-0000-0000-0000-000000000011', null, '{"title": "Test with 50 real tenant emails"}'::jsonb, '2026-12-18 09:20:00+00'),
  (6, '00000000-0000-0000-0000-000000000001', 'question', '00000000-0000-0000-0000-000000000033', null, '00000000-0000-0000-0000-000000000023', '{"question_id": "00000000-0000-0000-0000-000000000041", "text": "Repair requests: write a reply draft, or only forward them to the caretaker?"}'::jsonb, '2026-12-18 11:50:00+00'),
  (7, '00000000-0000-0000-0000-000000000001', 'agent_update', '00000000-0000-0000-0000-000000000032', null, '00000000-0000-0000-0000-000000000022', '{"step": "Reading 20 sample tenant emails", "detail": "Pulling the latest mail from the shared mailbox.", "plan_step": 1}'::jsonb, '2026-12-18 11:10:00+00'),
  (8, '00000000-0000-0000-0000-000000000001', 'agent_update', '00000000-0000-0000-0000-000000000032', null, '00000000-0000-0000-0000-000000000022', '{"step": "Finding the main categories", "detail": "Most mail is repairs, rent, or complaints.", "plan_step": 2}'::jsonb, '2026-12-18 11:25:00+00'),
  (9, '00000000-0000-0000-0000-000000000001', 'agent_update', '00000000-0000-0000-0000-000000000032', null, '00000000-0000-0000-0000-000000000022', '{"step": "Writing the sorting rules", "detail": "Rules for repairs, rent and complaints; repairs are 30% of the samples.", "plan_step": 3}'::jsonb, '2026-12-18 11:40:00+00'),
  (10, '00000000-0000-0000-0000-000000000001', 'agent_update', '00000000-0000-0000-0000-000000000033', null, '00000000-0000-0000-0000-000000000023', '{"step": "Reading the knowledge base", "detail": "House rules and the repair policy are in the handbook.", "plan_step": 1}'::jsonb, '2026-12-18 11:15:00+00'),
  (11, '00000000-0000-0000-0000-000000000001', 'agent_update', '00000000-0000-0000-0000-000000000033', null, '00000000-0000-0000-0000-000000000023', '{"step": "Drafting reply templates", "detail": "Templates for rent questions are ready; repairs still need a decision.", "plan_step": 2}'::jsonb, '2026-12-18 11:35:00+00');

select setval(pg_get_serial_sequence('public.events', 'id'), (select max(id) from public.events));

insert into public.agent_tokens (token, agent_id) values
  ('grok-build-lena', '00000000-0000-0000-0000-000000000021'),
  ('claude-code-tom', '00000000-0000-0000-0000-000000000022'),
  ('sara-opencode', '00000000-0000-0000-0000-000000000023'),
  ('mock-agent', '00000000-0000-0000-0000-000000000024');
