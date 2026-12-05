import { apiPage, apiRequest, query, type Page } from './http';
import type {
  AdminPostView,
  GalleryItemUpdate,
  GalleryItemView,
  ManagedGalleryItemView,
  MediaView,
  PostDetail,
  PostInput,
  PostSummary,
  PostUpdate,
} from './generated';

export type PostKind = PostSummary['kind'];
export type PostCategory = PostSummary['category'];
export type PostStatus = AdminPostView['status'];

/** Image types accepted by the photo and cover upload endpoints (max 5 MB). */
export const IMAGE_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const IMAGE_UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

export interface PostFilter {
  kind?: PostKind;
  category?: PostCategory;
  q?: string;
  cursor?: string | null;
  limit?: number;
}

export function listPosts(filter: PostFilter = {}, signal?: AbortSignal): Promise<Page<PostSummary>> {
  return apiPage<PostSummary>(
    `/public/posts${query({
      kind: filter.kind,
      category: filter.category,
      q: filter.q,
      limit: filter.limit,
      cursor: filter.cursor,
    })}`,
    signal,
  );
}

export function getPost(slug: string, signal?: AbortSignal): Promise<PostDetail> {
  return apiRequest<PostDetail>(`/public/posts/${encodeURIComponent(slug)}`, { signal });
}

export function listPublicGallery(
  filter: { mosqueId?: string; cursor?: string | null; limit?: number } = {},
  signal?: AbortSignal,
): Promise<Page<GalleryItemView>> {
  return apiPage<GalleryItemView>(
    `/public/gallery${query({ mosque_id: filter.mosqueId, limit: filter.limit, cursor: filter.cursor })}`,
    signal,
  );
}

// --- admin: posts and platform photos -------------------------------------------------

export function adminListPosts(
  filter: { kind?: PostKind; status?: PostStatus } = {},
  signal?: AbortSignal,
): Promise<AdminPostView[]> {
  return apiRequest<AdminPostView[]>(`/admin/content/posts${query({ kind: filter.kind, status: filter.status })}`, {
    signal,
  });
}

export function adminCreatePost(body: PostInput): Promise<AdminPostView> {
  return apiRequest<AdminPostView>('/admin/content/posts', { method: 'POST', body });
}

export function adminUpdatePost(id: string, body: PostUpdate): Promise<AdminPostView> {
  return apiRequest<AdminPostView>(`/admin/content/posts/${encodeURIComponent(id)}`, { method: 'PATCH', body });
}

export function adminPublishPost(id: string): Promise<AdminPostView> {
  return apiRequest<AdminPostView>(`/admin/content/posts/${encodeURIComponent(id)}/publish`, { method: 'POST' });
}

export function adminArchivePost(id: string): Promise<AdminPostView> {
  return apiRequest<AdminPostView>(`/admin/content/posts/${encodeURIComponent(id)}/archive`, { method: 'POST' });
}

export function adminUploadCover(file: Blob): Promise<MediaView> {
  return apiRequest<MediaView>('/admin/content/media', { method: 'POST', file });
}

export interface PhotoFields {
  title: string;
  caption?: string | null;
  takenOn?: string | null;
}

function photoQuery(fields: PhotoFields): string {
  return query({ title: fields.title, caption: fields.caption ?? undefined, taken_on: fields.takenOn ?? undefined });
}

export function adminListGallery(
  filter: { status?: ManagedGalleryItemView['status']; cursor?: string | null } = {},
  signal?: AbortSignal,
): Promise<Page<ManagedGalleryItemView>> {
  return apiPage<ManagedGalleryItemView>(
    `/admin/content/gallery${query({ status: filter.status, cursor: filter.cursor })}`,
    signal,
  );
}

export function adminAddPlatformPhoto(file: Blob, fields: PhotoFields): Promise<ManagedGalleryItemView> {
  return apiRequest<ManagedGalleryItemView>(`/admin/content/gallery${photoQuery(fields)}`, { method: 'POST', file });
}

export function adminHidePhoto(id: string, reason: string): Promise<ManagedGalleryItemView> {
  return apiRequest<ManagedGalleryItemView>(`/admin/content/gallery/${encodeURIComponent(id)}/hide`, {
    method: 'POST',
    body: { reason },
  });
}

export function adminRestorePhoto(id: string): Promise<ManagedGalleryItemView> {
  return apiRequest<ManagedGalleryItemView>(`/admin/content/gallery/${encodeURIComponent(id)}/restore`, {
    method: 'POST',
  });
}

// --- mosque gallery --------------------------------------------------------------------

export function listMosqueGallery(mosqueId: string, signal?: AbortSignal): Promise<ManagedGalleryItemView[]> {
  return apiRequest<ManagedGalleryItemView[]>(`/mosques/${encodeURIComponent(mosqueId)}/gallery`, { signal });
}

export function addMosquePhoto(mosqueId: string, file: Blob, fields: PhotoFields): Promise<ManagedGalleryItemView> {
  return apiRequest<ManagedGalleryItemView>(`/mosques/${encodeURIComponent(mosqueId)}/gallery${photoQuery(fields)}`, {
    method: 'POST',
    file,
  });
}

export function updateMosquePhoto(
  mosqueId: string,
  itemId: string,
  body: GalleryItemUpdate,
): Promise<ManagedGalleryItemView> {
  return apiRequest<ManagedGalleryItemView>(
    `/mosques/${encodeURIComponent(mosqueId)}/gallery/${encodeURIComponent(itemId)}`,
    { method: 'PUT', body },
  );
}

export async function deleteMosquePhoto(mosqueId: string, itemId: string): Promise<void> {
  await apiRequest<null>(`/mosques/${encodeURIComponent(mosqueId)}/gallery/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
}
