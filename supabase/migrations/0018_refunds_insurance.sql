create table public.refunds(id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id), amount numeric(12,2) not null check(amount>0),
 reason text not null check(length(trim(reason))>0), by_user uuid default auth.uid(), created_at timestamptz not null default now());
create table public.insurance_records(id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id), insurer text not null, policy_no text not null,
 claim_amount numeric(12,2) not null check(claim_amount>=0),
 status text not null default 'submitted' check(status in('submitted','approved','rejected','settled')),
 created_at timestamptz not null default now());
alter table public.refunds enable row level security;
alter table public.insurance_records enable row level security;
create policy s on public.refunds for select using(public.has_any_role(array['accountant','super_admin']::public.app_role[]));
create policy own on public.refunds for select using(invoice_id in(select id from public.invoices));
create policy s on public.insurance_records for select using(public.has_any_role(array['accountant','super_admin']::public.app_role[]));
create policy own on public.insurance_records for select using(invoice_id in(select id from public.invoices));

-- payments now count net of refunds
create or replace function public.record_payment(p_invoice uuid,p_amount numeric,p_method text)
returns void language plpgsql security definer set search_path=public as $$
declare total numeric; net numeric;
begin
 if not has_any_role(array['accountant','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 perform 1 from invoices where id=p_invoice for update;
 if not found then raise exception 'Invoice not found'; end if;
 select coalesce(sum(qty*unit_price),0) into total from invoice_items where invoice_id=p_invoice;
 select coalesce((select sum(amount) from payments where invoice_id=p_invoice),0)-coalesce((select sum(amount) from refunds where invoice_id=p_invoice),0) into net;
 if net+round(p_amount,2)>total then raise exception 'Payment exceeds balance'; end if;
 insert into payments(invoice_id,amount,method) values(p_invoice,round(p_amount,2),p_method);
 if net+round(p_amount,2)=total then update invoices set status='paid' where id=p_invoice; end if;
end $$;

create function public.refund_payment(p_invoice uuid,p_amount numeric,p_reason text)
returns void language plpgsql security definer set search_path=public as $$
declare net numeric;
begin
 if not has_any_role(array['accountant','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 perform 1 from invoices where id=p_invoice for update;
 if not found then raise exception 'Invoice not found'; end if;
 select coalesce((select sum(amount) from payments where invoice_id=p_invoice),0)-coalesce((select sum(amount) from refunds where invoice_id=p_invoice),0) into net;
 if round(p_amount,2)>net then raise exception 'Refund exceeds amount paid'; end if;
 insert into refunds(invoice_id,amount,reason) values(p_invoice,round(p_amount,2),p_reason);
 update invoices set status='open' where id=p_invoice and status='paid';
end $$;

create function public.add_insurance(p_invoice uuid,p_insurer text,p_policy text,p_claim numeric)
returns void language plpgsql security definer set search_path=public as $$
begin
 if not has_any_role(array['accountant','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 insert into insurance_records(invoice_id,insurer,policy_no,claim_amount) values(p_invoice,trim(p_insurer),trim(p_policy),round(p_claim,2));
end $$;
