import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import '../css/global.css';

export default function HelpAssistant() {
  const { API } = useAuth();
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'I am the CivicLens helpdesk assistant. I can help with complaint registration, tracking, categories, and SLA. Type your question below.' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setMessages((m) => [...m, { role: 'user', text }]);
    setInput('');
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/chatbot/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      });
      const data = await res.json().catch(() => ({}));
      setMessages((m) => [...m, { role: 'assistant', text: data.reply || 'No response.' }]);
    } catch (_) {
      setMessages((m) => [...m, { role: 'assistant', text: 'Request failed. Please try again.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="app-main">
      <h2 className="section-title">Help Assistant</h2>
      <div className="panel" style={{ maxWidth: '640px' }}>
        <div style={{ minHeight: 280, maxHeight: 400, overflowY: 'auto', marginBottom: '1rem', paddingRight: '0.5rem' }}>
          {messages.map((msg, i) => (
            <div
              key={i}
              style={{
                marginBottom: '0.75rem',
                padding: '0.5rem 0.75rem',
                borderRadius: 4,
                background: msg.role === 'user' ? '#e3f2fd' : '#f5f5f5',
                marginLeft: msg.role === 'user' ? '2rem' : 0,
                marginRight: msg.role === 'user' ? 0 : '2rem',
              }}
            >
              <strong>{msg.role === 'user' ? 'You' : 'CivicLens Assistant'}:</strong> {msg.text}
            </div>
          ))}
          {loading && <p style={{ margin: 0, color: '#666' }}>…</p>}
          <div ref={bottomRef} />
        </div>
        <form onSubmit={send}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question (e.g. how to register, categories, SLA)"
              disabled={loading}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem' }} disabled={loading}>
            Send
          </button>
        </form>
      </div>
    </main>
  );
}
