import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { aiApi } from '@/services/api';
import '@/styles/components/shared/AISidebarWidget.css';
import { useAuth } from '@/context/AuthContext';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function AISidebarWidget() {
  const { user } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        role: 'assistant',
        content: `Hi ${user?.name?.split(' ')[0] || user?.username}! 👋 I'm your Intellect AI assistant. Ask me anything about your courses, topics, or learning goals!`,
      }]);
    }
  }, [open]);

  useEffect(() => {
    if (open && !minimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

    // Only show for authenticated users, not on auth pages
  if (!user || location.pathname.startsWith('/auth')) return null;

  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg: Message = { role: 'user', content: input.trim() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    try {
      const res = await aiApi.chat({ message: userMsg.content, history: messages.slice(-8) });
      setMessages(prev => [...prev, { role: 'assistant', content: res.data.reply }]);
    } catch (err: any) {
      const detail = err.response?.data?.detail;
      const errMsg = typeof detail === 'string' && detail
        ? detail
        : err.code === 'ECONNABORTED' ? 'The AI took too long to respond. Please try again.'
        : 'AI is unavailable right now. Please try again in a moment.';
      setMessages(prev => [...prev, { role: 'assistant', content: errMsg }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          className="ai-fab"
          onClick={() => setOpen(true)}
          title="Ask Intellect AI"
          aria-label="Open Intellect AI assistant"
        >
          <i className="bi bi-robot" />
        </button>
      )}

      {/* Chat panel */}
      {open && (
        <div className={`ai-panel${minimized ? ' is-minimized' : ''}`} role="dialog" aria-label="Intellect AI assistant">
          {/* Header */}
          <div
            style={{
              background: 'linear-gradient(135deg, var(--primary), var(--primary-dark))',
              padding: '0.75rem 1rem',
              display: 'flex', alignItems: 'center', gap: '0.625rem',
              cursor: 'pointer', flexShrink: 0,
            }}
            onClick={() => setMinimized(p => !p)}
          >
            <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <i className="bi bi-robot text-white" style={{ fontSize: '0.875rem' }} />
            </div>
            <div style={{ flex: 1 }}>
              <div className="fw-700 text-white" style={{ fontSize: '0.875rem', lineHeight: 1 }}>Intellect AI</div>
              <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.7)', lineHeight: 1, marginTop: 2 }}>
                {loading ? 'Thinking…' : 'Online · Ask me anything'}
              </div>
            </div>
            <div className="d-flex gap-1">
              <button
                className="btn btn-sm p-0"
                style={{ width: 24, height: 24, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', color: '#fff', border: 'none', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                onClick={e => { e.stopPropagation(); setMinimized(p => !p); }}
                aria-label={minimized ? 'Expand chat' : 'Minimise chat'}
              >
                <i className={`bi bi-chevron-${minimized ? 'up' : 'down'}`} />
              </button>
              <button
                className="btn btn-sm p-0"
                style={{ width: 24, height: 24, borderRadius: '50%', background: 'rgba(255,255,255,0.15)', color: '#fff', border: 'none', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                onClick={e => { e.stopPropagation(); setOpen(false); setMinimized(false); }}
                aria-label="Close chat"
              >
                <i className="bi bi-x" />
              </button>
            </div>
          </div>

          {!minimized && (
            <>
              {/* Messages */}
              <div className="ai-panel__messages" aria-live="polite">
                {messages.map((msg, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    {msg.role === 'assistant' && (
                      <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: 8, flexShrink: 0, alignSelf: 'flex-end' }}>
                        <i className="bi bi-robot text-primary" style={{ fontSize: '0.65rem' }} />
                      </div>
                    )}
                    <div style={{
                      maxWidth: '80%',
                      padding: '0.5rem 0.75rem',
                      borderRadius: msg.role === 'user' ? '1rem 1rem 0.25rem 1rem' : '1rem 1rem 1rem 0.25rem',
                      background: msg.role === 'user' ? 'var(--primary)' : 'var(--bg)',
                      color: msg.role === 'user' ? '#fff' : 'var(--text)',
                      border: msg.role === 'assistant' ? '1px solid var(--border)' : 'none',
                      fontSize: '0.8rem', lineHeight: 1.5,
                      whiteSpace: 'pre-wrap', wordBreak: 'break-word',
                    }}>
                      {msg.content}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 24, height: 24, borderRadius: '50%', background: 'var(--primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <i className="bi bi-robot text-primary" style={{ fontSize: '0.65rem' }} />
                    </div>
                    <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '1rem 1rem 1rem 0.25rem', padding: '0.5rem 0.875rem' }}>
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        {[0, 1, 2].map(i => (
                          <div key={i} style={{
                            width: 6, height: 6, borderRadius: '50%', background: 'var(--primary)',
                            animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
                          }} />
                        ))}
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick prompts */}
              {messages.length <= 1 && (
                <div style={{ padding: '0 0.875rem', display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                  {[
                    'Explain a concept',
                    'Help me study',
                    'Quiz me on a topic',
                    'Summarize my course',
                  ].map(prompt => (
                    <button
                      key={prompt}
                      onClick={() => { setInput(prompt); }}
                      style={{
                        background: 'var(--primary-light)', color: 'var(--primary)',
                        border: '1px solid var(--primary-light)', borderRadius: 999,
                        padding: '0.2rem 0.6rem', fontSize: '0.72rem', cursor: 'pointer',
                        transition: 'var(--transition)',
                      }}
                      onMouseEnter={e => { (e.currentTarget.style.background = 'var(--primary)'); (e.currentTarget.style.color = '#fff'); }}
                      onMouseLeave={e => { (e.currentTarget.style.background = 'var(--primary-light)'); (e.currentTarget.style.color = 'var(--primary)'); }}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              {/* Input */}
              <div style={{ padding: '0.625rem 0.875rem', borderTop: '1px solid var(--border)', display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
                <textarea
                  className="ai-panel__input"
                  aria-label="Message Intellect AI"
                  maxLength={4000}
                  rows={1}
                  placeholder="Ask anything…"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
                  style={{
                    flex: 1, resize: 'none', border: '1px solid var(--border)',
                    borderRadius: 999, padding: '0.4rem 0.875rem',
                    outline: 'none', background: 'var(--bg)', color: 'var(--text)',
                    fontFamily: 'var(--font-body)', lineHeight: 1.4,
                    maxHeight: 80,
                  }}
                  onFocus={e => (e.target.style.borderColor = 'var(--primary)')}
                  onBlur={e => (e.target.style.borderColor = 'var(--border)')}
                />
                <button
                  aria-label="Send message"
                  onClick={sendMessage}
                  disabled={loading || !input.trim()}
                  style={{
                    width: 34, height: 34, borderRadius: '50%',
                    background: loading || !input.trim() ? 'var(--border)' : 'var(--primary)',
                    border: 'none', color: '#fff', cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0, transition: 'var(--transition)', fontSize: '0.875rem',
                  }}
                >
                  {loading ? <span className="spinner-border spinner-border-sm" style={{ width: 14, height: 14 }} /> : <i className="bi bi-send-fill" />}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
