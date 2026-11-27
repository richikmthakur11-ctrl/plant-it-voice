from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid")
    requestId: UUID
    productId: str = Field(min_length=1, max_length=32, pattern=r"^[A-Za-z0-9_-]+$")
    quantity: int = Field(strict=True, ge=1, le=9999)


class SaleEntry(Entry):
    # Check the price shown during confirmation against the catalog.
    expectedPricePaise: int = Field(strict=True, ge=1, le=100000000)
