-- Content and media database test: news/articles publication, gallery photos
-- of the platform and of mosques, moderation and RLS under api_runtime.
-- Runs after 10_ and 20_ in the same disposable database and reuses their
-- helpers and fixtures (mosque_a is verified and public; support_op holds
-- support_operator; u_mosque_b belongs to another mosque organization).

\set ON_ERROR_STOP 1
\set QUIET 1
\o /dev/null

select tests.ok((select public from storage.buckets where id = 'mosque-documents') = false,
                'verification documents bucket is private');
select tests.ok((select public from storage.buckets where id = 'public-media') = true,
                'public images bucket is public');

-- ---------------------------------------------------------------------------
-- Posts
-- ---------------------------------------------------------------------------
select tests.login(tests.id('support_op'));
set role api_runtime;
with x as (
  insert into content.media (purpose, storage_object_path, mime_type, file_size_bytes, checksum_sha256, uploaded_by)
  values ('post_cover', 'post-cover/' || gen_random_uuid() || '.jpg', 'image/jpeg', 1000, repeat('a', 64),
          tests.id('support_op'))
  returning id)
select tests.put('cover', id) from x;
with x as (
  insert into content.posts (kind, slug, title, excerpt, body, category, author_name, cover_media_id, status)
  values ('news', 'berita-uji', 'Berita Uji Coba', 'Ringkasan berita uji coba.',
          repeat('Isi berita uji coba. ', 5), 'program', 'Tim Redaksi', tests.id('cover'), 'published')
  returning id, status)
select tests.put('post', id), tests.ok(status = 'draft', 'new posts always start as drafts') from x;
select tests.fails($$update content.posts set status = 'archived' where id = tests.id('post')$$,
                   'INVALID_STATE_TRANSITION', 'a draft cannot be archived');
update content.posts set status = 'published' where id = tests.id('post');
select tests.ok((select published_by from content.posts where id = tests.id('post')) = tests.id('support_op'),
                'publishing stamps the publisher');
select tests.fails($$insert into content.media (purpose, storage_object_path, mime_type, file_size_bytes,
                     checksum_sha256, uploaded_by)
                     values ('post_cover', '../etc/passwd', 'image/jpeg', 1, repeat('a', 64), tests.id('support_op'))$$,
                   'check constraint', 'object paths must be API generated');
reset role;

select tests.login(null);
set role api_runtime;
select tests.ok(tests.count('select 1 from content.posts where status = ''published''') = 1,
                'anonymous visitors read published posts');
select tests.fails($$insert into content.posts (kind, slug, title, excerpt, body, category, author_name)
                     values ('news', 'x-uji', 'Judul Uji', 'Ringkasan uji coba.', repeat('Isi. ', 20), 'program', 'Anon')$$,
                   'row-level security', 'anonymous visitors cannot write posts');
reset role;

select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
update content.posts set title = 'Diubah Masjid' where id = tests.id('post');
reset role;
select tests.ok((select title from content.posts where id = tests.id('post')) = 'Berita Uji Coba',
                'updates by mosque admins touch no posts');

-- ---------------------------------------------------------------------------
-- Gallery
-- ---------------------------------------------------------------------------
select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
with x as (
  insert into content.media (purpose, mosque_id, storage_object_path, mime_type, file_size_bytes, checksum_sha256,
                             uploaded_by)
  values ('gallery', tests.id('mosque_a'), 'gallery/' || gen_random_uuid() || '.webp', 'image/webp', 2000,
          repeat('b', 64), tests.id('u_mosque_a'))
  returning id)
select tests.put('photo_media', id) from x;
with x as (
  insert into content.gallery_items (mosque_id, media_id, title, caption, status, hidden_reason)
  values (tests.id('mosque_a'), tests.id('photo_media'), 'Kajian Subuh', 'Jamaah kajian subuh', 'hidden', 'coba sembunyi')
  returning id, status)
select tests.put('photo', id), tests.ok(status = 'published', 'new photos are published') from x;
select tests.fails($$update content.gallery_items set status = 'hidden', hidden_reason = 'disembunyikan sendiri'
                     where id = tests.id('photo')$$,
                   'FORBIDDEN', 'mosque admins cannot change moderation status');
select tests.fails($$insert into content.media (purpose, mosque_id, storage_object_path, mime_type, file_size_bytes,
                     checksum_sha256, uploaded_by)
                     values ('post_cover', null, 'post-cover/' || gen_random_uuid() || '.jpg', 'image/jpeg', 1,
                             repeat('c', 64), tests.id('u_mosque_a'))$$,
                   'row-level security', 'mosque admins cannot upload editorial covers');
reset role;

select tests.login(tests.id('u_mosque_b'));
set role api_runtime;
select tests.fails($$insert into content.media (purpose, mosque_id, storage_object_path, mime_type, file_size_bytes,
                     checksum_sha256, uploaded_by)
                     values ('gallery', tests.id('mosque_a'), 'gallery/' || gen_random_uuid() || '.jpg', 'image/jpeg', 1,
                             repeat('c', 64), tests.id('u_mosque_b'))$$,
                   'row-level security', 'another mosque cannot upload into Mosque A gallery');
delete from content.gallery_items where id = tests.id('photo');
reset role;
select tests.ok(tests.count('select 1 from content.gallery_items where id = tests.id(''photo'')') = 1,
                'another mosque cannot delete Mosque A photos');

select tests.login(null);
set role api_runtime;
select tests.ok(tests.count('select 1 from content.gallery_items') = 1,
                'photos of a public verified mosque are public');
reset role;

select tests.login(tests.id('support_op'));
set role api_runtime;
update content.gallery_items set status = 'hidden', hidden_reason = 'Foto memuat wajah anak' where id = tests.id('photo');
reset role;

select tests.login(tests.id('outsider'));
set role api_runtime;
select tests.ok(tests.count('select 1 from content.gallery_items') = 0, 'hidden photos are not public');
reset role;

select tests.login(tests.id('u_mosque_a'));
set role api_runtime;
select tests.ok(tests.count('select 1 from content.gallery_items') = 1, 'the mosque still sees its hidden photo');
select tests.fails($$update content.gallery_items set status = 'published', hidden_reason = null
                     where id = tests.id('photo')$$,
                   'FORBIDDEN', 'the mosque cannot restore a moderated photo');
delete from content.gallery_items where id = tests.id('photo');
delete from content.media where id = tests.id('photo_media');
select tests.ok(tests.count('select 1 from content.media where id = tests.id(''photo_media'')') = 0,
                'the mosque deletes its own photo and image record');
reset role;

\o
\echo 'ALL CONTENT DATABASE TESTS PASSED'
