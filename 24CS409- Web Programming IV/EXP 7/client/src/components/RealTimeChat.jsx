import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, SOCKET_URL } from '../api';

function formatTimestamp(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function RealTimeChat({ token, currentUser }) {
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('connecting'); // connecting | connected | disconnected
  const [error, setError] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);

  const socketRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    let active = true;

    async function loadHistory() {
      setLoadingHistory(true);
      try {
        const res = await api.getMessages(token);
        if (active) {
          setMessages(res.messages || []);
          setError('');
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Could not load previous messages.');
        }
      } finally {
        if (active) setLoadingHistory(false);
      }
    }

    loadHistory();

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      if (!active) return;
      setStatus('connected');
      setError('');
    });

    socket.on('disconnect', () => {
      if (!active) return;
      setStatus('disconnected');
    });

    socket.on('connect_error', (err) => {
      if (!active) return;
      setStatus('disconnected');
      setError(err.message || 'Unable to connect to real-time chat server.');
    });

    socket.on('receive_message', (incoming) => {
      if (!active || !incoming) return;
      setMessages((prev) => {
        if (incoming._id && prev.some((m) => m._id === incoming._id)) {
          return prev;
        }
        return [...prev, incoming];
      });
    });

    return () => {
      active = false;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSend(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const socket = socketRef.current;
    if (!socket || !socket.connected) {
      setError('Chat is disconnected. Please wait to reconnect.');
      return;
    }

    setSending(true);
    setError('');
    socket.emit('send_message', { text }, (ack) => {
      setSending(false);
      if (ack?.success) {
        setDraft('');
      } else {
        setError(ack?.message || 'Failed to send message.');
      }
    });
  }

  const statusLabel =
    status === 'connected'
      ? 'Connected'
      : status === 'connecting'
      ? 'Connecting...'
      : 'Disconnected';

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <div>
          <h2>IdeaSpace Live Chat</h2>
          <p>Messages sync instantly across all connected browsers via Socket.IO.</p>
        </div>
        <span className={`chat-status chat-status-${status}`}>
          <span className="chat-status-dot" aria-hidden="true" />
          {statusLabel}
        </span>
      </div>

      {error && <div className="chat-error" role="alert">{error}</div>}

      <div className="chat-messages" aria-live="polite">
        {loadingHistory ? (
          <p className="chat-empty">Loading chat history from MongoDB...</p>
        ) : messages.length === 0 ? (
          <p className="chat-empty">
            No messages yet. Say hello to start a real-time conversation!
          </p>
        ) : (
          messages.map((msg) => {
            const isOwn =
              msg.sender === currentUser.id ||
              msg.sender?._id === currentUser.id;
            const initials = (msg.senderName || 'U')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0].toUpperCase())
              .join('');

            return (
              <article
                className={`chat-bubble-row ${isOwn ? 'own' : ''}`}
                key={msg._id || `${msg.sender}-${msg.createdAt}`}
              >
                {!isOwn && <div className="avatar chat-avatar">{initials}</div>}
                <div className="chat-bubble">
                  <div className="chat-bubble-meta">
                    <strong>{isOwn ? 'You' : msg.senderName}</strong>
                    <small>{formatTimestamp(msg.createdAt)}</small>
                  </div>
                  <p>{msg.text}</p>
                </div>
              </article>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input-bar" onSubmit={handleSend}>
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Type a message and press Send..."
          maxLength={1000}
          disabled={status !== 'connected' || sending}
        />
        <button
          type="submit"
          className="dark-pill-btn"
          disabled={status !== 'connected' || sending || !draft.trim()}
        >
          {sending ? 'Sending...' : 'Send'}
        </button>
      </form>
    </div>
  );
}

export default RealTimeChat;
