-- Add 'day' and 'year' values to the recap_period enum so daily and yearly recaps can be saved.
alter type public.recap_period add value if not exists 'day' before 'week';
alter type public.recap_period add value if not exists 'year' after 'month';
