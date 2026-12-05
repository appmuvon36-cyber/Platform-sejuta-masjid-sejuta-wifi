"""SQL for the mosque portal. Constant statements with bound parameters only.

Every statement runs as ``api_runtime`` with the actor's claims, so the RLS
policies and guards of migration 0015 apply in addition to the API checks.
Optional updates use ``coalesce(%(x)s, column)`` so the SQL text never varies.
"""

from __future__ import annotations

import uuid
from typing import Any

from psycopg import AsyncConnection

from app.core.database import Row
from app.core.types import AddressInput, AreaCodes

_GET_MOSQUE = """
select m.id, m.organization_id, o.status as organization_status, m.region_id,
       m.slug, m.name, m.description, m.mosque_type, m.capacity_estimate,
       m.verification_status, m.verification_note, m.public_visibility,
       m.submitted_at, m.verified_at, m.version, m.address_id,
       r.code as region_code, r.name as region_name,
       a.province_code, p.name as province_name, a.city_code, ct.name as city_name,
       a.district_code, d.name as district_name, a.village_code, vl.name as village_name,
       a.postal_code, a.address_line, a.latitude, a.longitude
  from mosque.mosques m
  join app.organizations o on o.id = m.organization_id
  left join app.regions r on r.id = m.region_id
  left join app.addresses a on a.id = m.address_id
  left join app.provinces p on p.code = a.province_code
  left join app.cities ct on ct.code = a.city_code
  left join app.districts d on d.code = a.district_code
  left join app.villages vl on vl.code = a.village_code
 where m.id = %s
"""
_MOSQUE_OF_ORG = """
select m.id, m.organization_id, o.status as organization_status, m.region_id,
       m.slug, m.name, m.description, m.mosque_type, m.capacity_estimate,
       m.verification_status, m.verification_note, m.public_visibility,
       m.submitted_at, m.verified_at, m.version, m.address_id,
       r.code as region_code, r.name as region_name,
       a.province_code, p.name as province_name, a.city_code, ct.name as city_name,
       a.district_code, d.name as district_name, a.village_code, vl.name as village_name,
       a.postal_code, a.address_line, a.latitude, a.longitude
  from mosque.mosques m
  join app.organizations o on o.id = m.organization_id
  left join app.regions r on r.id = m.region_id
  left join app.addresses a on a.id = m.address_id
  left join app.provinces p on p.code = a.province_code
  left join app.cities ct on ct.code = a.city_code
  left join app.districts d on d.code = a.district_code
  left join app.villages vl on vl.code = a.village_code
 where m.organization_id = %s
"""

_MY_MOSQUE_MEMBERSHIPS = """
select om.organization_id, o.display_name as organization_name, o.status as organization_status,
       r.key as role
  from app.organization_members om
  join app.organizations o on o.id = om.organization_id
  join app.roles r on r.id = om.role_id
 where om.profile_id = app.current_profile_id()
   and om.status = 'active'
   and o.organization_type = 'mosque'
 order by o.display_name
"""

_REGISTER_ORG = "select app.register_organization('mosque', %s, %s, %s) as organization_id"

_INSERT_ADDRESS = """
insert into app.addresses (subject_type, province_code, city_code, district_code, village_code,
                           postal_code, address_line, latitude, longitude, location_precision,
                           created_by)
values ('organization', %(province)s, %(city)s, %(district)s, %(village)s, %(postal)s,
        %(line)s, %(lat)s, %(lng)s, 'exact', app.current_profile_id())
returning id
"""

_UPDATE_ADDRESS = """
update app.addresses
   set province_code = %(province)s, city_code = %(city)s, district_code = %(district)s,
       village_code = %(village)s, postal_code = %(postal)s, address_line = %(line)s,
       latitude = %(lat)s, longitude = %(lng)s, location_precision = 'exact'
 where id = %(id)s
"""

_INSERT_MOSQUE = """
insert into mosque.mosques (organization_id, slug, name, description, address_id, mosque_type,
                            capacity_estimate, created_by)
values (%(org)s, %(slug)s, %(name)s, %(description)s, %(address)s, %(type)s, %(capacity)s,
        app.current_profile_id())
returning id
"""

# Optional fields: a null parameter keeps the current value. Clearing an
# optional text is done by sending an empty string (normalised to null).
_UPDATE_MOSQUE = """
update mosque.mosques
   set name = coalesce(%(name)s, name),
       description = case when %(description)s::text is null then description
                          else nullif(%(description)s, '') end,
       mosque_type = coalesce(%(type)s, mosque_type),
       capacity_estimate = coalesce(%(capacity)s, capacity_estimate),
       public_visibility = coalesce(%(visible)s, public_visibility),
       address_id = coalesce(%(address)s, address_id)
 where id = %(id)s and version = %(version)s
returning id
"""

_SUBMIT_VERIFICATION = """
update mosque.mosques set verification_status = 'submitted'
 where id = %s and verification_status in ('draft', 'rejected')
returning id
"""

_LIST_BOARD = """
select id, full_name, position_title, public_visible, status, valid_from, valid_until
  from mosque.mosque_members
 where mosque_id = %s
 order by status, created_at
 limit 200
"""
_INSERT_BOARD = """
insert into mosque.mosque_members (mosque_id, full_name, position_title, public_visible,
                                   valid_from, valid_until)
values (%(mosque)s, %(full_name)s, %(position_title)s, %(public_visible)s,
        coalesce(%(valid_from)s, current_date), %(valid_until)s)
returning id, full_name, position_title, public_visible, status, valid_from, valid_until
"""
_UPDATE_BOARD = """
update mosque.mosque_members
   set full_name = coalesce(%(full_name)s, full_name),
       position_title = coalesce(%(position_title)s, position_title),
       public_visible = coalesce(%(public_visible)s, public_visible),
       status = coalesce(%(status)s, status),
       valid_until = coalesce(%(valid_until)s, valid_until)
 where id = %(id)s and mosque_id = %(mosque)s
returning id, full_name, position_title, public_visible, status, valid_from, valid_until
"""
_DELETE_BOARD = "delete from mosque.mosque_members where id = %s and mosque_id = %s"

_LIST_CAMPAIGNS = """
select c.id, c.mosque_id, c.slug, c.title, c.summary, c.description, c.status,
       c.target_interest_count, c.public_progress_count as valid_interest_count,
       c.submitted_at, c.approved_at, c.published_at, c.collection_deadline,
       c.target_reached_at, c.closed_at, c.created_at, c.version,
       campaign.can_edit(c.id) as editable
  from campaign.campaigns c
 where c.mosque_id = %s order by c.created_at desc limit 100
"""
_GET_CAMPAIGN = """
select c.id, c.mosque_id, c.slug, c.title, c.summary, c.description, c.status,
       c.target_interest_count, c.public_progress_count as valid_interest_count,
       c.submitted_at, c.approved_at, c.published_at, c.collection_deadline,
       c.target_reached_at, c.closed_at, c.created_at, c.version,
       campaign.can_edit(c.id) as editable
  from campaign.campaigns c
 where c.id = %s
"""

_INSERT_CAMPAIGN = """
insert into campaign.campaigns (mosque_id, slug, title, summary, description,
                                collection_deadline, created_by)
values (%(mosque)s, %(slug)s, %(title)s, %(summary)s, %(description)s, %(deadline)s,
        app.current_profile_id())
returning id
"""
_UPDATE_CAMPAIGN = """
update campaign.campaigns
   set title = coalesce(%(title)s, title),
       summary = coalesce(%(summary)s, summary),
       description = case when %(description)s::text is null then description
                          else nullif(%(description)s, '') end,
       collection_deadline = coalesce(%(deadline)s, collection_deadline)
 where id = %(id)s and version = %(version)s
returning id
"""
_SET_CAMPAIGN_STATUS = """
update campaign.campaigns set status = %(status)s
 where id = %(id)s and status = any(%(from)s)
returning id
"""
_DELETE_AREAS = "delete from campaign.campaign_eligibility_areas where campaign_id = %s"
_INSERT_AREA = """
insert into campaign.campaign_eligibility_areas (campaign_id, province_code, city_code,
                                                 district_code, village_code)
values (%s, %s, %s, %s, %s)
"""
_LIST_AREAS = """
select a.province_code, p.name as province_name, a.city_code, ct.name as city_name,
       a.district_code, d.name as district_name, a.village_code, vl.name as village_name
  from campaign.campaign_eligibility_areas a
  left join app.provinces p on p.code = a.province_code
  left join app.cities ct on ct.code = a.city_code
  left join app.districts d on d.code = a.district_code
  left join app.villages vl on vl.code = a.village_code
 where a.campaign_id = %s
 order by a.province_code, a.city_code nulls first, a.district_code nulls first,
          a.village_code nulls first
"""
_LIST_EVENTS = """
select from_status, to_status, reason_code, occurred_at
  from campaign.campaign_events
 where campaign_id = %s
 order by occurred_at desc
 limit 50
"""


def _address_params(address: AddressInput) -> dict[str, Any]:
    return {
        "province": address.province_code,
        "city": address.city_code,
        "district": address.district_code,
        "village": address.village_code,
        "postal": address.postal_code,
        "line": address.address_line,
        "lat": address.latitude,
        "lng": address.longitude,
    }


async def _one(conn: AsyncConnection[Row], sql: Any, params: Any) -> Row | None:
    cursor = await conn.execute(sql, params)
    return await cursor.fetchone()


async def my_memberships(conn: AsyncConnection[Row]) -> list[Row]:
    cursor = await conn.execute(_MY_MOSQUE_MEMBERSHIPS)
    return list(await cursor.fetchall())


async def mosque_of_org(conn: AsyncConnection[Row], organization_id: uuid.UUID) -> Row | None:
    return await _one(conn, _MOSQUE_OF_ORG, (organization_id,))


async def get_mosque(conn: AsyncConnection[Row], mosque_id: uuid.UUID) -> Row | None:
    return await _one(conn, _GET_MOSQUE, (mosque_id,))


async def register_mosque(
    conn: AsyncConnection[Row],
    *,
    legal_name: str,
    registration_number: str | None,
    name: str,
    slug: str,
    description: str | None,
    mosque_type: str | None,
    capacity: int | None,
    address: AddressInput,
) -> uuid.UUID:
    org = await _one(conn, _REGISTER_ORG, (legal_name, name, registration_number))
    if org is None:
        raise RuntimeError("organization registration returned nothing")
    address_row = await _one(conn, _INSERT_ADDRESS, _address_params(address))
    if address_row is None:
        raise RuntimeError("address insert returned nothing")
    mosque = await _one(
        conn,
        _INSERT_MOSQUE,
        {
            "org": org["organization_id"],
            "slug": slug,
            "name": name,
            "description": description,
            "address": address_row["id"],
            "type": mosque_type,
            "capacity": capacity,
        },
    )
    if mosque is None:
        raise RuntimeError("mosque insert returned nothing")
    mosque_id: uuid.UUID = mosque["id"]
    return mosque_id


async def save_address(
    conn: AsyncConnection[Row], address_id: uuid.UUID | None, address: AddressInput
) -> uuid.UUID | None:
    """Update the existing organization address, or create one. Returns a new id only."""
    params = _address_params(address)
    if address_id is not None:
        await conn.execute(_UPDATE_ADDRESS, {**params, "id": address_id})
        return None
    row = await _one(conn, _INSERT_ADDRESS, params)
    return row["id"] if row else None


async def update_mosque(conn: AsyncConnection[Row], params: dict[str, Any]) -> bool:
    return await _one(conn, _UPDATE_MOSQUE, params) is not None


async def submit_verification(conn: AsyncConnection[Row], mosque_id: uuid.UUID) -> bool:
    return await _one(conn, _SUBMIT_VERIFICATION, (mosque_id,)) is not None


async def list_board(conn: AsyncConnection[Row], mosque_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(_LIST_BOARD, (mosque_id,))
    return list(await cursor.fetchall())


async def insert_board(conn: AsyncConnection[Row], params: dict[str, Any]) -> Row | None:
    return await _one(conn, _INSERT_BOARD, params)


async def update_board(conn: AsyncConnection[Row], params: dict[str, Any]) -> Row | None:
    return await _one(conn, _UPDATE_BOARD, params)


async def delete_board(
    conn: AsyncConnection[Row], member_id: uuid.UUID, mosque_id: uuid.UUID
) -> bool:
    cursor = await conn.execute(_DELETE_BOARD, (member_id, mosque_id))
    return cursor.rowcount == 1


async def list_campaigns(conn: AsyncConnection[Row], mosque_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(_LIST_CAMPAIGNS, (mosque_id,))
    return list(await cursor.fetchall())


async def get_campaign(conn: AsyncConnection[Row], campaign_id: uuid.UUID) -> Row | None:
    return await _one(conn, _GET_CAMPAIGN, (campaign_id,))


async def insert_campaign(conn: AsyncConnection[Row], params: dict[str, Any]) -> uuid.UUID:
    row = await _one(conn, _INSERT_CAMPAIGN, params)
    if row is None:
        raise RuntimeError("campaign insert returned nothing")
    campaign_id: uuid.UUID = row["id"]
    return campaign_id


async def update_campaign(conn: AsyncConnection[Row], params: dict[str, Any]) -> bool:
    return await _one(conn, _UPDATE_CAMPAIGN, params) is not None


async def set_campaign_status(
    conn: AsyncConnection[Row], campaign_id: uuid.UUID, status: str, from_statuses: list[str]
) -> bool:
    row = await _one(
        conn, _SET_CAMPAIGN_STATUS, {"id": campaign_id, "status": status, "from": from_statuses}
    )
    return row is not None


async def replace_areas(
    conn: AsyncConnection[Row], campaign_id: uuid.UUID, areas: list[AreaCodes]
) -> None:
    await conn.execute(_DELETE_AREAS, (campaign_id,))
    unique = {(a.province_code, a.city_code, a.district_code, a.village_code): a for a in areas}
    for province, city, district, village in unique:
        await conn.execute(_INSERT_AREA, (campaign_id, province, city, district, village))


async def list_areas(conn: AsyncConnection[Row], campaign_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(_LIST_AREAS, (campaign_id,))
    return list(await cursor.fetchall())


async def list_events(conn: AsyncConnection[Row], campaign_id: uuid.UUID) -> list[Row]:
    cursor = await conn.execute(_LIST_EVENTS, (campaign_id,))
    return list(await cursor.fetchall())
