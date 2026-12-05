"""SQL for support tickets and help articles (DATABASE_SCHEMA_v1.1 §17).

Ticket state, assignment rules, requester rights and internal-note visibility
are enforced by ``20261205001900_support_notifications.sql``.
"""

from __future__ import annotations

import uuid
from typing import Any

from psycopg import AsyncConnection

from app.core.database import Row
from app.core.rows import found

_TICKET = (
    "select t.id, t.ticket_number, t.subject, t.category, t.priority, t.status,"
    " support.requester_display_name(t.id) as requester_name,"
    " t.requester_profile_id = %(actor)s as is_mine, t.assigned_to,"
    " app.staff_display_name(t.assigned_to) as assigned_to_name, t.assigned_at,"
    " t.related_campaign_id, t.first_response_at, t.resolved_at, t.resolution_summary,"
    " t.satisfaction_rating, t.closed_at, t.created_at, t.updated_at"
    " from support.tickets t"
)

_ARTICLE = (
    "select id, kind, slug, title, summary, body, topic, audience, status, published_at,"
    " updated_at from support.articles"
)


def _contains(query: str | None) -> str | None:
    if query is None:
        return None
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


async def insert_ticket(conn: AsyncConnection[Row], values: dict[str, Any]) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into support.tickets (requester_profile_id, organization_id, subject, category,"
        " related_campaign_id) values (app.current_profile_id(), %(organization_id)s,"
        " %(subject)s, %(category)s, %(related_campaign_id)s) returning id",
        values,
    )
    ticket_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return ticket_id


async def insert_event(
    conn: AsyncConnection[Row], ticket_id: uuid.UUID, event_type: str, body: str
) -> None:
    # Visibility and author are set by the database from the actor's role.
    await conn.execute(
        "insert into support.ticket_events (ticket_id, event_type, visibility, body)"
        " values (%s, %s, 'public', %s)",
        (ticket_id, event_type, body),
    )


async def list_own_tickets(conn: AsyncConnection[Row], actor: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(
        _TICKET + " where t.requester_profile_id = %(actor)s"
        " order by (t.status in ('resolved', 'closed')), t.updated_at desc limit 200",
        {"actor": actor},
    )
    return list(await cursor.fetchall())


async def queue(
    conn: AsyncConnection[Row],
    actor: uuid.UUID,
    *,
    status: str | None,
    priority: str | None,
    assignment: str,
    query: str | None,
) -> list[Row]:
    cursor = await conn.execute(
        _TICKET + " where (%(status)s::text is null or t.status = %(status)s)"
        "   and (%(status)s::text is not null or t.status <> 'closed')"
        "   and (%(priority)s::text is null or t.priority = %(priority)s)"
        "   and (%(assignment)s = 'any'"
        "        or (%(assignment)s = 'me' and t.assigned_to = %(actor)s)"
        "        or (%(assignment)s = 'unassigned' and t.assigned_to is null))"
        "   and (%(query)s::text is null or t.ticket_number ilike %(pattern)s"
        "        or t.subject ilike %(pattern)s)"
        " order by case t.priority when 'urgent' then 0 when 'high' then 1 when 'normal' then 2"
        "          else 3 end, t.created_at limit 200",
        {
            "actor": actor,
            "status": status,
            "priority": priority,
            "assignment": assignment,
            "query": query,
            "pattern": _contains(query),
        },
    )
    return list(await cursor.fetchall())


async def get_ticket(conn: AsyncConnection[Row], actor: uuid.UUID, ticket_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_TICKET + " where t.id = %(id)s", {"actor": actor, "id": ticket_id})
    return found(await cursor.fetchone())


async def ticket_events(conn: AsyncConnection[Row], ticket_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(
        "select e.id, e.event_type, e.visibility, e.body, e.from_status, e.to_status,"
        " case when e.author_profile_id is null then 'system'"
        "      when e.author_profile_id = t.requester_profile_id then 'requester'"
        "      else 'support' end as author_role,"
        " case when e.author_profile_id = t.requester_profile_id"
        "      then support.requester_display_name(t.id)"
        "      else app.staff_display_name(e.author_profile_id) end as author_name,"
        " e.created_at"
        " from support.ticket_events e join support.tickets t on t.id = e.ticket_id"
        " where e.ticket_id = %s order by e.created_at, e.id",
        (ticket_id,),
    )
    return list(await cursor.fetchall())


async def update_ticket(
    conn: AsyncConnection[Row], ticket_id: uuid.UUID, column: str, value: Any
) -> None:
    statements = {
        "status": "update support.tickets set status = %s where id = %s returning id",
        "priority": "update support.tickets set priority = %s where id = %s returning id",
        "assigned_to": "update support.tickets set assigned_to = %s where id = %s returning id",
        "satisfaction_rating": (
            "update support.tickets set satisfaction_rating = %s where id = %s returning id"
        ),
    }
    cursor = await conn.execute(statements[column], (value, ticket_id))
    found(await cursor.fetchone())


async def resolve_ticket(conn: AsyncConnection[Row], ticket_id: uuid.UUID, summary: str) -> None:
    cursor = await conn.execute(
        "update support.tickets set status = 'resolved', resolution_summary = %s"
        " where id = %s returning id",
        (summary, ticket_id),
    )
    found(await cursor.fetchone())


async def summary(conn: AsyncConnection[Row], actor: uuid.UUID) -> tuple[list[Row], Row]:
    cursor = await conn.execute(
        "select status, count(*) as count from support.tickets group by status order by status"
    )
    by_status = list(await cursor.fetchall())
    cursor = await conn.execute(
        "select count(*) filter (where assigned_to is null and status in ('open', 'in_progress'))"
        "   as unassigned_open,"
        " count(*) filter (where assigned_to = %s and status not in ('resolved', 'closed'))"
        "   as assigned_to_me,"
        " count(*) filter (where priority = 'urgent' and status not in ('resolved', 'closed'))"
        "   as urgent_open,"
        " percentile_cont(0.5) within group (order by extract(epoch from"
        "   (first_response_at - created_at)) / 60) filter (where first_response_at is not null)"
        "   as median_first_response_minutes,"
        " avg(satisfaction_rating) as average_rating"
        " from support.tickets",
        (actor,),
    )
    return by_status, found(await cursor.fetchone())


# --- articles ------------------------------------------------------------------


async def published_articles(
    conn: AsyncConnection[Row],
    *,
    kind: str | None,
    topic: str | None,
    audience: str | None,
    query: str | None,
) -> list[Row]:
    cursor = await conn.execute(
        _ARTICLE + " where status = 'published'"
        "   and (%(kind)s::text is null or kind = %(kind)s)"
        "   and (%(topic)s::text is null or topic = %(topic)s)"
        "   and (%(audience)s::text is null or audience = %(audience)s)"
        "   and (%(query)s::text is null or title ilike %(pattern)s or summary ilike %(pattern)s"
        "        or body ilike %(pattern)s)"
        " order by published_at desc limit 100",
        {
            "kind": kind,
            "topic": topic,
            "audience": audience,
            "query": query,
            "pattern": _contains(query),
        },
    )
    return list(await cursor.fetchall())


async def published_article(conn: AsyncConnection[Row], slug: str) -> Row:
    cursor = await conn.execute(_ARTICLE + " where slug = %s and status = 'published'", (slug,))
    return found(await cursor.fetchone())


async def all_articles(conn: AsyncConnection[Row], status: str | None) -> list[Row]:
    cursor = await conn.execute(
        _ARTICLE + " where (%(status)s::text is null or status = %(status)s)"
        " order by updated_at desc limit 200",
        {"status": status},
    )
    return list(await cursor.fetchall())


async def get_article(conn: AsyncConnection[Row], article_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_ARTICLE + " where id = %s", (article_id,))
    return found(await cursor.fetchone())


async def insert_article(
    conn: AsyncConnection[Row], actor: uuid.UUID, values: dict[str, Any]
) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into support.articles (kind, slug, title, summary, body, topic, audience,"
        " created_by, updated_by) values (%(kind)s, %(slug)s, %(title)s, %(summary)s, %(body)s,"
        " %(topic)s, %(audience)s, %(actor)s, %(actor)s) returning id",
        {**values, "actor": actor},
    )
    article_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return article_id


async def update_article(
    conn: AsyncConnection[Row], article_id: uuid.UUID, values: dict[str, Any]
) -> None:
    cursor = await conn.execute(
        "update support.articles set kind = %(kind)s, slug = %(slug)s, title = %(title)s,"
        " summary = %(summary)s, body = %(body)s, topic = %(topic)s, audience = %(audience)s"
        " where id = %(id)s returning id",
        {**values, "id": article_id},
    )
    found(await cursor.fetchone())


async def set_article_status(
    conn: AsyncConnection[Row], article_id: uuid.UUID, status: str
) -> None:
    cursor = await conn.execute(
        "update support.articles set status = %s where id = %s returning id", (status, article_id)
    )
    found(await cursor.fetchone())
