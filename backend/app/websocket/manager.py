
from fastapi import WebSocket


class ConnectionManager:

    def __init__(self):
        # conversation_id -> connected users and their sockets
        self.active_connections: dict[
            int, list[tuple[int, WebSocket]]
        ] = {}

    async def connect(
        self,
        conversation_id: int,
        user_id: int,
        websocket: WebSocket
    ):
        await websocket.accept()

        if conversation_id not in self.active_connections:
            self.active_connections[conversation_id] = []

        self.active_connections[conversation_id].append(
            (user_id, websocket)
        )

        print(
            f"User {user_id} connected to conversation "
            f"{conversation_id}"
        )

    def disconnect(
        self,
        conversation_id: int,
        websocket: WebSocket
    ):
        connections = self.active_connections.get(
            conversation_id, []
        )

        self.active_connections[conversation_id] = [
            connection
            for connection in connections
            if connection[1] is not websocket
        ]

        if not self.active_connections[conversation_id]:
            self.active_connections.pop(conversation_id, None)

    async def broadcast(
        self,
        conversation_id: int,
        message: dict
    ):
        connections = self.active_connections.get(
            conversation_id, []
        )

        for user_id, connection in list(connections):
            await connection.send_json(message)


manager = ConnectionManager()
