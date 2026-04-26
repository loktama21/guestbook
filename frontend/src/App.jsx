import { useState, useEffect } from 'react';

const API_URL = '/api';

export default function App() {
  const [messages, setMessages] = useState([]);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function loadMessages() {
    try {
      const res = await fetch(`${API_URL}/messages`);
      if (!res.ok) throw new Error('Failed to load messages');
      const data = await res.json();
      setMessages(data);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    loadMessages();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !message.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, message }),
      });
      if (!res.ok) throw new Error('Failed to post message');
      setName('');
      setMessage('');
      await loadMessages();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 600, margin: '40px auto', fontFamily: 'sans-serif', padding: '0 20px' }}>
      <h1>Guestbook</h1>

      <form onSubmit={handleSubmit} style={{ marginBottom: 30 }}>
        <div style={{ marginBottom: 10 }}>
          <input
            type="text"
            placeholder="Your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ width: '100%', padding: 8, fontSize: 14 }}
          />
        </div>
        <div style={{ marginBottom: 10 }}>
          <textarea
            placeholder="Your message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            style={{ width: '100%', padding: 8, fontSize: 14, fontFamily: 'inherit' }}
          />
        </div>
        <button type="submit" disabled={loading} style={{ padding: '8px 16px', fontSize: 14 }}>
          {loading ? 'Posting...' : 'Sign guestbook'}
        </button>
      </form>

      {error && <p style={{ color: 'red' }}>Error: {error}</p>}

      <h2>Messages</h2>
      {messages.length === 0 ? (
        <p>No messages yet. Be the first!</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {messages.map((m) => (
            <li key={m.id} style={{ borderBottom: '1px solid #ddd', padding: '12px 0' }}>
              <strong>{m.name}</strong>
              <span style={{ color: '#888', fontSize: 12, marginLeft: 10 }}>
                {new Date(m.created_at).toLocaleString()}
              </span>
              <p style={{ margin: '6px 0 0' }}>{m.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}