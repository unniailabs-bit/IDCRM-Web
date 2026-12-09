-- QA-038: helpdesk_tickets.status and updated_at.
-- The website's "Student tickets" inbox (commit 9b61015) and the parent app use these two columns.
-- Production already has them; no migration in the repo created them, so fresh databases did not.
-- Safe to run anywhere, any number of times: it only adds a column that is missing and changes
-- nothing where the column already exists (its type, default and data stay as they are).

ALTER TABLE public.helpdesk_tickets ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'open';
ALTER TABLE public.helpdesk_tickets ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW();
