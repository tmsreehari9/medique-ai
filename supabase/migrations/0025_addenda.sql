-- Finalised consultations stay locked. Corrections are separate, signed, append-only addenda.
create table public.consultation_addenda(id uuid primary key default gen_random_uuid(),
 consultation_id uuid not null references public.consultations(id),
 author_id uuid not null default auth.uid(),
 note text not null check(length(trim(note))>0), created_at timestamptz not null default now());
create index on public.consultation_addenda(consultation_id, created_at);
alter table public.consultation_addenda enable row level security;
create policy staff on public.consultation_addenda for select using(public.has_any_role(array['doctor','nurse']::public.app_role[]));
create policy own on public.consultation_addenda for select using(exists(select 1 from public.consultations c where c.id=consultation_id and public.owns_patient(c.patient_id)));

create function public.add_addendum(p_consultation uuid,p_note text) returns void
language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from consultations c join doctors d on d.id=c.doctor_id
  where c.id=p_consultation and c.status='final' and d.user_id=auth.uid()) then
  raise exception 'Only the authoring doctor can add an addendum to a finalised consultation';
 end if;
 insert into consultation_addenda(consultation_id,note) values(p_consultation,trim(p_note));
 insert into audit_logs(actor_id,action,table_name,record_id) values(auth.uid(),'addendum_added','consultation_addenda',p_consultation::text);
end $$;
