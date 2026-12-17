
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MessageCreate(BaseModel):
    content: str = Field(
        min_length=1,
        max_length=5000
    )


class MessageUpdate(BaseModel):
    content: str = Field(
        min_length=1,
        max_length=5000
    )


class MessageResponse(BaseModel):
    id: int
    conversation_id: int
    sender_id: int
    content: str
    is_edited: bool
    edited_at: datetime | None
    is_deleted_for_everyone: bool
    deleted_at: datetime | None
    deleted_by: int | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
