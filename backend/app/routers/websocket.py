
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from jwt.exceptions import InvalidTokenError
import jwt

from app.core.config import settings
from app.database.connection import SessionLocal
from app.models.user import User
from app.models.conversation import Conversation
from app.models.message import Message
from app.websocket.manager import manager


router = APIRouter(tags=["WebSocket"])


@router.websocket("/api/v1/ws/{conversation_id}")
async def websocket_chat(
    websocket: WebSocket,
    conversation_id: int
):
    token = websocket.query_params.get("token")

    if not token:
        await websocket.close(code=1008)
        return

    db: Session = SessionLocal()

    try:
        # Verify JWT token
        try:
            payload = jwt.decode(
                token,
                settings.JWT_SECRET_KEY,
                algorithms=[settings.JWT_ALGORITHM]
            )

            user_id = int(payload.get("sub"))

        except (InvalidTokenError, ValueError, TypeError):
            await websocket.close(code=1008)
            return

        # Find the logged-in user
        user = db.query(User).filter(
            User.id == user_id,
            User.is_active == True
        ).first()

        if not user:
            await websocket.close(code=1008)
            return

        # Check conversation membership
        conversation = db.query(Conversation).filter(
            Conversation.id == conversation_id,
            (
                (Conversation.user1_id == user_id) |
                (Conversation.user2_id == user_id)
            )
        ).first()

        if not conversation:
            await websocket.close(code=1008)
            return

        # Establish WebSocket connection
        await manager.connect(
            conversation_id,
            user_id,
            websocket
        )

        try:
            while True:

                data = await websocket.receive_json()

                if not isinstance(data, dict):
                    await websocket.send_json({
                        "type": "error",
                        "message": "Invalid message format"
                    })
                    continue

                content = data.get("content")

                if not isinstance(content, str):
                    await websocket.send_json({
                        "type": "error",
                        "message": "Message content must be text"
                    })
                    continue

                content = content.strip()

                if not content:
                    await websocket.send_json({
                        "type": "error",
                        "message": "Message cannot be empty"
                    })
                    continue

                if len(content) > 5000:
                    await websocket.send_json({
                        "type": "error",
                        "message": "Message cannot exceed 5000 characters"
                    })
                    continue

                # Save message in PostgreSQL
                new_message = Message(
                    conversation_id=conversation_id,
                    sender_id=user_id,
                    content=content
                )

                db.add(new_message)
                db.commit()
                db.refresh(new_message)

                # Prepare response
                message_data = {
                    "type": "message",
                    "id": new_message.id,
                    "conversation_id": new_message.conversation_id,
                    "sender_id": new_message.sender_id,
                    "content": new_message.content,
                    "created_at": new_message.created_at.isoformat()
                }

                # Send to all connected devices in this conversation
                await manager.broadcast(
                    conversation_id,
                    message_data
                )

        except WebSocketDisconnect:
            manager.disconnect(
                conversation_id,
                websocket
            )

            print(f"User {user_id} disconnected")

    finally:
        db.close()
