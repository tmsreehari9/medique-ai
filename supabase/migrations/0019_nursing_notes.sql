-- Append-only: there is no update or delete policy, and writes go through one function.
create table public.nursing_notes(id uuid primary key default gen_random_uuid(),
 admission_id uuid not null references public.admissions(id),
 note text not null check(length(trim(note))>0), by_user uuid not null default auth.uid(),
 created_at timestamptz not null default now());
create index on public.nursing_notes(admission_id, created_at desc);
alter table public.nursing_notes enable row level security;
create policy s on public.nursing_notes for select using(public.has_any_role(array['nurse','doctor']::public.app_role[]));
create function public.add_nursing_note(p_admission uuid,p_note text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not has_any_role(array['nurse','doctor']::app_role[]) then raise exception 'Not allowed'; end if;
 perform 1 from admissions where id=p_admission and discharged_at is null;
 if not found then raise exception 'No active admission'; end if;
 insert into nursing_notes(admission_id,note) values(p_admission,trim(p_note));
 insert into audit_logs(actor_id,action,table_name,record_id) values(auth.uid(),'nursing_note_added','nursing_notes',p_admission::text);
end $$;
