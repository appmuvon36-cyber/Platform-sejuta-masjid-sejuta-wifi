"""Request and response DTOs for support tickets and help articles (API_CONTRACTS §11)."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

TicketCategory = Literal[
    "account",
    "campaign",
    "household_interest",
    "isp_job",
    "service",
    "sponsorship",
    "finance",
    "privacy",
    "technical",
    "feedback",
    "other",
]
Priority = Literal["low", "normal", "high", "urgent"]
TicketStatus = Literal["open", "in_progress", "waiting_requester", "resolved", "closed"]
EventType = Literal["message", "internal_note", "status_change", "assignment"]
ArticleKind = Literal["faq", "guide", "announcement"]
ArticleTopic = Literal[
    "program",
    "household",
    "mosque",
    "isp",
    "sponsor",
    "account",
    "privacy",
    "technical",
    "maintenance",
]
Audience = Literal["public", "mosque", "isp", "sponsor"]
ArticleStatus = Literal["draft", "published", "archived"]

Body = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]
Summary = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=1000)]


class _Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class TicketCreate(_Input):
    subject: Annotated[str, StringConstraints(min_length=5, max_length=160)]
    category: TicketCategory
    message: Body
    organization_id: uuid.UUID | None = None
    related_campaign_id: uuid.UUID | None = None


class MessageCreate(_Input):
    body: Body
    internal: bool = False


class TicketStatusChange(_Input):
    status: Literal["in_progress", "waiting_requester", "closed"]


class Resolve(_Input):
    resolution_summary: Summary


class PriorityChange(_Input):
    priority: Priority


class Rating(_Input):
    rating: Annotated[int, Field(ge=1, le=5)]


class ArticleInput(_Input):
    kind: ArticleKind
    slug: Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=120)]
    title: Annotated[str, StringConstraints(min_length=5, max_length=160)]
    summary: Annotated[str, StringConstraints(max_length=300)] | None = None
    body: Annotated[str, StringConstraints(min_length=10, max_length=20000)]
    topic: ArticleTopic
    audience: Audience = "public"


class TicketView(BaseModel):
    id: uuid.UUID
    ticket_number: str
    subject: str
    category: TicketCategory
    priority: Priority
    status: TicketStatus
    requester_name: str | None
    is_mine: bool
    assigned_to: uuid.UUID | None
    assigned_to_name: str | None
    assigned_at: datetime | None
    related_campaign_id: uuid.UUID | None
    first_response_at: datetime | None
    resolved_at: datetime | None
    resolution_summary: str | None
    satisfaction_rating: int | None
    closed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class TicketEventView(BaseModel):
    id: uuid.UUID
    event_type: EventType
    visibility: Literal["public", "internal"]
    body: str | None
    from_status: str | None
    to_status: str | None
    author_role: Literal["requester", "support", "system"]
    author_name: str | None
    created_at: datetime


class TicketDetail(BaseModel):
    ticket: TicketView
    events: list[TicketEventView]


class StatusCount(BaseModel):
    status: TicketStatus
    count: int


class SupportSummary(BaseModel):
    by_status: list[StatusCount]
    unassigned_open: int
    assigned_to_me: int
    urgent_open: int
    median_first_response_minutes: int | None
    average_rating: float | None


class ArticleView(BaseModel):
    id: uuid.UUID
    kind: ArticleKind
    slug: str
    title: str
    summary: str | None
    body: str
    topic: ArticleTopic
    audience: Audience
    status: ArticleStatus
    published_at: datetime | None
    updated_at: datetime


class PublicArticleView(BaseModel):
    kind: ArticleKind
    slug: str
    title: str
    summary: str | None
    body: str
    topic: ArticleTopic
    audience: Audience
    published_at: datetime
