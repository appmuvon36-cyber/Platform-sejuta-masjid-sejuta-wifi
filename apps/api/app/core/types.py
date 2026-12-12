"""Shared request/response building blocks (allow-listed, bounded fields)."""

from __future__ import annotations

from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, model_validator

# Kemendagri administrative codes (DATABASE_SCHEMA §7.2).
PROVINCE_CODE = r"^[0-9]{2}$"
CITY_CODE = r"^[0-9]{2}\.[0-9]{2}$"
DISTRICT_CODE = r"^[0-9]{2}\.[0-9]{2}\.[0-9]{2}$"
VILLAGE_CODE = r"^[0-9]{2}\.[0-9]{2}\.[0-9]{2}\.[0-9]{4}$"
# Product decision (2026-12-05): no OTP; a phone number is digits only.
PHONE_DIGITS = r"^[0-9]{8,15}$"
# Either a UUID or a slug: public pages address mosques/campaigns by slug.
RESOURCE_REF = r"^([0-9a-fA-F-]{36}|[a-z0-9]+(-[a-z0-9]+)*)$"

ProvinceCode = Annotated[str, Field(pattern=PROVINCE_CODE)]
CityCode = Annotated[str, Field(pattern=CITY_CODE)]
DistrictCode = Annotated[str, Field(pattern=DISTRICT_CODE)]
VillageCode = Annotated[str, Field(pattern=VILLAGE_CODE)]
# Indonesia's bounding box with a margin; rejects swapped or zero coordinates.
Latitude = Annotated[Decimal, Field(ge=Decimal("-11.5"), le=Decimal("6.5"), decimal_places=6)]
Longitude = Annotated[Decimal, Field(ge=Decimal("94.5"), le=Decimal("141.5"), decimal_places=6)]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, frozen=True)


class AreaCodes(StrictModel):
    """A hierarchical administrative area; each level must belong to its parent."""

    province_code: ProvinceCode
    city_code: CityCode | None = None
    district_code: DistrictCode | None = None
    village_code: VillageCode | None = None

    @model_validator(mode="after")
    def _hierarchy(self) -> AreaCodes:
        if self.city_code and not self.city_code.startswith(self.province_code + "."):
            raise ValueError("city_code must belong to province_code")
        if self.district_code and (
            not self.city_code or not self.district_code.startswith(self.city_code + ".")
        ):
            raise ValueError("district_code must belong to city_code")
        if self.village_code and (
            not self.district_code or not self.village_code.startswith(self.district_code + ".")
        ):
            raise ValueError("village_code must belong to district_code")
        return self


class AddressInput(StrictModel):
    """A full street address with a map pin (all levels down to village)."""

    province_code: ProvinceCode
    city_code: CityCode
    district_code: DistrictCode
    village_code: VillageCode
    postal_code: Annotated[str | None, Field(default=None, pattern=r"^[0-9]{5}$")] = None
    address_line: Annotated[str, Field(min_length=5, max_length=300)]
    latitude: Latitude
    longitude: Longitude

    @model_validator(mode="after")
    def _hierarchy(self) -> AddressInput:
        AreaCodes(
            province_code=self.province_code,
            city_code=self.city_code,
            district_code=self.district_code,
            village_code=self.village_code,
        )
        return self


class GeoPoint(BaseModel):
    latitude: float
    longitude: float


class AreaView(BaseModel):
    """Administrative area codes with their official names."""

    province_code: str | None
    province_name: str | None
    city_code: str | None
    city_name: str | None
    district_code: str | None
    district_name: str | None
    village_code: str | None
    village_name: str | None
