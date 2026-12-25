-- What a customer's plan unlocks: one workspace for each user with a running
-- plan, with the plan's name and its seats. app/shared/delivery.ts writes it.

-- Auto-update updatedAt on row changes.
create or replace function touchUpdatedAt()
returns trigger
language plpgsql
as $$
begin
  new.updatedAt = now();
  return new;
end;
$$;

create table workspaces (
  id uuid primary key default uuidGenerateV7(),
  createdAt timestamptz not null default now(),
  updatedAt timestamptz not null default now(),
  userId uuid not null unique,
  planName text not null,
  seats integer not null
);

create trigger workspacesTouchUpdatedAt
  before update on workspaces
  for each row execute function touchUpdatedAt();

