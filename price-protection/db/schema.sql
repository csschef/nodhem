create table batches (
  id bigint generated always as identity primary key,
  adjustment_type text not null check (adjustment_type in ('percent', 'amount', 'fixed')),
  adjustment_value numeric(10, 2) not null check (adjustment_value >= 0),
  direction text not null default 'decrease' check (direction in ('decrease', 'increase')),
  set_compare_at boolean not null default false,
  product_count integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'applied', 'partial', 'failed')),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table price_changes (
  id bigint generated always as identity primary key,
  batch_id bigint not null references batches (id),
  product_id text not null,
  variant_id text not null,
  old_price numeric(10, 2) not null,
  new_price numeric(10, 2) not null,
  old_compare_at numeric(10, 2),
  new_compare_at numeric(10, 2),
  created_at timestamptz not null default now()
);

create index price_changes_batch_idx on price_changes (batch_id);

create table protections (
  id bigint generated always as identity primary key,
  price_change_id bigint not null references price_changes (id),
  order_id text not null,
  order_name text not null,
  line_item_id text not null,
  customer_id text not null,
  quantity integer not null check (quantity > 0),
  paid_price numeric(10, 2) not null,
  amount numeric(10, 2) not null check (amount > 0),
  discount_id text,
  discount_code text,
  valid_from timestamptz not null,
  status text not null default 'active' check (status in ('active', 'disabled', 'used')),
  email_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (price_change_id, line_item_id)
);

create index protections_line_item_idx on protections (line_item_id);
create index protections_order_idx on protections (order_id);

create table log_entries (
  id bigint generated always as identity primary key,
  type text not null,
  message text not null,
  batch_id bigint references batches (id) on delete set null,
  protection_id bigint references protections (id) on delete set null,
  data jsonb,
  created_at timestamptz not null default now()
);

create index log_entries_created_idx on log_entries (created_at desc);

create table login_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  succeeded boolean not null,
  created_at timestamptz not null default now()
);

create index login_attempts_ip_created_idx on login_attempts (ip_hash, created_at);
