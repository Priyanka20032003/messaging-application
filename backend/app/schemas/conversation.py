
from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict


class ConversationCreate(BaseModel):
    other_user_id: int = Field(gt=0)


class ConversationResponse(BaseModel):
    id: int
    user1_id: int
    user2_id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
