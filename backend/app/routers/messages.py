
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.user import User
from app.models.conversation import Conversation
from app.models.message import Message
from app.schemas.message import (
    MessageCreate,
    MessageUpdate,
    MessageResponse
)
from app.websocket.manager import manager
from app.utils.dependencies import get_current_user
from app.models.message_user_deletion import MessageUserDeletion

router = APIRouter(
    prefix="/api/v1/conversations",
    tags=["Messages"]
)


def get_user_conversation(
    conversation_id: int,
    current_user: User,
    db: Session
):
    conversation = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        (
            (Conversation.user1_id == current_user.id) |
            (Conversation.user2_id == current_user.id)
        )
    ).first()

    if not conversation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found"
        )

    return conversation


# Send Message
@router.post(
    "/{conversation_id}/messages",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED
)
def send_message(
    conversation_id: int,
    message_data: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    get_user_conversation(
        conversation_id,
        current_user,
        db
    )

    content = message_data.content.strip()

    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Message cannot be empty"
        )

    new_message = Message(
        conversation_id=conversation_id,
        sender_id=current_user.id,
        content=content
    )

    db.add(new_message)
    db.commit()
    db.refresh(new_message)

    return new_message


# Get Messages

@router.get(
    "/{conversation_id}/messages",
    response_model=list[MessageResponse]
)
def get_messages(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Verify conversation membership
    get_user_conversation(
        conversation_id,
        current_user,
        db
    )

    # Get messages excluding those deleted by the current user
    messages = db.query(Message).filter(
        Message.conversation_id == conversation_id,
        ~db.query(MessageUserDeletion).filter(
            MessageUserDeletion.message_id == Message.id,
            MessageUserDeletion.user_id == current_user.id
        ).exists()
    ).order_by(
        Message.created_at.asc(),
        Message.id.asc()
    ).all()

    return messages


# Edit Message
# Edit Message
@router.patch(
    "/{conversation_id}/messages/{message_id}",
    response_model=MessageResponse
)
async def edit_message(
    conversation_id: int,
    message_id: int,
    message_data: MessageUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Verify conversation membership
    get_user_conversation(
        conversation_id,
        current_user,
        db
    )

    # Find the message
    message = db.query(Message).filter(
        Message.id == message_id,
        Message.conversation_id == conversation_id
    ).first()

    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )

    # Only the original sender can edit
    if message.sender_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit your own messages"
        )

    # Validate content
    content = message_data.content.strip()

    if not content:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Message cannot be empty"
        )

    # Update database
    message.content = content
    message.is_edited = True
    message.edited_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(message)

    # Prepare real-time update event
    updated_message_data = {
        "type": "message_updated",
        "id": message.id,
        "conversation_id": message.conversation_id,
        "sender_id": message.sender_id,
        "content": message.content,
        "is_edited": message.is_edited,
        "edited_at": message.edited_at.isoformat(),
        "created_at": message.created_at.isoformat()
    }

    # Broadcast updated message to connected devices
    await manager.broadcast(
        conversation_id,
        updated_message_data
    )

    return message


# Delete message for the current user
@router.delete(
    "/{conversation_id}/messages/{message_id}/delete-for-me"
)
def delete_message_for_me(
    conversation_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # Verify that the user belongs to this conversation
    get_user_conversation(
        conversation_id,
        current_user,
        db
    )

    # Find the message
    message = db.query(Message).filter(
        Message.id == message_id,
        Message.conversation_id == conversation_id
    ).first()

    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )

    # Check whether the message was already deleted for everyone
    if message.is_deleted_for_everyone:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )

    # Check whether the user already deleted this message
    existing_deletion = db.query(MessageUserDeletion).filter(
        MessageUserDeletion.message_id == message_id,
        MessageUserDeletion.user_id == current_user.id
    ).first()

    if existing_deletion:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message already deleted for you"
        )

    # Create deletion record
    deletion = MessageUserDeletion(
        message_id=message_id,
        user_id=current_user.id
    )

    db.add(deletion)
    db.commit()

    return {
        "message": "Message deleted for you successfully",
        "message_id": message_id
    }




# Delete message for everyone
@router.delete(
    "/{conversation_id}/messages/{message_id}/delete-for-everyone"
)
async def delete_message_for_everyone(
    conversation_id: int,
    message_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    # 1. Verify conversation membership
    get_user_conversation(
        conversation_id,
        current_user,
        db
    )

    # 2. Find the message
    message = db.query(Message).filter(
        Message.id == message_id,
        Message.conversation_id == conversation_id
    ).first()

    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found"
        )

    # 3. Only the original sender can delete it
    if message.sender_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete your own messages for everyone"
        )

    # 4. Check whether already deleted
    if message.is_deleted_for_everyone:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Message already deleted for everyone"
        )

    # 5. Update message
    message.is_deleted_for_everyone = True
    message.deleted_at = datetime.now(timezone.utc)
    message.deleted_by = current_user.id
    message.content = ""

    db.commit()
    db.refresh(message)

    # 6. Notify all connected users
    await manager.broadcast(
        conversation_id,
        {
            "type": "message_deleted",
            "message_id": message.id,
            "conversation_id": conversation_id,
            "deleted_by": current_user.id
        }
    )

    return {
        "message": "Message deleted for everyone successfully",
        "message_id": message.id,
        "is_deleted_for_everyone": True
    }
