-- =====================================================================
-- Pallay Ruchulu — 10-minute WhatsApp order alerts
-- Run once in Supabase → SQL Editor, AFTER schema.sql.
--
-- BEFORE RUNNING, replace the two placeholders in STEP 2:
--   YOUR-SITE.vercel.app   -> your live Vercel address
--   PASTE-CRON-SECRET      -> the same value as CRON_SECRET in Vercel → Settings → Environment Variables
-- (Do NOT commit the filled-in version to GitHub.)
-- =====================================================================

-- STEP 1: remember which orders were already sent to the owner
alter table orders add column if not exists notified_at timestamptz;
create index if not exists orders_unnotified_idx on orders (created_at) where notified_at is null;
-- don't alert about orders placed before this feature existed
update orders set notified_at = now() where notified_at is null;

-- STEP 2: every 10 minutes, ask the website to send the list of new orders (it sends nothing if there are none)
-- If these two lines error, enable "pg_cron" and "pg_net" in Supabase → Database → Extensions, then run again.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'pallay-order-alerts';
select cron.schedule(
  'pallay-order-alerts',
  '*/10 * * * *',
  $job$
  select net.http_post(
    url     := 'https://YOUR-SITE.vercel.app/api/cron/digest',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', 'PASTE-CRON-SECRET'),
    body    := '{}'::jsonb
  );
  $job$
);

-- Check it is scheduled:            select jobname, schedule, active from cron.job;
-- See recent runs:                  select status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
-- Stop the alerts:                  select cron.unschedule('pallay-order-alerts');
