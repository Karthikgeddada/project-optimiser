from app.schemas.common import CamelModel


class CurrentUser(CamelModel):
    id: str
    email: str | None = None
    name: str | None = None
