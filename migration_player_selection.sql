-- Run this once in Supabase SQL Editor after the original schema.
ALTER TABLE public.innings
  ADD COLUMN IF NOT EXISTS striker_id UUID REFERENCES public.players(id),
  ADD COLUMN IF NOT EXISTS non_striker_id UUID REFERENCES public.players(id),
  ADD COLUMN IF NOT EXISTS bowler_id UUID REFERENCES public.players(id);
