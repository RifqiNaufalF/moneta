-- Moneta: whole IDR amounts, per-user ownership enforced by Postgres.
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Friend' check (length(display_name) between 1 and 50),
 inbound_token text not null unique default replace(gen_random_uuid()::text,'-',''),
 created_at timestamptz not null default now()
);
create table public.wallets (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 50),
 kind text not null check(kind in ('Bank','E-wallet','Cash')),
 opening_balance bigint not null default 0 check(abs(opening_balance)<=9000000000000),
 color text not null default '#E3F54C' check(color in ('#E3F54C','#FF72AD','#39FFF3','#A897F2')),
 created_at timestamptz not null default now(), unique(id,user_id)
);
create table public.goals (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 80),
 target_amount bigint not null check(target_amount between 1 and 9000000000000),
 saved_amount bigint not null default 0 check(saved_amount between 0 and target_amount),
 target_date date check(target_date between '1900-01-01' and '2100-12-31'),
 color text not null default '#E3F54C' check(color in ('#E3F54C','#FF72AD','#39FFF3','#A897F2')),
 created_at timestamptz not null default now()
);
create table public.email_receipts (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,
 provider_email_id text not null check(length(provider_email_id) between 1 and 200),
 subject text not null default '' check(length(subject)<=300),sender text not null default '' check(length(sender)<=300),
 merchant text not null default '' check(length(merchant)<=100), amount bigint check(amount between 1 and 9000000000000),
 occurred_on date not null check(occurred_on between '1900-01-01' and '2100-12-31'),
 status text not null default 'pending' check(status in ('pending','approved','dismissed')),
 body_text text not null default '' check(length(body_text)<=12000),parse_note text not null default '' check(length(parse_note)<=500),
 received_at timestamptz not null default now(),unique(user_id,provider_email_id),unique(id,user_id)
);
create table public.transactions (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references public.profiles(id) on delete cascade,
 wallet_id uuid not null,kind text not null check(kind in ('income','expense','transfer')),
 amount bigint not null check(amount between 1 and 9000000000000),
 category text not null check(category in ('Food & drinks','Shopping','Transport','Bills','Entertainment','Health','Travel','Other','Salary','Freelance','Refund','Other income','Transfer')),
 merchant text not null check(length(trim(merchant)) between 1 and 100),note text not null default '' check(length(note)<=500),
 occurred_on date not null check(occurred_on between '1900-01-01' and '2100-12-31'),
 direction smallint,transfer_id uuid,source_email_id uuid unique,created_at timestamptz not null default now(),
 foreign key(wallet_id,user_id) references public.wallets(id,user_id) on delete restrict,
 foreign key(source_email_id,user_id) references public.email_receipts(id,user_id) on delete restrict,
 check((kind='transfer' and direction in (-1,1) and transfer_id is not null and source_email_id is null) or (kind in ('income','expense') and direction is null and transfer_id is null)),
 unique(transfer_id,direction)
);
create index wallets_owner on public.wallets(user_id);
create index goals_owner on public.goals(user_id);
create index transactions_owner_date on public.transactions(user_id,occurred_on desc,created_at desc);
create index transactions_wallet on public.transactions(wallet_id);
create index receipts_owner_status on public.email_receipts(user_id,status,received_at desc);

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.goals enable row level security;
alter table public.transactions enable row level security;
alter table public.email_receipts enable row level security;
-- Explicit grants do not depend on project default privileges.
revoke all on public.profiles,public.wallets,public.goals,public.transactions,public.email_receipts from anon,authenticated;
grant select on public.profiles,public.wallets,public.goals,public.transactions,public.email_receipts to authenticated;
grant update(display_name) on public.profiles to authenticated;
grant insert,update,delete on public.wallets to authenticated;
grant insert,delete on public.goals to authenticated;
grant update(name,target_amount,target_date,color) on public.goals to authenticated;
grant insert,delete on public.transactions to authenticated;
grant update(wallet_id,kind,amount,category,merchant,note,occurred_on,direction) on public.transactions to authenticated;
grant update(status) on public.email_receipts to authenticated;
grant all on public.profiles,public.wallets,public.goals,public.transactions,public.email_receipts to service_role;
create policy profiles_read on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy wallets_owner on public.wallets for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy goals_read on public.goals for select to authenticated using(user_id=(select auth.uid()));
create policy goals_insert on public.goals for insert to authenticated with check(user_id=(select auth.uid()) and saved_amount=0);
create policy goals_update on public.goals for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy goals_delete on public.goals for delete to authenticated using(user_id=(select auth.uid()));
create policy transactions_read on public.transactions for select to authenticated using(user_id=(select auth.uid()));
create policy transactions_insert on public.transactions for insert to authenticated with check(user_id=(select auth.uid()) and kind in ('income','expense') and source_email_id is null);
create policy transactions_update on public.transactions for update to authenticated using(user_id=(select auth.uid()) and kind in ('income','expense')) with check(user_id=(select auth.uid()) and kind in ('income','expense'));
create policy transactions_delete on public.transactions for delete to authenticated using(user_id=(select auth.uid()) and kind in ('income','expense'));
create policy receipts_read on public.email_receipts for select to authenticated using(user_id=(select auth.uid()));
create policy receipts_dismiss on public.email_receipts for update to authenticated using(user_id=(select auth.uid()) and status='pending') with check(user_id=(select auth.uid()) and status='dismissed');

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,display_name) values(new.id,left(coalesce(nullif(split_part(new.email,'@',1),''),'Friend'),50));return new;
end;$$;
revoke all on function public.handle_new_user() from public,anon,authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- Existing auth users can sign in immediately after migration.
insert into public.profiles(id,display_name) select id,left(coalesce(nullif(split_part(email,'@',1),''),'Friend'),50) from auth.users on conflict(id) do nothing;

create function public.transfer_between_wallets(p_from uuid,p_to uuid,p_amount bigint,p_date date) returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid();new_transfer uuid:=gen_random_uuid();
begin
 if owner_id is null then raise exception 'Sign in first';end if;
 if p_from=p_to or p_amount is null or p_amount<1 or p_amount>9000000000000 then raise exception 'Invalid transfer';end if;
 -- Lock both wallets in deterministic order; deletion cannot race creation.
 perform id from public.wallets where id in(p_from,p_to) and user_id=owner_id order by id for update;
 if not exists(select 1 from public.wallets where id=p_from and user_id=owner_id) or not exists(select 1 from public.wallets where id=p_to and user_id=owner_id) then raise exception 'Wallet not found';end if;
 insert into public.transactions(user_id,wallet_id,kind,amount,category,merchant,occurred_on,direction,transfer_id) values
 (owner_id,p_from,'transfer',p_amount,'Transfer','Wallet transfer',p_date,-1,new_transfer),
 (owner_id,p_to,'transfer',p_amount,'Transfer','Wallet transfer',p_date,1,new_transfer);
 return new_transfer;
end;$$;
create function public.delete_transfer(p_transfer uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in first';end if;
 delete from public.transactions where transfer_id=p_transfer and user_id=auth.uid() and kind='transfer';
end;$$;
create function public.contribute_goal(p_goal uuid,p_amount bigint) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_amount is null or p_amount<1 or p_amount>9000000000000 then raise exception 'Invalid contribution';end if;
 update public.goals set saved_amount=saved_amount+p_amount where id=p_goal and user_id=auth.uid() and saved_amount+p_amount<=target_amount;
 if not found then raise exception 'Goal not found or contribution exceeds remaining target';end if;
end;$$;
create function public.approve_receipt(p_receipt uuid,p_wallet uuid,p_amount bigint,p_merchant text,p_category text,p_date date,p_note text default '') returns uuid language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid();receipt_status text;new_id uuid;
begin
 if owner_id is null then raise exception 'Sign in first';end if;
 select status into receipt_status from public.email_receipts where id=p_receipt and user_id=owner_id for update;
 if receipt_status is null or receipt_status<>'pending' then raise exception 'Receipt is unavailable or already reviewed';end if;
 if not exists(select 1 from public.wallets where id=p_wallet and user_id=owner_id) then raise exception 'Wallet not found';end if;
 insert into public.transactions(user_id,wallet_id,kind,amount,category,merchant,note,occurred_on,source_email_id) values(owner_id,p_wallet,'expense',p_amount,p_category,p_merchant,p_note,p_date,p_receipt) returning id into new_id;
 update public.email_receipts set status='approved' where id=p_receipt and user_id=owner_id;return new_id;
end;$$;
revoke all on function public.transfer_between_wallets(uuid,uuid,bigint,date),public.delete_transfer(uuid),public.contribute_goal(uuid,bigint),public.approve_receipt(uuid,uuid,bigint,text,text,date,text) from public,anon;
grant execute on function public.transfer_between_wallets(uuid,uuid,bigint,date),public.delete_transfer(uuid),public.contribute_goal(uuid,bigint),public.approve_receipt(uuid,uuid,bigint,text,text,date,text) to authenticated;
