"""SQL for the advertising domain (DATABASE_SCHEMA_v1.1 §15).

Statements are constants with bound parameters. Review, separation of duties,
editability and delivery eligibility are enforced by the database triggers and
functions in ``20261205001700_sponsorship_ads.sql``.
"""

from __future__ import annotations

import uuid
from typing import Any

from psycopg import AsyncConnection

from app.core.database import Row
from app.core.rows import found

_ADVERTISER = (
    "select a.id, a.name, a.billing_email, a.billing_phone, a.verification_status,"
    " a.verified_at, a.created_by, a.created_at,"
    " (select count(*) from ads.ad_campaigns c where c.advertiser_id = a.id) as campaign_count"
    " from ads.advertisers a"
)

_PLACEMENT = (
    "select id, key, name, page_context, format, width, height, status, policy, created_at"
    " from ads.placements"
)

_CAMPAIGN = (
    "select c.id, c.advertiser_id, a.name as advertiser_name,"
    " a.verification_status = 'verified' as advertiser_verified, c.name, c.objective, c.status,"
    " c.start_at, c.end_at, c.budget, c.currency, c.sponsored_label, c.submitted_by,"
    " c.submitted_at, c.approved_by, c.approved_at, c.review_note, c.published_at,"
    " c.created_by, c.created_at,"
    " coalesce(m.impressions, 0) as impressions, coalesce(m.clicks, 0) as clicks"
    " from ads.ad_campaigns c"
    " join ads.advertisers a on a.id = c.advertiser_id"
    " left join lateral (select count(*) filter (where e.event_type = 'impression') as impressions,"
    "                           count(*) filter (where e.event_type = 'click') as clicks"
    "                      from ads.ad_events e"
    "                     where e.ad_campaign_id = c.id and not e.is_bot) m on true"
)


# --- advertisers ---------------------------------------------------------------


async def list_advertisers(conn: AsyncConnection[Row], status: str | None) -> list[Row]:
    cursor = await conn.execute(
        _ADVERTISER + " where (%(status)s::text is null or a.verification_status = %(status)s)"
        " order by a.created_at desc limit 200",
        {"status": status},
    )
    return list(await cursor.fetchall())


async def get_advertiser(conn: AsyncConnection[Row], advertiser_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_ADVERTISER + " where a.id = %s", (advertiser_id,))
    return found(await cursor.fetchone())


async def insert_advertiser(
    conn: AsyncConnection[Row], actor: uuid.UUID, values: dict[str, Any]
) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into ads.advertisers (name, billing_email, billing_phone, created_by, updated_by)"
        " values (%(name)s, %(billing_email)s, %(billing_phone)s, %(actor)s, %(actor)s)"
        " returning id",
        {**values, "actor": actor},
    )
    advertiser_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return advertiser_id


async def update_advertiser(
    conn: AsyncConnection[Row], advertiser_id: uuid.UUID, values: dict[str, Any]
) -> None:
    cursor = await conn.execute(
        "update ads.advertisers set name = %(name)s, billing_email = %(billing_email)s,"
        " billing_phone = %(billing_phone)s where id = %(id)s returning id",
        {**values, "id": advertiser_id},
    )
    found(await cursor.fetchone())


async def set_advertiser_status(
    conn: AsyncConnection[Row], advertiser_id: uuid.UUID, status: str
) -> None:
    cursor = await conn.execute(
        "update ads.advertisers set verification_status = %s where id = %s returning id",
        (status, advertiser_id),
    )
    found(await cursor.fetchone())


# --- placements ----------------------------------------------------------------


async def list_placements(conn: AsyncConnection[Row]) -> list[Row]:
    cursor = await conn.execute(_PLACEMENT + " order by page_context, key")
    return list(await cursor.fetchall())


async def get_placement(conn: AsyncConnection[Row], placement_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_PLACEMENT + " where id = %s", (placement_id,))
    return found(await cursor.fetchone())


async def insert_placement(
    conn: AsyncConnection[Row], actor: uuid.UUID, values: dict[str, Any]
) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into ads.placements (key, name, page_context, format, width, height, policy,"
        " created_by, updated_by) values (%(key)s, %(name)s, %(page_context)s, %(format)s,"
        " %(width)s, %(height)s, %(policy)s, %(actor)s, %(actor)s) returning id",
        {**values, "actor": actor},
    )
    placement_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return placement_id


async def update_placement(
    conn: AsyncConnection[Row], placement_id: uuid.UUID, values: dict[str, Any]
) -> None:
    cursor = await conn.execute(
        "update ads.placements set name = %(name)s, page_context = %(page_context)s,"
        " format = %(format)s, width = %(width)s, height = %(height)s, status = %(status)s,"
        " policy = %(policy)s where id = %(id)s returning id",
        {**values, "id": placement_id},
    )
    found(await cursor.fetchone())


# --- campaigns -------------------------------------------------------------------


async def list_campaigns(
    conn: AsyncConnection[Row], status: str | None, advertiser_id: uuid.UUID | None
) -> list[Row]:
    cursor = await conn.execute(
        _CAMPAIGN + " where (%(status)s::text is null or c.status = %(status)s)"
        "   and (%(advertiser)s::uuid is null or c.advertiser_id = %(advertiser)s)"
        " order by c.created_at desc limit 200",
        {"status": status, "advertiser": advertiser_id},
    )
    return list(await cursor.fetchall())


async def get_campaign(conn: AsyncConnection[Row], campaign_id: uuid.UUID) -> Row:
    cursor = await conn.execute(_CAMPAIGN + " where c.id = %s", (campaign_id,))
    return found(await cursor.fetchone())


async def insert_campaign(
    conn: AsyncConnection[Row], actor: uuid.UUID, values: dict[str, Any]
) -> uuid.UUID:
    cursor = await conn.execute(
        "insert into ads.ad_campaigns (advertiser_id, name, objective, start_at, end_at, budget,"
        " sponsored_label, created_by, updated_by) values (%(advertiser_id)s, %(name)s,"
        " %(objective)s, %(start_at)s, %(end_at)s, %(budget)s, %(sponsored_label)s, %(actor)s,"
        " %(actor)s) returning id",
        {**values, "actor": actor},
    )
    campaign_id: uuid.UUID = found(await cursor.fetchone())["id"]
    return campaign_id


async def update_campaign(
    conn: AsyncConnection[Row], campaign_id: uuid.UUID, values: dict[str, Any]
) -> None:
    cursor = await conn.execute(
        "update ads.ad_campaigns set name = %(name)s, objective = %(objective)s,"
        " start_at = %(start_at)s, end_at = %(end_at)s, budget = %(budget)s,"
        " sponsored_label = %(sponsored_label)s where id = %(id)s returning id",
        {**values, "id": campaign_id},
    )
    found(await cursor.fetchone())


async def set_campaign_status(
    conn: AsyncConnection[Row], campaign_id: uuid.UUID, status: str, note: str | None
) -> None:
    cursor = await conn.execute(
        "update ads.ad_campaigns set status = %s, review_note = coalesce(%s, review_note)"
        " where id = %s returning id",
        (status, note, campaign_id),
    )
    found(await cursor.fetchone())


async def list_creatives(conn: AsyncConnection[Row], campaign_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(
        "select id, headline, body, call_to_action, landing_url, moderation_state, created_at"
        " from ads.creatives where ad_campaign_id = %s order by created_at",
        (campaign_id,),
    )
    return list(await cursor.fetchall())


async def insert_creative(
    conn: AsyncConnection[Row], campaign_id: uuid.UUID, actor: uuid.UUID, values: dict[str, Any]
) -> None:
    await conn.execute(
        "insert into ads.creatives (ad_campaign_id, headline, body, call_to_action, landing_url,"
        " created_by, updated_by) values (%(campaign)s, %(headline)s, %(body)s,"
        " %(call_to_action)s, %(landing_url)s, %(actor)s, %(actor)s)",
        {**values, "campaign": campaign_id, "actor": actor},
    )


async def update_creative(
    conn: AsyncConnection[Row], creative_id: uuid.UUID, values: dict[str, Any]
) -> uuid.UUID:
    cursor = await conn.execute(
        "update ads.creatives set headline = %(headline)s, body = %(body)s,"
        " call_to_action = %(call_to_action)s, landing_url = %(landing_url)s"
        " where id = %(id)s returning ad_campaign_id",
        {**values, "id": creative_id},
    )
    campaign_id: uuid.UUID = found(await cursor.fetchone())["ad_campaign_id"]
    return campaign_id


async def delete_creative(conn: AsyncConnection[Row], creative_id: uuid.UUID) -> uuid.UUID:
    cursor = await conn.execute(
        "delete from ads.creatives where id = %s returning ad_campaign_id", (creative_id,)
    )
    campaign_id: uuid.UUID = found(await cursor.fetchone())["ad_campaign_id"]
    return campaign_id


async def list_campaign_placements(conn: AsyncConnection[Row], campaign_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(
        "select cp.id, cp.placement_id, p.key as placement_key, p.name as placement_name,"
        " cp.region_id, r.name as region_name"
        " from ads.ad_campaign_placements cp"
        " join ads.placements p on p.id = cp.placement_id"
        " left join app.regions r on r.id = cp.region_id"
        " where cp.ad_campaign_id = %s order by cp.created_at",
        (campaign_id,),
    )
    return list(await cursor.fetchall())


async def insert_campaign_placement(
    conn: AsyncConnection[Row],
    campaign_id: uuid.UUID,
    placement_id: uuid.UUID,
    region_id: uuid.UUID | None,
) -> None:
    await conn.execute(
        "insert into ads.ad_campaign_placements (ad_campaign_id, placement_id, region_id)"
        " values (%s, %s, %s)",
        (campaign_id, placement_id, region_id),
    )


async def delete_campaign_placement(conn: AsyncConnection[Row], link_id: uuid.UUID) -> uuid.UUID:
    cursor = await conn.execute(
        "delete from ads.ad_campaign_placements where id = %s returning ad_campaign_id",
        (link_id,),
    )
    campaign_id: uuid.UUID = found(await cursor.fetchone())["ad_campaign_id"]
    return campaign_id


# --- delivery ----------------------------------------------------------------------


async def eligible_ads(
    conn: AsyncConnection[Row], placement_key: str, region_id: uuid.UUID | None
) -> list[Row]:
    cursor = await conn.execute(
        "select ad_campaign_id, placement_id, creative_id, headline, body, call_to_action,"
        " landing_url, sponsored_label, advertiser_name from ads.eligible_ads(%s, %s)",
        (placement_key, region_id),
    )
    return list(await cursor.fetchall())


async def record_event(
    conn: AsyncConnection[Row],
    campaign_id: uuid.UUID,
    placement_id: uuid.UUID,
    event_type: str,
    dedup_key: str,
    is_bot: bool,
) -> bool:
    cursor = await conn.execute(
        "select ads.record_event(%s, %s, %s, %s, %s) as recorded",
        (campaign_id, placement_id, event_type, dedup_key, is_bot),
    )
    return bool(found(await cursor.fetchone())["recorded"])
