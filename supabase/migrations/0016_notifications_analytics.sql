create table public.notifications(id uuid primary key default gen_random_uuid(),
 user_id uuid not null, title text not null, body text not null default '',
 read boolean not null default false, created_at timestamptz not null default now());
create index on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
create policy own on public.notifications for select using(user_id=auth.uid());

create function public.mark_notifications_read() returns void language sql security definer set search_path=public as
$$ update notifications set read=true where user_id=auth.uid() and not read $$;

create function public.notify_patient(p_patient uuid,p_title text,p_body text) returns void
language sql security definer set search_path=public as
$$ insert into notifications(user_id,title,body) select user_id,p_title,p_body from patients where id=p_patient and user_id is not null $$;
revoke all on function public.notify_patient(uuid,text,text) from public, anon, authenticated;

create function public.trg_appt_notify() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='INSERT' then perform notify_patient(new.patient_id,'Appointment booked','Appointment '||new.appointment_code||' is booked.');
 elsif new.status is distinct from old.status then perform notify_patient(new.patient_id,'Appointment '||new.status::text,'Appointment '||new.appointment_code||' is now '||new.status::text||'.'); end if;
 return new;
end $$;
create trigger appt_notify after insert or update on public.appointments for each row execute function public.trg_appt_notify();

create function public.trg_lab_notify() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status='published' and old.status<>'published' then perform notify_patient(new.patient_id,'Report available','Your '||new.test_name||' result is ready.'); end if;
 return new;
end $$;
create trigger lab_notify after update on public.lab_orders for each row execute function public.trg_lab_notify();

create function public.trg_payment_notify() returns trigger language plpgsql security definer set search_path=public as $$
begin
 perform notify_patient((select patient_id from invoices where id=new.invoice_id),'Payment recorded','A payment of INR '||new.amount||' was recorded.');
 return new;
end $$;
create trigger payment_notify after insert on public.payments for each row execute function public.trg_payment_notify();

-- Real counts only, from live tables; super admin only.
create function public.analytics_summary(p_from date,p_to date) returns jsonb
language plpgsql security definer set search_path=public as $$
begin
 if not has_role('super_admin') then raise exception 'Not allowed'; end if;
 return jsonb_build_object(
  'patients_total',(select count(*) from patients),
  'patients_new',(select count(*) from patients where created_at::date between p_from and p_to),
  'appointments_by_status',coalesce((select jsonb_object_agg(s,n) from (select status::text s,count(*) n from appointments where slot_start::date between p_from and p_to group by 1) x),'{}'),
  'invoiced_inr',(select coalesce(sum(qty*unit_price),0) from invoice_items i join invoices v on v.id=i.invoice_id where v.created_at::date between p_from and p_to),
  'collected_inr',(select coalesce(sum(amount),0) from payments where created_at::date between p_from and p_to),
  'beds_total',(select count(*) from beds),
  'beds_occupied',(select count(*) from admissions where discharged_at is null),
  'lab_orders_by_status',coalesce((select jsonb_object_agg(s,n) from (select status s,count(*) n from lab_orders where created_at::date between p_from and p_to group by 1) x),'{}'),
  'low_stock_items',(select count(*) from inventory_items where quantity<=reorder_level));
end $$;
