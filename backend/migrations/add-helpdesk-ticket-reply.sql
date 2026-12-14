-- NEW-17: a school can reply when it closes a parent's helpdesk ticket; the parent app shows the reply.
-- Two new columns, both empty for existing tickets. Run BEFORE deploying the main API that uses them.
-- Safe to run anywhere, any number of times: it only adds columns that are missing. The apps and
-- website already in use ignore the new columns, so running it early changes nothing for users.

ALTER TABLE public.helpdesk_tickets ADD COLUMN IF NOT EXISTS school_reply TEXT;
ALTER TABLE public.helpdesk_tickets ADD COLUMN IF NOT EXISTS replied_at TIMESTAMP WITHOUT TIME ZONE;
