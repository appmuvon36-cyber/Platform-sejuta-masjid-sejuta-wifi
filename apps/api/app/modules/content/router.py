"""Editorial content and photo galleries.

* ``/public/posts`` and ``/public/gallery``: published news, program
  articles and photos (anonymous).
* ``/admin/content``: writing and publishing posts, cover images, platform
  photos and moderation (``content.post.manage`` / ``content.gallery.moderate``).
* ``/mosques/{id}/gallery``: a mosque's own photos (``mosque.gallery.manage``).

Images are uploaded as the raw request body, checked by magic bytes and stored
in the public ``public-media`` bucket under an API-generated path.
"""

from __future__ import annotations

import math
import uuid
from datetime import date
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path, Query, Request, Response, status
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, Pagination, envelope
from app.core.errors import NotFound, ValidationFailed
from app.core.pagination import as_datetime, as_uuid, decode_cursor, next_cursor
from app.core.rate_limit import PUBLIC_SEARCH_PER_IP, UPLOAD_PER_ACTOR
from app.core.services import Services
from app.core.storage import PUBLIC_MEDIA_BUCKET
from app.core.uploads import IMAGE_MAX_BYTES, IMAGE_TYPES, read_upload
from app.modules.audit.service import record_success
from app.modules.content.schemas import (
    AdminPostView,
    GalleryItemUpdate,
    GalleryItemView,
    GalleryStatus,
    HideRequest,
    ManagedGalleryItemView,
    MediaView,
    PostCategory,
    PostDetail,
    PostInput,
    PostKind,
    PostStatus,
    PostSummary,
    PostUpdate,
)
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import (
    ActorDep,
    ServicesDep,
    ensure_permission,
    require_permission,
)
from app.modules.mosque import repository as mosque_repo

public_router = APIRouter(prefix="/public", tags=["content"])
admin_router = APIRouter(prefix="/admin/content", tags=["content"])
mosque_router = APIRouter(prefix="/mosques/{mosque_id}/gallery", tags=["content"])

PostManager = Annotated[Actor, Depends(require_permission("content.post.manage"))]
GalleryModerator = Annotated[Actor, Depends(require_permission("content.gallery.moderate"))]

_WORDS_PER_MINUTE = 200

_POST = """
select p.id, p.kind, p.slug, p.title, p.excerpt, p.body, p.category, p.author_name,
       p.cover_media_id, md.storage_object_path as cover_path, p.status, p.published_at,
       p.created_at, p.updated_at
  from content.posts p
  left join content.media md on md.id = p.cover_media_id
"""

_GALLERY = """
select g.id, g.mosque_id, m.name as mosque_name, m.slug as mosque_slug, g.title, g.caption,
       g.taken_on, md.storage_object_path as image_path, g.status, g.hidden_reason, g.created_at
  from content.gallery_items g
  join content.media md on md.id = g.media_id
  left join mosque.mosques m on m.id = g.mosque_id
"""


def _contains(query: str | None) -> str | None:
    if query is None:
        return None
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def _url(services: Services, path: str | None) -> str | None:
    return services.storage.public_url(PUBLIC_MEDIA_BUCKET, path) if path else None


def _minutes(body: str) -> int:
    return max(1, math.ceil(len(body.split()) / _WORDS_PER_MINUTE))


def _summary(services: Services, row: Row) -> dict[str, Any]:
    return {
        "kind": row["kind"],
        "slug": row["slug"],
        "title": row["title"],
        "excerpt": row["excerpt"],
        "category": row["category"],
        "author_name": row["author_name"],
        "cover_url": _url(services, row["cover_path"]),
        "reading_minutes": _minutes(row["body"]),
        "published_at": row["published_at"],
    }


def _admin_post(services: Services, row: Row) -> AdminPostView:
    return AdminPostView.model_validate({**row, "cover_url": _url(services, row["cover_path"])})


def _gallery(services: Services, row: Row) -> dict[str, Any]:
    return {**row, "image_url": _url(services, row["image_path"])}


async def _store_image(
    services: Services, request: Request, actor: Actor, purpose: str, mosque_id: uuid.UUID | None
) -> tuple[Row, str]:
    """Validate and store the raw image body; returns the content.media row and path."""
    await services.limiter.hit(UPLOAD_PER_ACTOR, str(actor.profile_id))
    max_bytes = min(IMAGE_MAX_BYTES, services.settings.max_upload_bytes)
    upload = await read_upload(request, IMAGE_TYPES, max_bytes)
    prefix = "post-cover" if purpose == "post_cover" else "gallery"
    path = f"{prefix}/{uuid.uuid4()}.{upload.extension}"
    await services.storage.upload(PUBLIC_MEDIA_BUCKET, path, upload.data, upload.mime_type)
    try:
        with domain_errors():
            async with services.db.transaction(actor.token.claims) as conn:
                result = await conn.execute(
                    "insert into content.media (purpose, mosque_id, storage_object_path, mime_type,"
                    " file_size_bytes, checksum_sha256, uploaded_by)"
                    " values (%(purpose)s, %(mosque)s, %(path)s, %(mime)s, %(size)s, %(sha)s,"
                    " %(actor)s)"
                    " returning id, mime_type, file_size_bytes",
                    {
                        "purpose": purpose,
                        "mosque": mosque_id,
                        "path": path,
                        "mime": upload.mime_type,
                        "size": upload.size,
                        "sha": upload.sha256,
                        "actor": actor.profile_id,
                    },
                )
                row = await result.fetchone()
                if row is None:
                    raise NotFound()
    except BaseException:
        await services.storage.delete(PUBLIC_MEDIA_BUCKET, path)
        raise
    return row, path


async def _create_gallery_item(
    services: Services,
    request: Request,
    actor: Actor,
    mosque_id: uuid.UUID | None,
    title: str,
    caption: str | None,
    taken_on: date | None,
) -> ManagedGalleryItemView:
    fields = GalleryItemUpdate(title=title, caption=caption or None, taken_on=taken_on)
    media, path = await _store_image(services, request, actor, "gallery", mosque_id)
    try:
        with domain_errors():
            async with services.db.transaction(actor.token.claims) as conn:
                result = await conn.execute(
                    "insert into content.gallery_items"
                    " (mosque_id, media_id, title, caption, taken_on)"
                    " values (%(mosque)s, %(media)s, %(title)s, %(caption)s, %(taken_on)s)"
                    " returning id",
                    {"mosque": mosque_id, "media": media["id"], **fields.model_dump()},
                )
                created = await result.fetchone()
                if created is None:
                    raise NotFound()
                await record_success(
                    conn,
                    services,
                    request,
                    actor,
                    action="content.gallery.create",
                    resource_type="gallery_item",
                    resource_id=created["id"],
                )
                row = await _gallery_row(conn, created["id"])
    except BaseException:
        await _discard_media(services, actor, media["id"], path)
        raise
    return ManagedGalleryItemView.model_validate(_gallery(services, row))


async def _discard_media(services: Services, actor: Actor, media_id: uuid.UUID, path: str) -> None:
    async with services.db.transaction(actor.token.claims) as conn:
        await conn.execute("delete from content.media where id = %s", (media_id,))
    await services.storage.delete(PUBLIC_MEDIA_BUCKET, path)


async def _gallery_row(conn: AsyncConnection[Row], item_id: uuid.UUID) -> Row:
    result = await conn.execute(_GALLERY + " where g.id = %s", (item_id,))
    row = await result.fetchone()
    if row is None:
        raise NotFound()
    return row


# --- public -----------------------------------------------------------------------


@public_router.get("/posts")
async def list_posts(
    request: Request,
    services: ServicesDep,
    kind: PostKind | None = None,
    category: PostCategory | None = None,
    q: Annotated[str | None, Query(min_length=2, max_length=80)] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 12,
    cursor: Annotated[str | None, Query(max_length=256)] = None,
) -> Envelope[list[PostSummary]]:
    if q is not None:
        await services.limiter.hit(PUBLIC_SEARCH_PER_IP, services.client_ip(request))
    after = decode_cursor(cursor, (as_datetime, as_uuid)) if cursor else None
    async with services.db.transaction() as conn:
        result = await conn.execute(
            _POST + " where p.status = 'published'"
            "   and (%(kind)s::text is null or p.kind = %(kind)s::text)"
            "   and (%(category)s::text is null or p.category = %(category)s::text)"
            "   and (%(q)s::text is null"
            "        or p.title ilike %(pattern)s or p.excerpt ilike %(pattern)s)"
            "   and (%(after_at)s::timestamptz is null"
            "        or (p.published_at, p.id) < (%(after_at)s::timestamptz, %(after_id)s::uuid))"
            " order by p.published_at desc, p.id desc limit %(limit)s",
            {
                "kind": kind,
                "category": category,
                "q": q,
                "pattern": _contains(q),
                "after_at": after[0] if after else None,
                "after_id": after[1] if after else None,
                "limit": limit + 1,
            },
        )
        rows = await result.fetchall()
    return envelope(
        [PostSummary.model_validate(_summary(services, r)) for r in rows[:limit]],
        Pagination(limit=limit, next_cursor=next_cursor(rows, limit, ("published_at", "id"))),
    )


@public_router.get("/posts/{slug}")
async def get_post(
    slug: Annotated[str, Path(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=120)],
    services: ServicesDep,
) -> Envelope[PostDetail]:
    async with services.db.transaction() as conn:
        result = await conn.execute(
            _POST + " where p.slug = %s and p.status = 'published'", (slug,)
        )
        row = await result.fetchone()
    if row is None:
        raise NotFound()
    return envelope(PostDetail.model_validate({**_summary(services, row), "body": row["body"]}))


@public_router.get("/gallery")
async def list_public_gallery(
    services: ServicesDep,
    mosque_id: uuid.UUID | None = None,
    limit: Annotated[int, Query(ge=1, le=60)] = 24,
    cursor: Annotated[str | None, Query(max_length=256)] = None,
) -> Envelope[list[GalleryItemView]]:
    """Published photos; RLS keeps out hidden photos and non-public mosques."""
    after = decode_cursor(cursor, (as_datetime, as_uuid)) if cursor else None
    async with services.db.transaction() as conn:
        result = await conn.execute(
            _GALLERY + " where g.status = 'published'"
            "   and (%(mosque)s::uuid is null or g.mosque_id = %(mosque)s::uuid)"
            "   and (%(after_at)s::timestamptz is null"
            "        or (g.created_at, g.id) < (%(after_at)s::timestamptz, %(after_id)s::uuid))"
            " order by g.created_at desc, g.id desc limit %(limit)s",
            {
                "mosque": mosque_id,
                "after_at": after[0] if after else None,
                "after_id": after[1] if after else None,
                "limit": limit + 1,
            },
        )
        rows = await result.fetchall()
    return envelope(
        [GalleryItemView.model_validate(_gallery(services, r)) for r in rows[:limit]],
        Pagination(limit=limit, next_cursor=next_cursor(rows, limit, ("created_at", "id"))),
    )


# --- admin: posts -------------------------------------------------------------------


@admin_router.get("/posts")
async def admin_list_posts(
    services: ServicesDep,
    actor: PostManager,
    kind: PostKind | None = None,
    status_filter: Annotated[PostStatus | None, Query(alias="status")] = None,
) -> Envelope[list[AdminPostView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        result = await conn.execute(
            _POST + " where (%(kind)s::text is null or p.kind = %(kind)s::text)"
            "   and (%(status)s::text is null or p.status = %(status)s::text)"
            " order by p.updated_at desc, p.id desc limit 200",
            {"kind": kind, "status": status_filter},
        )
        rows = await result.fetchall()
    return envelope([_admin_post(services, r) for r in rows])


async def _post_row(conn: AsyncConnection[Row], post_id: uuid.UUID) -> Row:
    result = await conn.execute(_POST + " where p.id = %s", (post_id,))
    row = await result.fetchone()
    if row is None:
        raise NotFound()
    return row


@admin_router.post("/posts", status_code=status.HTTP_201_CREATED)
async def admin_create_post(
    body: PostInput, request: Request, services: ServicesDep, actor: PostManager
) -> Envelope[AdminPostView]:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            result = await conn.execute(
                "insert into content.posts"
                " (kind, slug, title, excerpt, body, category, author_name,"
                " cover_media_id)"
                " values (%(kind)s, %(slug)s, %(title)s, %(excerpt)s, %(body)s, %(category)s,"
                " %(author_name)s, %(cover_media_id)s) returning id",
                body.model_dump(),
            )
            created = await result.fetchone()
            if created is None:
                raise NotFound()
            await record_success(
                conn,
                services,
                request,
                actor,
                action="content.post.create",
                resource_type="post",
                resource_id=created["id"],
            )
            return envelope(_admin_post(services, await _post_row(conn, created["id"])))


@admin_router.patch("/posts/{post_id}")
async def admin_update_post(
    post_id: uuid.UUID,
    body: PostUpdate,
    request: Request,
    services: ServicesDep,
    actor: PostManager,
) -> Envelope[AdminPostView]:
    if body.remove_cover and body.cover_media_id is not None:
        raise ValidationFailed(
            details=[{"field": "cover_media_id", "issue": "conflicts with remove_cover"}]
        )
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            result = await conn.execute(
                "update content.posts set"
                "  slug = coalesce(%(slug)s, slug),"
                "  title = coalesce(%(title)s, title),"
                "  excerpt = coalesce(%(excerpt)s, excerpt),"
                "  body = coalesce(%(body)s, body),"
                "  category = coalesce(%(category)s, category),"
                "  author_name = coalesce(%(author_name)s, author_name),"
                "  cover_media_id = case when %(remove_cover)s then null"
                "                        else coalesce(%(cover_media_id)s, cover_media_id) end"
                " where id = %(id)s returning id",
                {**body.model_dump(), "id": post_id},
            )
            if await result.fetchone() is None:
                raise NotFound()
            await record_success(
                conn,
                services,
                request,
                actor,
                action="content.post.update",
                resource_type="post",
                resource_id=post_id,
            )
            return envelope(_admin_post(services, await _post_row(conn, post_id)))


async def _set_post_status(
    services: Services, actor: Actor, post_id: uuid.UUID, new_status: PostStatus
) -> AdminPostView:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            result = await conn.execute(
                "update content.posts set status = %s where id = %s returning id",
                (new_status, post_id),
            )
            if await result.fetchone() is None:
                raise NotFound()
            return _admin_post(services, await _post_row(conn, post_id))


@admin_router.post("/posts/{post_id}/publish")
async def admin_publish_post(
    post_id: uuid.UUID, services: ServicesDep, actor: PostManager
) -> Envelope[AdminPostView]:
    return envelope(await _set_post_status(services, actor, post_id, "published"))


@admin_router.post("/posts/{post_id}/archive")
async def admin_archive_post(
    post_id: uuid.UUID, services: ServicesDep, actor: PostManager
) -> Envelope[AdminPostView]:
    return envelope(await _set_post_status(services, actor, post_id, "archived"))


@admin_router.post("/media", status_code=status.HTTP_201_CREATED)
async def admin_upload_cover(
    request: Request, services: ServicesDep, actor: PostManager
) -> Envelope[MediaView]:
    """Upload a post cover image. The body is the raw JPEG, PNG or WebP file."""
    row, path = await _store_image(services, request, actor, "post_cover", None)
    return envelope(
        MediaView(
            id=row["id"],
            url=services.storage.public_url(PUBLIC_MEDIA_BUCKET, path),
            mime_type=row["mime_type"],
            file_size_bytes=row["file_size_bytes"],
        )
    )


# --- admin: platform gallery and moderation -----------------------------------------


@admin_router.get("/gallery")
async def admin_list_gallery(
    services: ServicesDep,
    actor: GalleryModerator,
    status_filter: Annotated[GalleryStatus | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=60)] = 30,
    cursor: Annotated[str | None, Query(max_length=256)] = None,
) -> Envelope[list[ManagedGalleryItemView]]:
    after = decode_cursor(cursor, (as_datetime, as_uuid)) if cursor else None
    async with services.db.transaction(actor.token.claims) as conn:
        result = await conn.execute(
            _GALLERY + " where (%(status)s::text is null or g.status = %(status)s::text)"
            "   and (%(after_at)s::timestamptz is null"
            "        or (g.created_at, g.id) < (%(after_at)s::timestamptz, %(after_id)s::uuid))"
            " order by g.created_at desc, g.id desc limit %(limit)s",
            {
                "status": status_filter,
                "after_at": after[0] if after else None,
                "after_id": after[1] if after else None,
                "limit": limit + 1,
            },
        )
        rows = await result.fetchall()
    return envelope(
        [ManagedGalleryItemView.model_validate(_gallery(services, r)) for r in rows[:limit]],
        Pagination(limit=limit, next_cursor=next_cursor(rows, limit, ("created_at", "id"))),
    )


@admin_router.post("/gallery", status_code=status.HTTP_201_CREATED)
async def admin_create_gallery_item(
    request: Request,
    services: ServicesDep,
    actor: PostManager,
    title: Annotated[str, Query(min_length=3, max_length=120)],
    caption: Annotated[str | None, Query(max_length=500)] = None,
    taken_on: date | None = None,
) -> Envelope[ManagedGalleryItemView]:
    """Add a platform photo. The body is the raw image file."""
    return envelope(
        await _create_gallery_item(services, request, actor, None, title, caption, taken_on)
    )


async def _moderate(
    services: Services,
    request: Request,
    actor: Actor,
    item_id: uuid.UUID,
    new_status: GalleryStatus,
    reason: str | None,
) -> ManagedGalleryItemView:
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            result = await conn.execute(
                "update content.gallery_items set status = %s, hidden_reason = %s"
                " where id = %s returning id",
                (new_status, reason, item_id),
            )
            if await result.fetchone() is None:
                raise NotFound()
            await record_success(
                conn,
                services,
                request,
                actor,
                action=f"content.gallery.{new_status}",
                resource_type="gallery_item",
                resource_id=item_id,
            )
            row = await _gallery_row(conn, item_id)
    return ManagedGalleryItemView.model_validate(_gallery(services, row))


@admin_router.post("/gallery/{item_id}/hide")
async def admin_hide_gallery_item(
    item_id: uuid.UUID,
    body: HideRequest,
    request: Request,
    services: ServicesDep,
    actor: GalleryModerator,
) -> Envelope[ManagedGalleryItemView]:
    return envelope(await _moderate(services, request, actor, item_id, "hidden", body.reason))


@admin_router.post("/gallery/{item_id}/restore")
async def admin_restore_gallery_item(
    item_id: uuid.UUID, request: Request, services: ServicesDep, actor: GalleryModerator
) -> Envelope[ManagedGalleryItemView]:
    return envelope(await _moderate(services, request, actor, item_id, "published", None))


# --- mosque gallery ------------------------------------------------------------------


async def _mosque_gate(
    services: Services, request: Request, actor: Actor, mosque_id: uuid.UUID
) -> None:
    async with services.db.transaction(actor.token.claims) as conn:
        mosque = await mosque_repo.get_mosque(conn, mosque_id)
    if mosque is None:
        raise NotFound()
    await ensure_permission(
        services, request, actor, "mosque.gallery.manage", organization_id=mosque["organization_id"]
    )


@mosque_router.get("")
async def list_mosque_gallery(
    mosque_id: uuid.UUID, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[list[ManagedGalleryItemView]]:
    await _mosque_gate(services, request, actor, mosque_id)
    async with services.db.transaction(actor.token.claims) as conn:
        result = await conn.execute(
            _GALLERY + " where g.mosque_id = %s order by g.created_at desc, g.id desc limit 200",
            (mosque_id,),
        )
        rows = await result.fetchall()
    return envelope([ManagedGalleryItemView.model_validate(_gallery(services, r)) for r in rows])


@mosque_router.post("", status_code=status.HTTP_201_CREATED)
async def create_mosque_gallery_item(
    mosque_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
    title: Annotated[str, Query(min_length=3, max_length=120)],
    caption: Annotated[str | None, Query(max_length=500)] = None,
    taken_on: date | None = None,
) -> Envelope[ManagedGalleryItemView]:
    """Add a photo to the mosque gallery. The body is the raw image file."""
    await _mosque_gate(services, request, actor, mosque_id)
    return envelope(
        await _create_gallery_item(services, request, actor, mosque_id, title, caption, taken_on)
    )


@mosque_router.put("/{item_id}")
async def update_mosque_gallery_item(
    mosque_id: uuid.UUID,
    item_id: uuid.UUID,
    body: GalleryItemUpdate,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Envelope[ManagedGalleryItemView]:
    await _mosque_gate(services, request, actor, mosque_id)
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            result = await conn.execute(
                "update content.gallery_items set title = %(title)s, caption = %(caption)s,"
                " taken_on = %(taken_on)s"
                " where id = %(id)s and mosque_id = %(mosque)s returning id",
                {**body.model_dump(), "id": item_id, "mosque": mosque_id},
            )
            if await result.fetchone() is None:
                raise NotFound()
            row = await _gallery_row(conn, item_id)
    return envelope(ManagedGalleryItemView.model_validate(_gallery(services, row)))


@mosque_router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_mosque_gallery_item(
    mosque_id: uuid.UUID,
    item_id: uuid.UUID,
    request: Request,
    services: ServicesDep,
    actor: ActorDep,
) -> Response:
    await _mosque_gate(services, request, actor, mosque_id)
    with domain_errors():
        async with services.db.transaction(actor.token.claims) as conn:
            result = await conn.execute(
                "delete from content.gallery_items where id = %s and mosque_id = %s"
                " returning media_id",
                (item_id, mosque_id),
            )
            deleted = await result.fetchone()
            if deleted is None:
                raise NotFound()
            media = await conn.execute(
                "delete from content.media where id = %s returning storage_object_path",
                (deleted["media_id"],),
            )
            removed = await media.fetchone()
            await record_success(
                conn,
                services,
                request,
                actor,
                action="content.gallery.delete",
                resource_type="gallery_item",
                resource_id=item_id,
            )
    if removed is not None:
        await services.storage.delete(PUBLIC_MEDIA_BUCKET, removed["storage_object_path"])
    return Response(status_code=status.HTTP_204_NO_CONTENT)
