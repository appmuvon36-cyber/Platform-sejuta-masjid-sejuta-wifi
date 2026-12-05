"""Content DTOs: news and program articles, gallery photos, uploaded images."""

from __future__ import annotations

import uuid
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from app.core.types import StrictModel

PostKind = Literal["news", "article"]
PostCategory = Literal["program", "ramadan", "mosque", "community", "technology", "announcement"]
PostStatus = Literal["draft", "published", "archived"]
GalleryStatus = Literal["published", "hidden"]

Slug = Annotated[str, Field(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=120)]
Title = Annotated[str, Field(min_length=5, max_length=160)]
Excerpt = Annotated[str, Field(min_length=10, max_length=300)]
Body = Annotated[str, Field(min_length=50, max_length=30000)]
AuthorName = Annotated[str, Field(min_length=2, max_length=120)]
PhotoTitle = Annotated[str, Field(min_length=3, max_length=120)]
Caption = Annotated[str, Field(max_length=500)]
Reason = Annotated[str, Field(min_length=5, max_length=300)]


class PostSummary(BaseModel):
    kind: PostKind
    slug: str
    title: str
    excerpt: str
    category: PostCategory
    author_name: str
    cover_url: str | None
    reading_minutes: int
    published_at: datetime


class PostDetail(PostSummary):
    body: str


class PostInput(StrictModel):
    kind: PostKind
    slug: Slug
    title: Title
    excerpt: Excerpt
    body: Body
    category: PostCategory
    author_name: AuthorName
    cover_media_id: uuid.UUID | None = None


class PostUpdate(StrictModel):
    slug: Slug | None = None
    title: Title | None = None
    excerpt: Excerpt | None = None
    body: Body | None = None
    category: PostCategory | None = None
    author_name: AuthorName | None = None
    cover_media_id: uuid.UUID | None = None
    remove_cover: bool = False


class AdminPostView(BaseModel):
    id: uuid.UUID
    kind: PostKind
    slug: str
    title: str
    excerpt: str
    body: str
    category: PostCategory
    author_name: str
    cover_media_id: uuid.UUID | None
    cover_url: str | None
    status: PostStatus
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime


class MediaView(BaseModel):
    id: uuid.UUID
    url: str
    mime_type: str
    file_size_bytes: int


class GalleryItemView(BaseModel):
    id: uuid.UUID
    mosque_id: uuid.UUID | None
    mosque_name: str | None
    mosque_slug: str | None
    title: str
    caption: str | None
    taken_on: date | None
    image_url: str
    created_at: datetime


class ManagedGalleryItemView(GalleryItemView):
    status: GalleryStatus
    hidden_reason: str | None


class GalleryItemUpdate(StrictModel):
    """Full replacement of the editable fields (omitted optional fields are cleared)."""

    title: PhotoTitle
    caption: Caption | None = None
    taken_on: date | None = None


class HideRequest(StrictModel):
    reason: Reason
