const API_BASE_URL = "http://192.168.0.101:8000";
import { useState, useEffect, useRef } from "react";

import {
  MessageCircle,
  Search,
  Send,
  LogOut,
  User,
  MoreVertical,
  Paperclip,
  Smile,
  ArrowLeft,
  CheckCheck,
  Plus,
} from "lucide-react";

import { initialUsers, initialMessages } from "./data/mockData";
import "./App.css";

function App() {
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState({});

  const [currentUser, setCurrentUser] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);

  const [page, setPage] = useState("login");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState("");
  const [deletingMessageId, setDeletingMessageId] = useState(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [registerName, setRegisterName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [conversationId, setConversationId] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const websocketRef = useRef(null);
  const messagesEndRef = useRef(null);
  


  // Load registered users from FastAPI
useEffect(() => {
    const loadUsers = async () => {
        if (!currentUser) return;

        try {
            const token = localStorage.getItem("access_token");

            const response = await fetch(
                `${API_BASE_URL}/api/v1/users/`,
                {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.detail || "Unable to load users"
                );
            }

            const formattedUsers = data.map((user) => ({
                id: user.id,
                name: user.username,
                email: user.email,
                online: user.is_online,
                avatar: user.username[0].toUpperCase(),
            }));

            setUsers(formattedUsers);

        } catch (error) {
            console.error("Error loading users:", error);
            alert(error.message);
        }
    };

    loadUsers();
}, [currentUser]);

useEffect(() => {
    return () => {
        if (websocketRef.current) {
            websocketRef.current.close();
        }
    };
}, []);

useEffect(() => {
  messagesEndRef.current?.scrollIntoView({
    behavior: "smooth",
    block: "end"
  });
}, [messages, conversationId]);

  // Login
const handleLogin = async (e) => {
    e.preventDefault();

    try {
        const formData = new URLSearchParams();

        formData.append("username", loginEmail.trim());
        formData.append("password", loginPassword);

        // Step 1: Login
        const response = await fetch(
            `${API_BASE_URL}/api/v1/auth/login`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body: formData,
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Login failed");
        }

        // Step 2: Save access token
        localStorage.setItem("access_token", data.access_token);

        // Step 3: Get logged-in user details
        const userResponse = await fetch(
            `${API_BASE_URL}/api/v1/auth/me`,
            {
                headers: {
                    Authorization: `Bearer ${data.access_token}`,
                },
            }
        );

        const userData = await userResponse.json();

        if (!userResponse.ok) {
            throw new Error("Unable to fetch user details");
        }

        // Step 4: Update React user state
        const loggedInUser = {
            id: userData.id,
            name: userData.username,
            email: userData.email,
            online: userData.is_online,
            avatar: userData.username[0].toUpperCase(),
        };

        setCurrentUser(loggedInUser);

        // Step 5: Navigate to dashboard
        setPage("dashboard");

        setLoginPassword("");

    } catch (error) {
        alert(error.message);
    }
};
  // Registration
// Registration
const handleRegister = async (e) => {
    e.preventDefault();

    if (
        !registerName.trim() ||
        !registerEmail.trim() ||
        !registerPassword.trim()
    ) {
        alert("Please fill all fields");
        return;
    }

    try {
        const response = await fetch(
            `${API_BASE_URL}/api/v1/users/register`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    username: registerName.trim(),
                    email: registerEmail.trim(),
                    password: registerPassword,
                }),
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail || "Registration failed"
            );
        }

        alert("Registration successful! Please login.");

        setLoginEmail(registerName.trim());
        setRegisterName("");
        setRegisterEmail("");
        setRegisterPassword("");
        setPage("login");

    } catch (error) {
        alert(error.message);
    }
};

  // Logout
  const handleLogout = () => {
    setCurrentUser(null);
    setSelectedUser(null);
    setPage("login");
    setLoginEmail("");
    setLoginPassword("");

    if (websocketRef.current) {
    websocketRef.current.close();
    websocketRef.current = null;
}

localStorage.removeItem("access_token");
setWsConnected(false);
setConversationId(null);
  };

  // Send message
  // Send real-time message
const sendMessage = (e) => {
    e.preventDefault();

    if (!message.trim() || !websocketRef.current) {
        return;
    }

    if (websocketRef.current.readyState !== WebSocket.OPEN) {
        alert("WebSocket is not connected. Please try again.");
        return;
    }

    websocketRef.current.send(
        JSON.stringify({
            content: message.trim(),
        })
    );

    setMessage("");
};

// Edit existing message
const editMessage = async (messageId) => {
    if (!editText.trim()) {
        alert("Message cannot be empty");
        return;
    }

    try {
        const token = localStorage.getItem("access_token");

        const response = await fetch(
            `${API_BASE_URL}/api/v1/conversations/${conversationId}/messages/${messageId}`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    content: editText.trim(),
                }),
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Unable to edit message");
        }

        // Update message in local React state
        setMessages((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] || []).map((msg) =>
                msg.id === messageId
                    ? {
                        ...msg,
                        text: data.content,
                        isEdited: data.is_edited,
                    }
                    : msg
            ),
        }));

        setEditingMessageId(null);
        setEditText("");

    } catch (error) {
        alert(error.message);
    }
};


// Delete message for the current user
const deleteMessageForMe = async (messageId) => {
    try {
        const token = localStorage.getItem("access_token");

        const response = await fetch(
            `${API_BASE_URL}/api/v1/conversations/${conversationId}/messages/${messageId}/delete-for-me`,
            {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Unable to delete message");
        }

        // Remove message from current user's chat
        setMessages((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] || []).filter(
                (msg) => msg.id !== messageId
            ),
        }));

        setDeletingMessageId(null);

    } catch (error) {
        alert(error.message);
    }
};

// Delete message for everyone
const deleteMessageForEveryone = async (messageId) => {
    try {
        const token = localStorage.getItem("access_token");

        const response = await fetch(
            `${API_BASE_URL}/api/v1/conversations/${conversationId}/messages/${messageId}/delete-for-everyone`,
            {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Unable to delete message");
        }

        // Remove message from current user's chat
        setMessages((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] || []).filter(
                (msg) => msg.id !== messageId
            ),
        }));

        setDeletingMessageId(null);

    } catch (error) {
        alert(error.message);
    }
};



// Start editing a message
const startEditingMessage = (msg) => {
    setEditingMessageId(msg.id);
    setEditText(msg.text);
};

// Cancel editing
const cancelEditingMessage = () => {
    setEditingMessageId(null);
    setEditText("");
};

  // Simulate an incoming message for UI testing
  const simulateReceive = () => {
    if (!selectedUser || !currentUser) return;

    const newMessage = {
      id: Date.now(),
      senderId: selectedUser.id,
      text: "Hello! This is a simulated incoming message.",
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages((prev) => ({
      ...prev,
      [selectedUser.id]: [
        ...(prev[selectedUser.id] || []),
        newMessage,
      ],
    }));
  };

  // Open or create a conversation
const handleSelectUser = async (user) => {
    try {
        const token = localStorage.getItem("access_token");

        const response = await fetch(
            `${API_BASE_URL}/api/v1/conversations/`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    other_user_id: user.id,
                }),
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail || "Unable to open conversation"
            );
        }

       setConversationId(data.id);
      setSelectedUser(user);

      await loadMessages(data.id);

      connectWebSocket(data.id);

        console.log("Conversation opened:", data);

    } catch (error) {
        console.error("Conversation error:", error);
        alert(error.message);
    }
};

// Load previous messages
const loadMessages = async (id) => {
    try {
        const token = localStorage.getItem("access_token");

        const response = await fetch(
            `${API_BASE_URL}/api/v1/conversations/${id}/messages`,
            {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.detail || "Unable to load messages"
            );
        }

        const formattedMessages = data.map((msg) => ({
            id: msg.id,
            senderId: msg.sender_id,
            text: msg.content,
            time: new Date(msg.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
            }),
        }));

        setMessages((prev) => ({
            ...prev,
            [id]: formattedMessages,
        }));

    } catch (error) {
        console.error("Message loading error:", error);
        alert(error.message);
    }
};

// Connect to WebSocket
const connectWebSocket = (id) => {
    const token = localStorage.getItem("access_token");

    if (!token || !id) return;

    // Close previous connection
    if (websocketRef.current) {
        websocketRef.current.close();
    }

    const ws = new WebSocket(
        `ws://192.168.0.101:8000/api/v1/ws/${id}?token=${encodeURIComponent(token)}`
    );

    websocketRef.current = ws;

    ws.onopen = () => {
        console.log("WebSocket connected");
        setWsConnected(true);
    };

    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);

        if (data.type === "message") {
            const newMessage = {
                id: data.id,
                senderId: data.sender_id,
                text: data.content,
                time: new Date(data.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                }),
            };

            setMessages((prev) => ({
                ...prev,
                [id]: [
                    ...(prev[id] || []).filter(
                        (msg) => msg.id !== newMessage.id
                    ),
                    newMessage,
                ],
            }));
        }

        if (data.type === "message_updated") {
    setMessages((prev) => ({
        ...prev,
        [id]: (prev[id] || []).map((msg) =>
            msg.id === data.id
                ? {
                    ...msg,
                    text: data.content,
                    isEdited: data.is_edited,
                    editedAt: data.edited_at,
                }
                : msg
        ),
    }));
}

if (data.type === "message_deleted") {
    setMessages((prev) => ({
        ...prev,
        [id]: (prev[id] || []).filter(
            (msg) => msg.id !== data.message_id
        ),
    }));
}

        if (data.type === "error") {
            console.error(data.message);
        }
    };

    ws.onerror = (error) => {
        console.error("WebSocket error:", error);
    };

    ws.onclose = () => {
        console.log("WebSocket disconnected");
        setWsConnected(false);
    };
};
const handleBackToUsers = () => {
  if (websocketRef.current) {
    websocketRef.current.close();
    websocketRef.current = null;
  }

  setWsConnected(false);
  setSelectedUser(null);
  setConversationId(null);
};

  const filteredUsers = users.filter((user) => {
    if (user.id === currentUser?.id) return false;

    return (
      user.name.toLowerCase().includes(search.toLowerCase()) ||
      user.email.toLowerCase().includes(search.toLowerCase())
    );
  });

  // Login screen
  if (page === "login") {
    return (
      <div className="auth-container">
        <form className="auth-card" onSubmit={handleLogin}>
          <div className="auth-logo">
            <MessageCircle size={38} />
          </div>

          <h1>Welcome Back</h1>
          <p>Login to your Messenger account</p>

          <label>Username or Email</label>
          <input
            type="text"
            placeholder="Enter your username or email"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Enter your password"
            value={loginPassword}
            onChange={(e) => setLoginPassword(e.target.value)}
            required
          />

          <button className="primary-button" type="submit">
            Login
          </button>

          <p className="auth-switch">
            Don't have an account?
            <span onClick={() => setPage("register")}>
              {" "}Register
            </span>
          </p>
        </form>
      </div>
    );
  }

  // Registration screen
  if (page === "register") {
    return (
      <div className="auth-container">
        <form className="auth-card" onSubmit={handleRegister}>
          <div className="auth-logo">
            <MessageCircle size={38} />
          </div>

          <h1>Create Account</h1>
          <p>Join your Messenger community</p>

          <label>Username</label>
          <input
            type="text"
            placeholder="Enter your username"
            value={registerName}
            onChange={(e) => setRegisterName(e.target.value)}
            required
          />

          <label>Email Address</label>
          <input
            type="email"
            placeholder="Enter your email"
            value={registerEmail}
            onChange={(e) => setRegisterEmail(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            type="password"
            placeholder="Create a password"
            value={registerPassword}
            onChange={(e) => setRegisterPassword(e.target.value)}
            required
          />

          <button className="primary-button" type="submit">
            Register
          </button>

          <p className="auth-switch">
            Already have an account?
            <span onClick={() => setPage("login")}>
              {" "}Login
            </span>
          </p>
        </form>
      </div>
    );
  }

  // Messenger dashboard
  return (
    <div className="messenger-container">

      {/* Sidebar */}
      <aside className={`sidebar ${selectedUser ? "mobile-hidden" : ""}`}>

        <div className="sidebar-header">
          <div className="brand">
            <MessageCircle size={28} />
            <h2>Messenger</h2>
          </div>

          <button className="icon-button" onClick={handleLogout}>
            <LogOut size={19} />
          </button>
        </div>

        {/* Current user */}
        <div className="profile-section">
          <div className="avatar current-avatar">
            {currentUser?.avatar}
          </div>

          <div className="profile-details">
            <strong>{currentUser?.name}</strong>
            <small>My Account</small>
          </div>

          <span className="online-dot"></span>
        </div>

        {/* Search */}
        <div className="search-box">
          <Search size={18} />
          <input
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Online users */}
        <div className="section-heading">
          <span>ONLINE USERS</span>
          <span>{filteredUsers.filter((u) => u.online).length}</span>
        </div>

        <div className="online-users">
          {filteredUsers
            .filter((u) => u.online)
            .map((user) => (
              <div
                key={user.id}
                className="online-user"
                onClick={() => handleSelectUser(user)}
              >
                <div className="avatar small-avatar">
                  {user.avatar}
                  <span className="online-dot"></span>
                </div>
                <span>{user.name}</span>
              </div>
            ))}
        </div>

        {/* Conversations */}
        <div className="section-heading conversations-heading">
          <span>CHATS</span>
          <Plus size={18} />
        </div>

        <div className="conversation-list">
          {filteredUsers.map((user) => {
            const userMessages = [];
            const lastMessage = userMessages[userMessages.length - 1];

            return (
              <div
                key={user.id}
                className={`conversation-item ${
                  selectedUser?.id === user.id ? "active" : ""
                }`}
                onClick={() => handleSelectUser(user)}
              >
                <div className="avatar">
                  {user.avatar}
                  {user.online && <span className="online-dot"></span>}
                </div>

                <div className="conversation-details">
                  <strong>{user.name}</strong>
                  <small>
                    {lastMessage?.text || "Start a conversation"}
                  </small>
                </div>
              </div>
            );
          })}
        </div>

      </aside>

      {/* Chat window */}
      <main className={`chat-window ${!selectedUser ? "mobile-hidden" : ""}`}>

        {selectedUser ? (
          <>
            <header className="chat-header">
              <button
                className="icon-button back-button"
                onClick={handleBackToUsers}
              >
                <ArrowLeft size={20} />
              </button>

              <div className="avatar">
                {selectedUser.avatar}
              </div>

              <div className="chat-user-details">
                <strong>{selectedUser.name}</strong>
                <small>
                  {selectedUser.online ? "Online" : "Offline"}
                </small>
              </div>

              <div className="chat-actions">
                

                <button className="icon-button">
                  <MoreVertical size={20} />
                </button>
              </div>
            </header>

            {/* Messages */}
           {/* Messages */}
<div className="messages-area">
  <div className="date-label">TODAY</div>

  {(messages[conversationId] || []).map((msg) => {
    const isMine = msg.senderId === currentUser.id;

    return (
      <div
        key={msg.id}
        className={`message-row ${
          isMine ? "sent-row" : "received-row"
        }`}
      >
        <div
          className={`message-bubble ${
            isMine ? "sent-message" : "received-message"
          }`}
        >
     {editingMessageId === msg.id ? (
    <div className="edit-message-form">
        <input
            className="edit-message-input"
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            autoFocus
        />

        <div className="edit-message-actions">
            <button
                className="save-edit-btn"
                type="button"
                onClick={() => editMessage(msg.id)}
            >
                Save
            </button>

            <button
                className="cancel-edit-btn"
                type="button"
                onClick={cancelEditingMessage}
            >
                Cancel
            </button>
        </div>
    </div>
) : (
    <>
        <p>{msg.text}</p>

        {isMine && (
    <div className="message-actions">
        <button
            className="edit-message-btn"
            type="button"
            onClick={() => startEditingMessage(msg)}
        >
            Edit
        </button>

        <button
            className="delete-message-btn"
            type="button"
            onClick={() => setDeletingMessageId(msg.id)}
        >
            Delete
        </button>
   
{deletingMessageId === msg.id && (
    <div className="delete-message-options">
        <p className="delete-confirm-title">
            Delete this message?
        </p>

        <button
            className="delete-for-me-btn"
            type="button"
            onClick={() => deleteMessageForMe(msg.id)}
        >
            Delete for me
        </button>

        {isMine && (
            <button
                className="delete-for-everyone-btn"
                type="button"
                onClick={() => deleteMessageForEveryone(msg.id)}
            >
                Delete for everyone
            </button>
        )}

        <button
            className="cancel-delete-btn"
            type="button"
            onClick={() => setDeletingMessageId(null)}
        >
            Cancel
        </button>
    </div>
)}

    </div>
)}
    </>
)}

          <div className="message-meta">
            <span>{msg.time}</span>
            {isMine && (
              <CheckCheck size={15} className="read-icon" />
            )}
          </div>
        </div>
      </div>
    );
  })}

  {/* Automatic scroll target */}
  <div ref={messagesEndRef}></div>

</div>

            {/* Message input */}
            <form className="message-composer" onSubmit={sendMessage}>
              <button
                type="button"
                className="icon-button"
                title="Emoji (coming later)"
              >
                <Smile size={22} />
              </button>

              <button
                type="button"
                className="icon-button"
                title="Attachments (coming later)"
              >
                <Paperclip size={21} />
              </button>

              <input
                type="text"
                placeholder="Type a message..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />

              <button
                type="submit"
                className="send-button"
                disabled={!message.trim()}
              >
                <Send size={19} />
              </button>
            </form>
          </>
        ) : (
          <div className="empty-chat">
            <div className="empty-chat-icon">
              <MessageCircle size={55} />
            </div>

            <h2>Welcome to Messenger</h2>
            <p>Select a user from the sidebar to start chatting.</p>
          </div>
        )}

      </main>
    </div>
  );
}



export default App;
