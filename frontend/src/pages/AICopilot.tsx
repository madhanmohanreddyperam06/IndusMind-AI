import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Bot, MessageSquare, Plus, Send, Square, Trash2, User as UserIcon } from 'lucide-react';
import { apiService } from '../services/api';
import { useAuth } from '../context/useAuth';

interface ChatCitation {
  document_id: string;
  chunk_id: string;
  confidence?: number;
  text?: string;
  page_number?: number;
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  citations?: ChatCitation[];
  confidence?: number;
  provider?: string;
}

const STARTER_PROMPTS = [
  'Which equipment items require inspection or maintenance?',
  'Summarize failure root causes and corrective procedures.',
  'What safety regulations and engineering standards apply?',
];

const AICopilot: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { hasPermission } = useAuth();
  const canViewHistory = hasPermission('ai.history');
  const canViewSettings = hasPermission('settings.view');

  const [conversations, setConversations] = useState<
    Array<{ conversation_id: string; title: string | null; updated_at: string }>
  >([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState(searchParams.get('q') || '');
  const [streaming, setStreaming] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState('');
  const [activeProvider, setActiveProvider] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    if (!canViewHistory) return;
    try {
      const list = await apiService.getConversations();
      setConversations(list);
    } catch {
      return;
    }
  }, [canViewHistory]);

  useEffect(() => {
    const prefill = searchParams.get('q');
    if (prefill) {
      setQuestion(prefill);
    }
  }, [searchParams]);

  useEffect(() => {
    loadConversations();
    if (canViewSettings) {
      apiService
        .getRagConfig()
        .then((cfg) => setActiveProvider(cfg.llm_provider))
        .catch(() => {});
    }
  }, [loadConversations, canViewSettings]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSelectConversation = async (conversationId: string) => {
    setActiveConversationId(conversationId);
    setLoadingHistory(true);
    setError('');
    try {
      const history = await apiService.getConversationMessages(conversationId);
      setMessages(
        history.map((msg) => ({
          role: msg.role,
          content: msg.content,
          citations: msg.metadata?.citations,
          confidence: msg.metadata?.confidence,
          provider: msg.metadata?.provider,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load conversation messages');
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setActiveConversationId(null);
    setMessages([]);
    setError('');
  };

  const handleDeleteConversation = async (conversationId: string) => {
    try {
      await apiService.deleteConversation(conversationId);
      setConversations((prev) => prev.filter((c) => c.conversation_id !== conversationId));
      if (activeConversationId === conversationId) {
        handleNewChat();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete conversation');
    }
  };

  const submitQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || streaming) return;

    setError('');
    setQuestion('');
    setStreaming(true);

    let convId = activeConversationId;
    if (!convId) {
      try {
        const created = await apiService.startConversation(trimmed.slice(0, 60));
        convId = created.conversation_id;
        setActiveConversationId(convId);
        loadConversations();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to start conversation');
        setStreaming(false);
        return;
      }
    }

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: trimmed },
      { role: 'assistant', content: '' },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      let accumulated = '';
      await apiService.streamRagAnswer(
        {
          question: trimmed,
          conversation_id: convId,
        },
        (event) => {
          if (event.error) {
            setError(event.error);
          }
          if (event.chunk) {
            accumulated += event.chunk;
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last?.role === 'assistant') {
                next[next.length - 1] = { ...last, content: accumulated };
              }
              return next;
            });
          }
          if (event.is_final || event.done) {
            if (event.provider) {
              setActiveProvider(event.provider);
            }
            const finalContent = event.answer || accumulated;
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last?.role === 'assistant') {
                next[next.length - 1] = {
                  role: 'assistant',
                  content: finalContent || event.error || 'No answer generated.',
                  citations: event.citations,
                  confidence: event.confidence,
                  provider: event.provider,
                };
              }
              return next;
            });
          }
        },
        controller.signal
      );
      loadConversations();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        const msg = err instanceof Error ? err.message : 'Failed to generate answer';
        setError(msg);
        setMessages((prev) => prev.filter((_, idx) => idx !== prev.length - 1 || prev[idx].content !== ''));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-[calc(100vh-10rem)] min-h-[540px]">
      <aside className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900">Conversations</h2>
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5">
          {conversations.length === 0 ? (
            <p className="text-xs text-gray-500 py-4 text-center">
              {canViewHistory ? 'No saved conversations yet.' : 'Start a session below.'}
            </p>
          ) : (
            conversations.map((conv) => {
              const active = conv.conversation_id === activeConversationId;
              return (
                <div
                  key={conv.conversation_id}
                  className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                    active ? 'bg-gray-900 text-white font-semibold dark:bg-white dark:text-black' : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectConversation(conv.conversation_id)}
                    className="flex items-center gap-2 truncate text-left flex-1"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{conv.title || 'Untitled session'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(conv.conversation_id)}
                    aria-label="Delete conversation"
                    className={`opacity-70 hover:opacity-100 p-1 ${active ? 'text-white dark:text-black' : 'text-gray-500 hover:text-gray-900'}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      <section className="lg:col-span-3 bg-white rounded-xl border border-gray-200 flex flex-col shadow-sm overflow-hidden">
        <header className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-gray-900">Industrial AI Copilot</h1>
            <p className="text-xs text-gray-500">
              Grounded answers over processed documents, knowledge graph, and vector search
            </p>
          </div>
          {activeProvider && (
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-900 border border-gray-300">
              Provider: {activeProvider}
            </span>
          )}
        </header>

        {error && (
          <div className="mx-5 mt-4 bg-gray-100 border border-gray-400 text-gray-900 px-4 py-2.5 rounded-lg text-xs flex items-center justify-between gap-2">
            <span>{error}</span>
            <Link to="/documents" className="font-semibold underline shrink-0">
              Manage Documents
            </Link>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loadingHistory ? (
            <div className="text-center text-sm text-gray-500 py-10">Loading conversation history...</div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-lg mx-auto space-y-4">
              <div className="w-11 h-11 rounded-full bg-gray-100 text-gray-900 border border-gray-300 flex items-center justify-center">
                <Bot className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Ask across your industrial knowledge base</h2>
                <p className="text-xs text-gray-500 mt-1">
                  Ensure at least one document has run Prepare AI in Documents for grounded citations.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => submitQuestion(prompt)}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role !== 'user' && (
                  <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-900 border border-gray-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-xl px-4 py-3 text-sm space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-gray-900 text-white'
                      : 'bg-gray-50 border border-gray-200 text-gray-900'
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed">
                    {msg.content || (streaming && idx === messages.length - 1 ? 'Thinking...' : '')}
                  </div>

                  {msg.role === 'assistant' && (msg.confidence !== undefined || (msg.citations && msg.citations.length > 0)) && (
                    <div className="pt-2 border-t border-gray-200 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                        {msg.confidence !== undefined && (
                          <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-900 border border-gray-300 font-semibold">
                            Confidence {Math.round(msg.confidence * 100)}%
                          </span>
                        )}
                        {msg.provider && <span>via {msg.provider}</span>}
                      </div>

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1 font-semibold text-gray-700">
                            <BookOpen className="h-3 w-3" aria-hidden="true" />
                            <span>Sources ({msg.citations.length})</span>
                          </div>
                          {msg.citations.slice(0, 4).map((cit, cIdx) => (
                            <div
                              key={`${cit.chunk_id}-${cIdx}`}
                              className="p-2 rounded bg-white border border-gray-200 text-[11px] text-gray-600 space-y-0.5"
                            >
                              <div className="flex items-center justify-between font-medium text-gray-900">
                                <Link to={`/documents/${cit.document_id}`} className="hover:underline">
                                  Document {cit.document_id.slice(0, 8)}...
                                </Link>
                                {cit.page_number && <span>Page {cit.page_number}</span>}
                              </div>
                              {cit.text && <p className="line-clamp-2">{cit.text}</p>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-full bg-gray-900 dark:bg-white text-white dark:text-black flex items-center justify-center shrink-0 mt-0.5">
                    <UserIcon className="h-4 w-4" aria-hidden="true" />
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuestion(question);
          }}
          className="p-4 border-t border-gray-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            disabled={streaming}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about your manuals, failures, or standards..."
            aria-label="Ask AI Copilot"
            className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-white disabled:opacity-60"
          />
          {streaming ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!question.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Ask
            </button>
          )}
        </form>
      </section>
    </div>
  );
};

export default AICopilot;
