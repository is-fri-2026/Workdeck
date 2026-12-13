-- ADM-5, A-28: a company deletion is logged. The new value is committed here,
-- before part 2 creates the functions that write it.

alter type public.activity_action add value 'company_deleted';
