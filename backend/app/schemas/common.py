"""Shared response schema conventions (camelCase for the frontend)."""

from pydantic import BaseModel, ConfigDict


class CamelModel(BaseModel):
    model_config = ConfigDict(populate_by_name=True, from_attributes=True)


class PaginatedResponse(CamelModel):
    items: list
    total: int
    page: int
    page_size: int
