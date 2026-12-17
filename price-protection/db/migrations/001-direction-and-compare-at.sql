alter table batches
  add column direction text not null default 'decrease' check (direction in ('decrease', 'increase')),
  add column set_compare_at boolean not null default false;

alter table batches drop constraint batches_status_check;
alter table batches
  add constraint batches_status_check check (status in ('pending', 'applied', 'partial', 'failed'));

alter table price_changes
  add column old_compare_at numeric(10, 2),
  add column new_compare_at numeric(10, 2);
