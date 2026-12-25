-- The role names of this app, created here so they exist before the first
-- request: app/shared/access.ts names them in its role checks.

insert into auth.roles (name) values ('admin'), ('employee'), ('finance'), ('investor') on conflict (name) do nothing;
