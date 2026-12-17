
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.database.connection import get_db
from app.models.user import User
from app.models.conversation import Conversation
from app.schemas.conversation import (
    ConversationCreate,
    ConversationResponse
)
from app.utils.dependencies import get_current_user


router = APIRouter(
    prefix="/api/v1/conversations",
    tags=["Conversations"]
)


@router.post(
    "/",
    response_model=ConversationResponse,
    status_code=status.HTTP_201_CREATED
)
def create_conversation(
    conversation_data: ConversationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    other_user_id = conversation_data.other_user_id

    # Prevent chatting with yourself
    if current_user.id == other_user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot create a conversation with yourself"
        )

    # Check whether the other user exists
    other_user = db.query(User).filter(
        User.id == other_user_id,
        User.is_active == True
    ).first()

    if not other_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    # Store the smaller ID first
    user1_id = min(current_user.id, other_user_id)
    user2_id = max(current_user.id, other_user_id)

    # Check whether the conversation already exists
    existing_conversation = db.query(Conversation).filter(
        Conversation.user1_id == user1_id,
        Conversation.user2_id == user2_id
    ).first()

    if existing_conversation:
        return existing_conversation

    # Create a new conversation
    new_conversation = Conversation(
        user1_id=user1_id,
        user2_id=user2_id
    )

    try:
        db.add(new_conversation)
        db.commit()
        db.refresh(new_conversation)

    except IntegrityError:
        db.rollback()

        # Another request may have created the same conversation
        existing_conversation = db.query(Conversation).filter(
            Conversation.user1_id == user1_id,
            Conversation.user2_id == user2_id
        ).first()

        if existing_conversation:
            return existing_conversation

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to create conversation"
        )

    return new_conversation


@router.get(
    "/",
    response_model=list[ConversationResponse]
)
def get_conversations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    conversations = db.query(Conversation).filter(
        (Conversation.user1_id == current_user.id) |
        (Conversation.user2_id == current_user.id)
    ).order_by(Conversation.created_at.desc()).all()

    return conversations
