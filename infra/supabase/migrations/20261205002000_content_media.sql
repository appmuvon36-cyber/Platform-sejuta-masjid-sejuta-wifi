-- 0020_content_media
-- Editorial news and program articles, the public and mosque photo gallery,
-- and the Storage buckets behind mosque verification documents and public
-- images. Content lives in the database instead of hardcoded pages (AGENTS.md §2).
-- Source: DATABASE_SCHEMA_v1.1 §6.3 (mosque_documents: metadata only, private
--         Storage); SYSTEM_ARCHITECTURE_v1.1 (private buckets by default,
--         short-lived signed URLs, MIME/size validation); RBAC_PERMISSION_MATRIX_v1.1 §2.

create schema if not exists content;
do $$
declare
  r text;
begin
  execute 'revoke all on schema content from public';
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on schema content from %I', r);
      execute format('alter default privileges in schema content revoke all on tables from %I', r);
      execute format('alter default privileges in schema content revoke all on functions from %I', r);
    end if;
  end loop;
  execute 'alter default privileges in schema content revoke execute on functions from public';
end
$$;
grant usage on schema content to api_runtime;

insert into app.permissions (key, description) values
  ('content.post.manage',      'Write, publish and retire news and program articles and platform gallery photos'),
  ('content.gallery.moderate', 'Hide or restore any gallery photo'),
  ('mosque.gallery.manage',    'Manage own mosque gallery photos');

insert into app.role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('support_operator', 'content.post.manage'),
  ('support_operator', 'content.gallery.moderate'),
  ('campaign_operator', 'content.gallery.moderate'),
  ('mosque_admin', 'mosque.gallery.manage'),
  ('mosque_operator', 'mosque.gallery.manage')
) as m(role_key, permission_key)
join app.roles r on r.key = m.role_key
join app.permissions p on p.key = m.permission_key;

-- ---------------------------------------------------------------------------
-- Storage buckets. Verification documents are private (signed URLs only);
-- public-media holds images that are shown on public pages.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('mosque-documents', 'mosque-documents', false, 10485760,
   array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('public-media', 'public-media', true, 5242880,
   array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function content.mosque_is_public(p_mosque uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from mosque.mosques m
    where m.id = p_mosque and m.public_visibility and m.verification_status = 'verified'
  )
$$;

create or replace function content.can_manage_mosque_gallery(p_mosque uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from mosque.mosques m
    where m.id = p_mosque and app.has_org_permission(m.organization_id, 'mosque.gallery.manage')
  )
$$;
revoke all on function content.mosque_is_public(uuid), content.can_manage_mosque_gallery(uuid) from public;
grant execute on function content.mosque_is_public(uuid), content.can_manage_mosque_gallery(uuid) to api_runtime;

-- ---------------------------------------------------------------------------
-- content.media: one row per uploaded public image. Object paths are chosen
-- by the API, never by the client.
-- ---------------------------------------------------------------------------
create table content.media (
  id                   uuid primary key default gen_random_uuid(),
  purpose              text not null check (purpose in ('post_cover', 'gallery')),
  mosque_id            uuid references mosque.mosques (id) on delete restrict,
  storage_bucket       text not null default 'public-media' check (storage_bucket = 'public-media'),
  storage_object_path  text not null check (storage_object_path ~ '^[a-z0-9-]+/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  mime_type            text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size_bytes      bigint not null check (file_size_bytes between 1 and 5242880),
  checksum_sha256      text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  uploaded_by          uuid not null references app.profiles (id),
  created_at           timestamptz not null default now(),
  unique (storage_bucket, storage_object_path)
);
create index media_mosque_idx on content.media (mosque_id) where mosque_id is not null;

-- ---------------------------------------------------------------------------
-- content.posts: news (berita) and program articles (artikel).
-- ---------------------------------------------------------------------------
create table content.posts (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null check (kind in ('news', 'article')),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  title           text not null check (char_length(title) between 5 and 160),
  excerpt         text not null check (char_length(excerpt) between 10 and 300),
  body            text not null check (char_length(body) between 50 and 30000),
  category        text not null check (category in ('program', 'ramadan', 'mosque', 'community',
                                                    'technology', 'announcement')),
  author_name     text not null check (char_length(author_name) between 2 and 120),
  cover_media_id  uuid references content.media (id) on delete restrict,
  status          text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at    timestamptz,
  published_by    uuid references app.profiles (id),
  created_by      uuid references app.profiles (id),
  updated_by      uuid references app.profiles (id),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (status = 'draft' or (published_at is not null and published_by is not null))
);
select app.make_mutable('content.posts');
create index posts_published_idx on content.posts (kind, status, published_at desc, id desc);

create or replace function content.prepare_post()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.cover_media_id is not null and not exists (
    select 1 from content.media where id = new.cover_media_id and purpose = 'post_cover'
  ) then
    raise exception 'VALIDATION_FAILED: cover image is not a post cover' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' then
    new.status := 'draft';
    new.published_at := null;
    new.published_by := null;
    return new;
  end if;
  if new.status is distinct from old.status then
    if (old.status, new.status) not in (('draft', 'published'), ('published', 'archived'), ('archived', 'published')) then
      raise exception 'INVALID_STATE_TRANSITION: % -> %', old.status, new.status using errcode = '55000';
    end if;
    if new.status = 'published' then
      new.published_at := coalesce(old.published_at, now());
      new.published_by := app.current_profile_id();
    end if;
    perform audit.record('content.post.' || new.status, 'post', new.id);
  end if;
  return new;
end
$$;
create trigger a_prepare_post before insert or update on content.posts
  for each row execute function content.prepare_post();

-- ---------------------------------------------------------------------------
-- content.gallery_items: platform photos (mosque_id null) and mosque photos.
-- Mosque photos are public once the mosque itself is public and verified.
-- ---------------------------------------------------------------------------
create table content.gallery_items (
  id             uuid primary key default gen_random_uuid(),
  mosque_id      uuid references mosque.mosques (id) on delete restrict,
  media_id       uuid not null unique references content.media (id) on delete restrict,
  title          text not null check (char_length(title) between 3 and 120),
  caption        text check (caption is null or char_length(caption) <= 500),
  taken_on       date check (taken_on is null or taken_on <= current_date),
  status         text not null default 'published' check (status in ('published', 'hidden')),
  hidden_reason  text check (hidden_reason is null or char_length(hidden_reason) between 5 and 300),
  created_by     uuid references app.profiles (id),
  updated_by     uuid references app.profiles (id),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check ((status = 'hidden') = (hidden_reason is not null))
);
select app.make_mutable('content.gallery_items');
create index gallery_items_mosque_idx on content.gallery_items (mosque_id, created_at desc, id desc);
create index gallery_items_public_idx on content.gallery_items (status, created_at desc, id desc);

create or replace function content.guard_gallery_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from content.media md
    where md.id = new.media_id and md.purpose = 'gallery' and md.mosque_id is not distinct from new.mosque_id
  ) then
    raise exception 'VALIDATION_FAILED: photo does not belong to this gallery' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' then
    new.status := 'published';
    new.hidden_reason := null;
    return new;
  end if;
  if new.mosque_id is distinct from old.mosque_id or new.media_id is distinct from old.media_id then
    raise exception 'VALIDATION_FAILED: gallery photo cannot be moved' using errcode = '22023';
  end if;
  if (new.status, new.hidden_reason) is distinct from (old.status, old.hidden_reason) then
    if not app.has_permission('content.gallery.moderate') then
      raise exception 'FORBIDDEN: only moderators can hide or restore photos' using errcode = '42501';
    end if;
    perform audit.record('content.gallery.' || new.status, 'gallery_item', new.id);
  end if;
  return new;
end
$$;
create trigger a_guard_gallery_item before insert or update on content.gallery_items
  for each row execute function content.guard_gallery_item();

-- ---------------------------------------------------------------------------
-- RLS and grants
-- ---------------------------------------------------------------------------
alter table content.media enable row level security;
alter table content.posts enable row level security;
alter table content.gallery_items enable row level security;

grant select, insert, delete on content.media to api_runtime;
create policy media_select on content.media for select to api_runtime using (true);
create policy media_delete on content.media for delete to api_runtime
  using ((mosque_id is null and app.has_permission('content.post.manage'))
         or (mosque_id is not null and content.can_manage_mosque_gallery(mosque_id)));
create policy media_insert on content.media for insert to api_runtime
  with check (uploaded_by = app.current_profile_id()
              and ((purpose = 'post_cover' and mosque_id is null and app.has_permission('content.post.manage'))
                   or (purpose = 'gallery' and mosque_id is null and app.has_permission('content.post.manage'))
                   or (purpose = 'gallery' and mosque_id is not null
                       and content.can_manage_mosque_gallery(mosque_id))));

grant select, insert on content.posts to api_runtime;
grant update (slug, title, excerpt, body, category, author_name, cover_media_id, status) on content.posts to api_runtime;
create policy posts_select on content.posts for select to api_runtime
  using (status = 'published' or app.has_permission('content.post.manage'));
create policy posts_insert on content.posts for insert to api_runtime
  with check (app.has_permission('content.post.manage'));
create policy posts_update on content.posts for update to api_runtime
  using (app.has_permission('content.post.manage')) with check (app.has_permission('content.post.manage'));

grant select, insert, delete on content.gallery_items to api_runtime;
grant update (title, caption, taken_on, status, hidden_reason) on content.gallery_items to api_runtime;
create policy gallery_select on content.gallery_items for select to api_runtime
  using ((status = 'published' and (mosque_id is null or content.mosque_is_public(mosque_id)))
         or app.has_permission('content.gallery.moderate')
         or (mosque_id is null and app.has_permission('content.post.manage'))
         or (mosque_id is not null and content.can_manage_mosque_gallery(mosque_id)));
create policy gallery_insert on content.gallery_items for insert to api_runtime
  with check ((mosque_id is null and app.has_permission('content.post.manage'))
              or (mosque_id is not null and content.can_manage_mosque_gallery(mosque_id)));
create policy gallery_update on content.gallery_items for update to api_runtime
  using (app.has_permission('content.gallery.moderate')
         or (mosque_id is null and app.has_permission('content.post.manage'))
         or (mosque_id is not null and content.can_manage_mosque_gallery(mosque_id)))
  with check (app.has_permission('content.gallery.moderate')
              or (mosque_id is null and app.has_permission('content.post.manage'))
              or (mosque_id is not null and content.can_manage_mosque_gallery(mosque_id)));
create policy gallery_delete on content.gallery_items for delete to api_runtime
  using ((mosque_id is null and app.has_permission('content.post.manage'))
         or (mosque_id is not null and content.can_manage_mosque_gallery(mosque_id)));

do $$
declare
  r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema content from %I', r);
      execute format('revoke all on all functions in schema content from %I', r);
    end if;
  end loop;
end
$$;
