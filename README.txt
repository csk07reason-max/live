CRICKET LIVE PRO — Setup Guide

1) Extract this ZIP.
2) Open config.js and confirm the Supabase URL and anon/publishable key.
3) Upload the folder contents to Cloudflare Pages (or serve locally using a static server).
4) In Supabase Authentication > Users, create an admin user with email and password.
   Add user metadata:
     username = Rahul2356
     full_name = Rahul Barman
5) In SQL Editor run:
     UPDATE public.profiles SET role='admin' WHERE username='Rahul2356';
   If username metadata was not set, update by the actual Auth user UUID:
     UPDATE public.profiles SET username='Rahul2356', full_name='Rahul Barman', role='admin'
     WHERE id='YOUR_AUTH_USER_UUID';
6) Sign in on index.html using the Auth email and password.

IMPORTANT SCHEMA NOTE:
This website uses the tables created by the previous CRICKET LIVE PRO SQL:
profiles, teams, players, matches, match_players, innings, deliveries,
batting_stats, bowling_stats, fall_of_wickets, match_events, broadcast_settings.

The scoring app stores current striker/non-striker/bowler selection in browser localStorage.
The original innings table from the previous SQL does not include current-player columns.
IMPORTANT: Run migration_player_selection.sql in Supabase SQL Editor before scoring.
It adds striker_id, non_striker_id and bowler_id to innings. The Admin and Overlay
both read/write these columns, so the selected players sync across devices.

SECURITY:
- Never expose a service_role or secret key in frontend code.
- The anon/publishable key is expected to be public, but RLS policies must be correct.
- The prior SQL's public SELECT policies mean match/player data is publicly readable.
- For production, add Storage bucket policies for team-logos, player-photos and match-assets.
- The overlay page uses public SELECT access and does not need an admin login.

LIMITATIONS IN THIS STARTER:
- Admin sign-in requires Supabase Auth email/password. "Rahul2356" is a profile username, not a Supabase Auth login identifier.
- Team/player photos are entered as public image URLs; Storage upload UI is not included yet.
- This starter covers common scoring actions. Validate score rules and correct any unusual dismissal/extras combinations before official use.
- Player selection is stored in innings and syncs across devices after the migration is run.
