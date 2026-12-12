create table public.invoices(id uuid primary key default gen_random_uuid(),
 patient_id uuid not null references public.patients(id),
 status text not null default 'open' check(status in('open','paid')),
 created_by uuid default auth.uid(), created_at timestamptz not null default now());
create table public.invoice_items(id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id) on delete cascade,
 description text not null, qty int not null check(qty>0), unit_price numeric(12,2) not null check(unit_price>=0));
create table public.payments(id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references public.invoices(id),
 amount numeric(12,2) not null check(amount>0), method text not null check(method in('cash','card','upi','insurance')),
 recorded_by uuid default auth.uid(), created_at timestamptz not null default now());
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.payments enable row level security;
create policy staff on public.invoices for select using(public.has_any_role(array['accountant','super_admin']::public.app_role[]));
create policy own on public.invoices for select using(patient_id in(select id from public.patients where user_id=auth.uid()));
create policy staff on public.invoice_items for select using(public.has_any_role(array['accountant','super_admin']::public.app_role[]));
create policy own on public.invoice_items for select using(invoice_id in(select id from public.invoices));
create policy staff on public.payments for select using(public.has_any_role(array['accountant','super_admin']::public.app_role[]));
create policy own on public.payments for select using(invoice_id in(select id from public.invoices));

create function public.create_invoice(p_patient_code text,p_description text,p_qty int,p_price numeric)
returns uuid language plpgsql security definer set search_path=public as $$
declare pid uuid; iid uuid;
begin
 if not has_any_role(array['accountant','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 select id into pid from patients where patient_code=p_patient_code;
 if pid is null then raise exception 'Patient not found'; end if;
 insert into invoices(patient_id) values(pid) returning id into iid;
 insert into invoice_items(invoice_id,description,qty,unit_price) values(iid,p_description,p_qty,round(p_price,2));
 return iid;
end $$;

-- manual record of money received; no gateway confirmation is implied
create function public.record_payment(p_invoice uuid,p_amount numeric,p_method text)
returns void language plpgsql security definer set search_path=public as $$
declare total numeric; paid numeric;
begin
 if not has_any_role(array['accountant','super_admin']::app_role[]) then raise exception 'Not allowed'; end if;
 perform 1 from invoices where id=p_invoice for update;
 if not found then raise exception 'Invoice not found'; end if;
 select coalesce(sum(qty*unit_price),0) into total from invoice_items where invoice_id=p_invoice;
 select coalesce(sum(amount),0) into paid from payments where invoice_id=p_invoice;
 if paid+round(p_amount,2)>total then raise exception 'Payment exceeds balance'; end if;
 insert into payments(invoice_id,amount,method) values(p_invoice,round(p_amount,2),p_method);
 if paid+round(p_amount,2)=total then update invoices set status='paid' where id=p_invoice; end if;
end $$;
