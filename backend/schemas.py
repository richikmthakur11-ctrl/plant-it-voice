from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Entry(BaseModel):
    model_config = ConfigDict(extra="forbid")
    requestId: UUID
    productId: str = Field(min_length=1, max_length=32, pattern=r"^[A-Za-z0-9_-]+$")
    quantity: int = Field(strict=True, ge=1, le=9999)


class Price(BaseModel):
    model_config = ConfigDict(extra="forbid")
    basis: Literal["unit", "total"]
    amountPaise: int = Field(strict=True, ge=1, le=100000000)

    def total(self, quantity):
        return self.amountPaise if self.basis == "total" else self.amountPaise * quantity


class RestockEntry(Entry):
    purchaseCost: Price | None = None


class SaleEntry(Entry):
    # Check the price shown during confirmation against the catalog.
    expectedPricePaise: int | None = Field(default=None, strict=True, ge=1, le=100000000)
    sellingPrice: Price | None = None

    @model_validator(mode="after")
    def require_one_price(self):
        if (self.expectedPricePaise is None) == (self.sellingPrice is None):
            raise ValueError("Supply either a catalog quote or an explicit selling price")
        return self
