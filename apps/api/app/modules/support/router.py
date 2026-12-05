"""Support tickets and help articles (API_CONTRACTS §11).

* ``/support/tickets``: any signed-in user's own tickets; support operators
  may also open any ticket and act on it.
* ``/admin/support``: the operator queue, summary and article management.
* ``/public/help/articles``: published FAQ, guides and announcements.
"""

from __future__ import annotations

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path, Query, Request, status
from psycopg import AsyncConnection

from app.core.database import Row
from app.core.db_errors import domain_errors
from app.core.envelope import Envelope, envelope
from app.core.errors import Forbidden
from app.core.rate_limit import TICKET_CREATE_PER_ACTOR, TICKET_MESSAGE_PER_ACTOR
from app.core.services import Services
from app.modules.audit.service import record_success
from app.modules.identity.actor import Actor
from app.modules.identity.dependencies import ActorDep, ServicesDep, require_permission
from app.modules.support import repository as repo
from app.modules.support.schemas import (
    ArticleInput,
    ArticleKind,
    ArticleStatus,
    ArticleTopic,
    ArticleView,
    Audience,
    MessageCreate,
    Priority,
    PriorityChange,
    PublicArticleView,
    Rating,
    Resolve,
    StatusCount,
    SupportSummary,
    TicketCreate,
    TicketDetail,
    TicketEventView,
    TicketStatus,
    TicketStatusChange,
    TicketView,
)

router = APIRouter(prefix="/support/tickets", tags=["support"])
admin_router = APIRouter(prefix="/admin/support", tags=["support"])
public_router = APIRouter(prefix="/public/help/articles", tags=["support"])

QueueReader = Annotated[Actor, Depends(require_permission("support.ticket.read_scoped"))]
TicketManager = Annotated[Actor, Depends(require_permission("support.ticket.manage"))]
ArticleManager = Annotated[Actor, Depends(require_permission("support.article.manage"))]


async def _detail(conn: AsyncConnection[Row], actor: Actor, ticket_id: uuid.UUID) -> TicketDetail:
    ticket = await repo.get_ticket(conn, actor.profile_id, ticket_id)
    events = await repo.ticket_events(conn, ticket_id)
    return TicketDetail(
        ticket=TicketView.model_validate(ticket),
        events=[TicketEventView.model_validate(e) for e in events],
    )


async def _change(
    services: Services, actor: Actor, ticket_id: uuid.UUID, column: str, value: object
) -> TicketDetail:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.update_ticket(conn, ticket_id, column, value)
        return await _detail(conn, actor, ticket_id)


# --- own tickets and shared ticket actions ------------------------------------------


@router.get("")
async def list_own_tickets(services: ServicesDep, actor: ActorDep) -> Envelope[list[TicketView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.list_own_tickets(conn, actor.profile_id)
    return envelope([TicketView.model_validate(r) for r in rows])


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_ticket(
    body: TicketCreate, request: Request, services: ServicesDep, actor: ActorDep
) -> Envelope[TicketDetail]:
    await services.limiter.hit(TICKET_CREATE_PER_ACTOR, str(actor.profile_id))
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            ticket_id = await repo.insert_ticket(
                conn, body.model_dump(mode="python", exclude={"message"})
            )
            await repo.insert_event(conn, ticket_id, "message", body.message)
        await record_success(
            conn,
            services,
            request,
            actor,
            action="support.ticket.create",
            resource_type="ticket",
            resource_id=ticket_id,
        )
        return envelope(await _detail(conn, actor, ticket_id))


@router.get("/{ticket_id}")
async def get_ticket(
    ticket_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[TicketDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        return envelope(await _detail(conn, actor, ticket_id))


@router.post("/{ticket_id}/messages", status_code=status.HTTP_201_CREATED)
async def add_message(
    ticket_id: uuid.UUID, body: MessageCreate, services: ServicesDep, actor: ActorDep
) -> Envelope[TicketDetail]:
    await services.limiter.hit(TICKET_MESSAGE_PER_ACTOR, str(actor.profile_id))
    if body.internal and not actor.has_permission("support.ticket.manage"):
        raise Forbidden()
    async with services.db.transaction(actor.token.claims) as conn:
        await repo.get_ticket(conn, actor.profile_id, ticket_id)
        with domain_errors():
            await repo.insert_event(
                conn, ticket_id, "internal_note" if body.internal else "message", body.body
            )
        return envelope(await _detail(conn, actor, ticket_id))


@router.post("/{ticket_id}/reopen")
async def reopen_ticket(
    ticket_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[TicketDetail]:
    return envelope(await _change(services, actor, ticket_id, "status", "open"))


@router.post("/{ticket_id}/close")
async def close_ticket(
    ticket_id: uuid.UUID, services: ServicesDep, actor: ActorDep
) -> Envelope[TicketDetail]:
    return envelope(await _change(services, actor, ticket_id, "status", "closed"))


@router.post("/{ticket_id}/rating")
async def rate_ticket(
    ticket_id: uuid.UUID, body: Rating, services: ServicesDep, actor: ActorDep
) -> Envelope[TicketDetail]:
    return envelope(await _change(services, actor, ticket_id, "satisfaction_rating", body.rating))


# --- operator actions ----------------------------------------------------------------


@router.post("/{ticket_id}/assign")
async def assign_to_me(
    ticket_id: uuid.UUID, services: ServicesDep, actor: TicketManager
) -> Envelope[TicketDetail]:
    return envelope(await _change(services, actor, ticket_id, "assigned_to", actor.profile_id))


@router.post("/{ticket_id}/unassign")
async def unassign(
    ticket_id: uuid.UUID, services: ServicesDep, actor: TicketManager
) -> Envelope[TicketDetail]:
    return envelope(await _change(services, actor, ticket_id, "assigned_to", None))


@router.post("/{ticket_id}/status")
async def change_status(
    ticket_id: uuid.UUID, body: TicketStatusChange, services: ServicesDep, actor: TicketManager
) -> Envelope[TicketDetail]:
    return envelope(await _change(services, actor, ticket_id, "status", body.status))


@router.post("/{ticket_id}/priority")
async def change_priority(
    ticket_id: uuid.UUID, body: PriorityChange, services: ServicesDep, actor: TicketManager
) -> Envelope[TicketDetail]:
    return envelope(await _change(services, actor, ticket_id, "priority", body.priority))


@router.post("/{ticket_id}/resolve")
async def resolve_ticket(
    ticket_id: uuid.UUID, body: Resolve, services: ServicesDep, actor: TicketManager
) -> Envelope[TicketDetail]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.resolve_ticket(conn, ticket_id, body.resolution_summary)
        return envelope(await _detail(conn, actor, ticket_id))


@admin_router.get("/tickets")
async def ticket_queue(
    services: ServicesDep,
    actor: QueueReader,
    status_filter: Annotated[TicketStatus | None, Query(alias="status")] = None,
    priority: Priority | None = None,
    assignment: Literal["any", "me", "unassigned"] = "any",
    q: Annotated[str | None, Query(min_length=2, max_length=80)] = None,
) -> Envelope[list[TicketView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.queue(
            conn,
            actor.profile_id,
            status=status_filter,
            priority=priority,
            assignment=assignment,
            query=q,
        )
    return envelope([TicketView.model_validate(r) for r in rows])


@admin_router.get("/summary")
async def support_summary(services: ServicesDep, actor: QueueReader) -> Envelope[SupportSummary]:
    async with services.db.transaction(actor.token.claims) as conn:
        by_status, row = await repo.summary(conn, actor.profile_id)
    median = row["median_first_response_minutes"]
    rating = row["average_rating"]
    return envelope(
        SupportSummary(
            by_status=[StatusCount.model_validate(r) for r in by_status],
            unassigned_open=row["unassigned_open"],
            assigned_to_me=row["assigned_to_me"],
            urgent_open=row["urgent_open"],
            median_first_response_minutes=round(median) if median is not None else None,
            average_rating=round(float(rating), 2) if rating is not None else None,
        )
    )


# --- articles --------------------------------------------------------------------------


@public_router.get("")
async def list_published_articles(
    services: ServicesDep,
    kind: ArticleKind | None = None,
    topic: ArticleTopic | None = None,
    audience: Audience | None = None,
    q: Annotated[str | None, Query(min_length=2, max_length=80)] = None,
) -> Envelope[list[PublicArticleView]]:
    async with services.db.transaction() as conn:
        rows = await repo.published_articles(
            conn, kind=kind, topic=topic, audience=audience, query=q
        )
    return envelope([PublicArticleView.model_validate(r) for r in rows])


@public_router.get("/{slug}")
async def get_published_article(
    slug: Annotated[str, Path(pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$", max_length=120)],
    services: ServicesDep,
) -> Envelope[PublicArticleView]:
    async with services.db.transaction() as conn:
        return envelope(PublicArticleView.model_validate(await repo.published_article(conn, slug)))


@admin_router.get("/articles")
async def list_articles(
    services: ServicesDep,
    actor: ArticleManager,
    status_filter: Annotated[ArticleStatus | None, Query(alias="status")] = None,
) -> Envelope[list[ArticleView]]:
    async with services.db.transaction(actor.token.claims) as conn:
        rows = await repo.all_articles(conn, status_filter)
    return envelope([ArticleView.model_validate(r) for r in rows])


@admin_router.post("/articles", status_code=status.HTTP_201_CREATED)
async def create_article(
    body: ArticleInput, services: ServicesDep, actor: ArticleManager
) -> Envelope[ArticleView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            article_id = await repo.insert_article(
                conn, actor.profile_id, body.model_dump(mode="python")
            )
        return envelope(ArticleView.model_validate(await repo.get_article(conn, article_id)))


@admin_router.put("/articles/{article_id}")
async def update_article(
    article_id: uuid.UUID, body: ArticleInput, services: ServicesDep, actor: ArticleManager
) -> Envelope[ArticleView]:
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.update_article(conn, article_id, body.model_dump(mode="python"))
        return envelope(ArticleView.model_validate(await repo.get_article(conn, article_id)))


@admin_router.post("/articles/{article_id}/{action}")
async def change_article_status(
    article_id: uuid.UUID,
    action: Literal["publish", "archive"],
    services: ServicesDep,
    actor: ArticleManager,
) -> Envelope[ArticleView]:
    target = "published" if action == "publish" else "archived"
    async with services.db.transaction(actor.token.claims) as conn:
        with domain_errors():
            await repo.set_article_status(conn, article_id, target)
        return envelope(ArticleView.model_validate(await repo.get_article(conn, article_id)))
