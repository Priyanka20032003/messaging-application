
import json
import threading
import websocket


conversation_id = input("Enter conversation ID: ").strip()
token = input("Paste your login access token: ").strip()

url = (
    f"ws://127.0.0.1:8000/api/v1/ws/"
    f"{conversation_id}?token={token}"
)

connected = threading.Event()


def on_open(ws):
    print("\nConnected to Messenger!")
    print("Type a message and press Enter.")
    print("Type /exit to disconnect.\n")
    connected.set()


def on_message(ws, message):
    data = json.loads(message)

    if data.get("type") == "message":
        print(
            f"\nUser {data['sender_id']}: "
            f"{data['content']}"
        )
        print("Enter message: ", end="", flush=True)

    elif data.get("type") == "error":
        print(f"\nError: {data['message']}")


def on_error(ws, error):
    print("WebSocket error:", error)


def on_close(ws, close_status_code, close_msg):
    print("\nDisconnected from Messenger.")


ws = websocket.WebSocketApp(
    url,
    on_open=on_open,
    on_message=on_message,
    on_error=on_error,
    on_close=on_close
)

thread = threading.Thread(
    target=ws.run_forever,
    daemon=True
)
thread.start()

if not connected.wait(timeout=10):
    print("Could not establish WebSocket connection.")
    ws.close()
else:
    try:
        while True:
            content = input("Enter message: ")

            if content.lower() == "/exit":
                ws.close()
                break

            ws.send(json.dumps({
                "content": content
            }))

    except KeyboardInterrupt:
        ws.close()
