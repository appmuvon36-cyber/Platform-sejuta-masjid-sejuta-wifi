"""Reads over the public-safe projections (analytics.v_mosque_public,
analytics.v_campaign_progress_public). Only approved public fields and
aggregate counts are ever selected here; no household data is reachable.

Filters use constant SQL with ``(%(x)s is null or ...)`` guards, so no query
text is ever assembled from input.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from psycopg import AsyncConnection

from app.core.database import Row

ACCEPTING_STATUSES = ("published", "collecting")

_MOSQUE_SEARCH = """
select v.id, v.slug, v.name, v.mosque_type, v.verified_at, v.region_code, v.region_name,
       v.province_code, p.name as province_name, v.city_code, ct.name as city_name,
       v.district_code, d.name as district_name, v.village_code, vl.name as village_name,
       v.address_line, v.latitude, v.longitude, fc.campaign_id as fc_id,
       fc.campaign_slug as fc_slug, fc.status as fc_status,
       fc.target_interest_count as fc_target, fc.valid_interest_count as fc_valid,
       fc.collection_deadline as fc_deadline from analytics.v_mosque_public v
  left join app.provinces p on p.code = v.province_code
  left join app.cities ct on ct.code = v.city_code
  left join app.districts d on d.code = v.district_code
  left join app.villages vl on vl.code = v.village_code
  left join lateral (
    select cp.campaign_id, cp.campaign_slug, cp.status, cp.target_interest_count,
           cp.valid_interest_count, cp.collection_deadline
      from analytics.v_campaign_progress_public cp
     where cp.mosque_id = v.id
     order by (cp.status in ('published', 'collecting')) desc, cp.published_at desc
     limit 1
  ) fc on true
 where (%(q)s::text is null or v.name ilike %(q)s escape '\\')
   and (%(province)s::text is null or v.province_code = %(province)s)
   and (%(city)s::text is null or v.city_code = %(city)s)
   and (%(region)s::text is null or v.region_code = %(region)s)
   and (%(after_name)s::text is null or (v.name, v.id) > (%(after_name)s, %(after_id)s::uuid))
 order by v.name, v.id
 limit %(limit)s
"""

_MOSQUE_DETAIL = """
select v.id, v.slug, v.name, v.mosque_type, v.verified_at, v.region_code, v.region_name,
       v.province_code, p.name as province_name, v.city_code, ct.name as city_name,
       v.district_code, d.name as district_name, v.village_code, vl.name as village_name,
       v.address_line, v.latitude, v.longitude, v.description from analytics.v_mosque_public v
  left join app.provinces p on p.code = v.province_code
  left join app.cities ct on ct.code = v.city_code
  left join app.districts d on d.code = v.district_code
  left join app.villages vl on vl.code = v.village_code
 where v.id = %(id)s::uuid or v.slug = %(slug)s
"""

_BOARD_PUBLIC = """
select full_name, position_title
  from mosque.mosque_members
 where mosque_id = %s and public_visible and status = 'active'
   and (valid_until is null or valid_until >= current_date)
 order by created_at
 limit 50
"""

# ``closest`` ranks campaigns by how few valid interests they still need
# (fewest first); campaigns that already reached the target get the int4
# maximum gap and sort last. Otherwise the newest campaign comes first.
_CAMPAIGN_SEARCH = """
select v.campaign_id, v.campaign_slug, v.title, v.summary, v.status, v.target_interest_count,
       v.valid_interest_count, v.published_at, v.collection_deadline, v.target_reached_at,
       v.mosque_id, v.mosque_slug, v.mosque_name, v.region_code, v.region_name, v.province_code,
       p.name as province_name, v.city_code, ct.name as city_name, null::text as district_code,
       null::text as district_name, null::text as village_code,
       null::text as village_name, cover.cover_path, gap.target_gap
  from analytics.v_campaign_progress_public v
  cross join lateral (
    select case when v.valid_interest_count >= v.target_interest_count then 2147483647
                else v.target_interest_count - v.valid_interest_count end as target_gap
  ) gap
  left join app.provinces p on p.code = v.province_code
  left join app.cities ct on ct.code = v.city_code
  left join lateral (
    select md.storage_object_path as cover_path
      from content.gallery_items g join content.media md on md.id = g.media_id
     where g.mosque_id = v.mosque_id and g.status = 'published'
     order by g.created_at desc, g.id desc
     limit 1
  ) cover on true
 where (%(q)s::text is null or v.title ilike %(q)s escape '\\'
        or v.mosque_name ilike %(q)s escape '\\')
   and (%(mosque)s::uuid is null or v.mosque_id = %(mosque)s::uuid)
   and (%(province)s::text is null or v.province_code = %(province)s)
   and (%(city)s::text is null or v.city_code = %(city)s)
   and (%(region)s::text is null or v.region_code = %(region)s)
   and (not %(accepting)s or (v.status in ('published', 'collecting')
        and (v.collection_deadline is null or v.collection_deadline > now())))
   and (%(after_at)s::timestamptz is null
        or (%(closest)s and (gap.target_gap, %(after_at)s::timestamptz, %(after_id)s::uuid)
                            > (%(after_gap)s::int, v.published_at, v.campaign_id))
        or (not %(closest)s
            and (v.published_at, v.campaign_id) < (%(after_at)s::timestamptz, %(after_id)s::uuid)))
 order by case when %(closest)s then gap.target_gap else 0 end,
          v.published_at desc, v.campaign_id desc
 limit %(limit)s
"""

_CAMPAIGN_DETAIL = """
select v.campaign_id, v.campaign_slug, v.title, v.summary, v.status, v.target_interest_count,
       v.valid_interest_count, v.published_at, v.collection_deadline, v.target_reached_at,
       v.mosque_id, v.mosque_slug, v.mosque_name, v.region_code, v.region_name, v.province_code,
       p.name as province_name, v.city_code, ct.name as city_name, null::text as district_code,
       null::text as district_name, null::text as village_code,
       null::text as village_name, cover.cover_path, v.description
  from analytics.v_campaign_progress_public v
  left join app.provinces p on p.code = v.province_code
  left join app.cities ct on ct.code = v.city_code
  left join lateral (
    select md.storage_object_path as cover_path
      from content.gallery_items g join content.media md on md.id = g.media_id
     where g.mosque_id = v.mosque_id and g.status = 'published'
     order by g.created_at desc, g.id desc
     limit 1
  ) cover on true
 where v.campaign_id = %(id)s::uuid or v.campaign_slug = %(slug)s
"""

_CAMPAIGN_PHOTOS = """
select g.id, g.title, g.caption, md.storage_object_path as image_path
  from content.gallery_items g
  join content.media md on md.id = g.media_id
 where g.mosque_id = %s and g.status = 'published'
 order by g.created_at desc, g.id desc
 limit 12
"""

_PLATFORM_STATS = """
select
  (select count(*) from analytics.v_mosque_public)::integer as verified_mosques,
  (select count(*) from analytics.v_campaign_progress_public
    where status in ('published', 'collecting'))::integer as open_campaigns,
  (select count(*) from analytics.v_campaign_progress_public
    where target_reached_at is not null)::integer as campaigns_target_reached,
  (select count(*) from analytics.v_campaign_progress_public
    where status in ('active', 'renewal_review', 'renewed'))::integer as active_services,
  (select coalesce(sum(valid_interest_count), 0) from analytics.v_campaign_progress_public)::integer
    as valid_interests
"""


def like_pattern(term: str | None) -> str | None:
    """Escape LIKE wildcards so user input only matches literally."""
    if not term:
        return None
    escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def split_ref(ref: str) -> tuple[uuid.UUID | None, str | None]:
    try:
        return uuid.UUID(ref), None
    except ValueError:
        return None, ref


@dataclass(frozen=True, slots=True)
class MosqueQuery:
    q: str | None
    province_code: str | None
    city_code: str | None
    region_code: str | None
    after: tuple[str, uuid.UUID] | None
    limit: int


async def search_mosques(conn: AsyncConnection[Row], query: MosqueQuery) -> list[Row]:
    cursor = await conn.execute(
        _MOSQUE_SEARCH,
        {
            "q": like_pattern(query.q),
            "province": query.province_code,
            "city": query.city_code,
            "region": query.region_code,
            "after_name": query.after[0] if query.after else None,
            "after_id": query.after[1] if query.after else None,
            "limit": query.limit + 1,
        },
    )
    return list(await cursor.fetchall())


async def get_mosque(conn: AsyncConnection[Row], ref: str) -> Row | None:
    mosque_id, slug = split_ref(ref)
    cursor = await conn.execute(_MOSQUE_DETAIL, {"id": mosque_id, "slug": slug})
    return await cursor.fetchone()


async def public_board(conn: AsyncConnection[Row], mosque_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(_BOARD_PUBLIC, (mosque_id,))
    return list(await cursor.fetchall())


@dataclass(frozen=True, slots=True)
class CampaignQuery:
    q: str | None
    mosque_id: uuid.UUID | None
    province_code: str | None
    city_code: str | None
    region_code: str | None
    accepting_only: bool
    closest_to_target: bool
    after_gap: int | None
    after: tuple[datetime, uuid.UUID] | None
    limit: int


async def search_campaigns(conn: AsyncConnection[Row], query: CampaignQuery) -> list[Row]:
    params: dict[str, Any] = {
        "q": like_pattern(query.q),
        "mosque": query.mosque_id,
        "province": query.province_code,
        "city": query.city_code,
        "region": query.region_code,
        "accepting": query.accepting_only,
        "closest": query.closest_to_target,
        "after_gap": query.after_gap,
        "after_at": query.after[0] if query.after else None,
        "after_id": query.after[1] if query.after else None,
        "limit": query.limit + 1,
    }
    cursor = await conn.execute(_CAMPAIGN_SEARCH, params)
    return list(await cursor.fetchall())


async def get_campaign(conn: AsyncConnection[Row], ref: str) -> Row | None:
    campaign_id, slug = split_ref(ref)
    cursor = await conn.execute(_CAMPAIGN_DETAIL, {"id": campaign_id, "slug": slug})
    return await cursor.fetchone()


async def campaign_photos(conn: AsyncConnection[Row], mosque_id: uuid.UUID) -> list[Row]:
    """The mosque's latest published gallery photos, shown on its campaign page."""
    cursor = await conn.execute(_CAMPAIGN_PHOTOS, (mosque_id,))
    return list(await cursor.fetchall())


async def platform_stats(conn: AsyncConnection[Row]) -> Row:
    cursor = await conn.execute(_PLATFORM_STATS)
    row = await cursor.fetchone()
    if row is None:  # an aggregate query always returns one row
        raise RuntimeError("platform stats returned no row")
    return row
