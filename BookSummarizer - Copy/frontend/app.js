const { useState, useEffect, useRef } = React;

// API URL helper
const API_URL = "http://127.0.0.1:8000";

function BookDetail({ book, user_id, initialDetails, onBack, isStreaming, isInline = false }) {
    const [detailTab, setDetailTab] = useState('summary');
    const [bookDetails, setBookDetails] = useState(initialDetails || null);
    const [chunks, setChunks] = useState([]);
    const [chatQuery, setChatQuery] = useState("");
    const [chatHistory, setChatHistory] = useState([]);
    const [chatLoading, setChatLoading] = useState(false);
    const [mindmapString, setMindmapString] = useState("");
    const [mmLoading, setMMLoading] = useState(false);
    const [fetchLoading, setFetchLoading] = useState(!initialDetails && !book.summary);
    const mmRef = useRef(null);
    const chatEndRef = useRef(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        if (detailTab === 'chat') {
            scrollToBottom();
        }
    }, [chatHistory, detailTab, chatLoading]);

    useEffect(() => {
        const loadDetails = async () => {
            // Don't fetch if we're currently streaming the summary
            if (isStreaming || (!book.book_id || book.book_id === 'null')) return;
            setFetchLoading(true);
            try {
                const res = await fetch(`${API_URL}/summaries/${book.book_id}?user_id=${user_id}`);
                const data = await res.json();
                if (data && data.length > 0) {
                    setBookDetails({
                        summary: data[0].summary_text,
                        summary_type: data[0].summary_type || 'detailed',
                        raw_text: data[0].raw_text || ""
                    });
                    setChunks(data[0].chunks || []);
                } else {
                    // Fallback if no summaries found but we have the summary from props
                    setBookDetails(prev => ({
                        ...prev,
                        summary: prev?.summary || initialDetails?.summary || "No summary found.",
                        raw_text: prev?.raw_text || initialDetails?.raw_text || "Raw text not loaded."
                    }));
                }
            } catch (err) {
                console.error(err);
            } finally {
                setFetchLoading(false);
            }
        };

        // Only load if we aren't streaming, or if we have no initial details
        if (book && book.book_id && book.book_id !== 'null' && !isStreaming) {
            // If we have initial details but no chunks, we might want to fetch chunks later
            // But for now, let's fetch if we're not streaming
            loadDetails();
        }
    }, [book.book_id, user_id, isStreaming]);

    // Sync streaming summary into bookDetails
    useEffect(() => {
        if (initialDetails && initialDetails.summary) {
            setBookDetails(prev => ({
                ...(prev || {}),
                summary: initialDetails.summary,
                raw_text: initialDetails.raw_text || prev?.raw_text
            }));
        }
    }, [initialDetails?.summary, initialDetails?.raw_text]);

    useEffect(() => {
        if (detailTab === 'mindmap' && mindmapString && mmRef.current) {
            mmRef.current.removeAttribute('data-processed');
            mermaid.contentLoaded();
        }
    }, [detailTab, mindmapString]);

    const loadMindmap = async () => {
        if (mindmapString || !book.book_id || book.book_id === 'null') return;
        setMMLoading(true);
        try {
            const res = await fetch(`${API_URL}/mindmap?book_id=${book.book_id}&user_id=${user_id}`);
            const data = await res.json();
            if (res.ok) {
                setMindmapString(data.mindmap);
            } else {
                console.error("Mindmap error:", data.detail);
                setMindmapString("Error loading concepts.");
            }
        } catch (err) {
            console.error(err);
            setMindmapString("Connection error.");
        } finally {
            setMMLoading(false);
        }
    };

    const handleChatSubmit = async (e) => {
        e.preventDefault();
        if (!chatQuery.trim() || chatLoading) return;
        const userMsg = chatQuery; setChatQuery("");
        setChatHistory(prev => [...prev, { role: 'user', text: userMsg }]);
        setChatLoading(true);
        try {
            const res = await fetch(`${API_URL}/chat?book_id=${book.book_id}&user_id=${user_id}&query=${encodeURIComponent(userMsg)}`);
            const data = await res.json();
            setChatHistory(prev => [...prev, { role: 'bot', text: data.answer }]);
        } catch (err) { setChatHistory(prev => [...prev, { role: 'bot', text: "Error connecting to AI Buddy." }]); }
        finally { setChatLoading(false); }
    };

    const renderChatMessages = (messages, isLoading) => (
        <div style={{ display: 'flex', flexDirection: 'column', padding: '1rem', gap: '1rem' }}>
            {messages.length === 0 && <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>Ask me anything about "{book?.title || 'your library'}"</p>}
            {messages.map((msg, i) => (
                <div key={i} className={`chat-message ${msg.role}`} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ fontSize: '0.95rem', lineHeight: '1.5' }}>{msg.text}</span>
                    <span style={{ fontSize: '0.7rem', opacity: 0.7, alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                        {msg.role === 'user' ? 'You' : 'BookBuddy AI'}
                    </span>
                </div>
            ))}
            {isLoading && (
                <div className="chat-message bot">
                    <div className="typing-indicator">
                        <span></span><span></span><span></span>
                    </div>
                </div>
            )}
            <div ref={chatEndRef} />
        </div>
    );

    if (fetchLoading) return <div className="container" style={{ textAlign: 'center' }}><div className="loading-spinner" style={{ borderColor: 'var(--accent-blue)', margin: '10rem auto' }}></div></div>;

    return (
        <div className="input-card glass">
            {onBack && !isInline && <button className="pill" onClick={onBack} style={{ marginBottom: '2rem' }}>← Back to Library</button>}
            {!isInline && <h2 className="card-title" style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>{book.title}</h2>}
            {!isInline && <p style={{ color: 'var(--text-secondary)', marginBottom: '3rem', fontWeight: 600 }}>By {book.author || 'Unknown'}</p>}

            {!isInline && (
                <div className="sub-nav">
                    <div className={`sub-nav-item ${detailTab === 'summary' ? 'active' : ''}`} onClick={() => setDetailTab('summary')}>📖 Summary</div>
                    <div className={`sub-nav-item ${detailTab === 'source' ? 'active' : ''}`} onClick={() => setDetailTab('source')}>📄 Source Content</div>
                    <div className={`sub-nav-item ${detailTab === 'mindmap' ? 'active' : ''}`} onClick={() => { setDetailTab('mindmap'); loadMindmap(); }}>🗺️ Concept Map</div>
                    <div className={`sub-nav-item ${detailTab === 'chat' ? 'active' : ''}`} onClick={() => setDetailTab('chat')}>💬 Book Buddy</div>
                </div>
            )}

            {detailTab === 'summary' && bookDetails && (
                <div style={{ fontFamily: 'var(--serif-font)', fontSize: '1.25rem', lineHeight: 1.8, whiteSpace: 'pre-wrap' }}>
                    {bookDetails.summary}
                </div>
            )}

            {detailTab === 'source' && bookDetails && (
                <div className="source-view">
                    <h3 style={{ fontFamily: 'var(--serif-font)', marginBottom: '1rem' }}>Raw Text</h3>
                    <div className="glass" style={{ padding: '1.5rem', maxHeight: '400px', overflowY: 'auto', fontSize: '0.9rem', whiteSpace: 'pre-wrap', marginBottom: '2rem', background: 'white' }}>
                        {bookDetails.raw_text}
                    </div>

                    <h3 style={{ fontFamily: 'var(--serif-font)', marginBottom: '1rem' }}>Architectural Chunks ({chunks.length})</h3>
                    <div className="chunks-grid" style={{ display: 'grid', gap: '1rem' }}>
                        {chunks.map((c, i) => (
                            <div key={i} className="glass" style={{ padding: '1rem', fontSize: '0.85rem', background: 'rgba(255,255,255,0.5)', borderLeft: `4px solid var(--accent-blue)` }}>
                                <small style={{ fontWeight: 700, color: 'var(--accent-blue)' }}>SEGMENT {i + 1}</small>
                                <p style={{ marginTop: '0.5rem' }}>{c}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {detailTab === 'mindmap' && (
                <div className="diagram-container glass">
                    {mmLoading ? <div className="loading-spinner" style={{ borderColor: 'var(--accent-blue)' }}></div> :
                        <pre className="mermaid" ref={mmRef}>{mindmapString}</pre>}
                </div>
            )}

            {detailTab === 'chat' && (
                <div className="chat-interface">
                    <div className="chat-container glass" style={{ height: '400px', overflowY: 'auto', background: 'rgba(255, 255, 255, 0.4)', border: '1px solid var(--border-glass)' }}>
                        {renderChatMessages(chatHistory, chatLoading)}
                    </div>
                    <form onSubmit={handleChatSubmit} className="chat-input-row" style={{ marginTop: '1.5rem' }}>
                        <input className="chat-input glass" placeholder="What happens in chapter 3?" value={chatQuery} onChange={(e) => setChatQuery(e.target.value)} disabled={chatLoading} />
                        <button className="btn-chat-send" type="submit" disabled={chatLoading}>Ask</button>
                    </form>
                </div>
            )}
        </div>
    );
}

function FloatingBot({ user_id }) {
    const [isOpen, setIsOpen] = useState(false);
    const [mode, setMode] = useState('chat'); // 'chat' or 'quiz'
    const [query, setQuery] = useState("");
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(false);
    const [quiz, setQuiz] = useState(null);
    const [currentQuestion, setCurrentQuestion] = useState(0);
    const [score, setScore] = useState(0);
    const [quizFinished, setQuizFinished] = useState(false);
    const [selectedAnswer, setSelectedAnswer] = useState(null);
    const chatContextRef = useRef(null);

    useEffect(() => {
        if (isOpen && mode === 'chat') {
            chatContextRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [history, isOpen, mode, loading]);

    // Reset quiz/chat when mode or window state changes to ensure we get fresh data
    useEffect(() => {
        if (isOpen && mode === 'quiz') {
            setQuiz(null);
            setQuizFinished(false);
        }
    }, [isOpen, mode]);

    const handleChat = async (e) => {
        e.preventDefault();
        if (!query.trim() || loading) return;
        const userMsg = query; setQuery("");
        setHistory(prev => [...prev, { role: 'user', text: userMsg }]);
        setLoading(true);
        try {
            const res = await fetch(`${API_URL}/global-chat?user_id=${user_id}&query=${encodeURIComponent(userMsg)}`);
            const data = await res.json();
            setHistory(prev => [...prev, { role: 'bot', text: data.answer }]);
        } catch (err) { setHistory(prev => [...prev, { role: 'bot', text: "Error connecting to AI." }]); }
        finally { setLoading(false); }
    };

    const startQuiz = async () => {
        setMode('quiz'); setLoading(true); setQuizFinished(false); setScore(0); setCurrentQuestion(0); setSelectedAnswer(null);
        try {
            const res = await fetch(`${API_URL}/quiz?user_id=${user_id}`);
            const data = await res.json();
            setQuiz(data.quiz);
        } catch (err) { console.error(err); } finally { setLoading(false); }
    };

    const handleAnswer = (idx) => {
        setSelectedAnswer(idx);
        if (idx === quiz[currentQuestion].answer) setScore(s => s + 1);
        setTimeout(() => {
            if (currentQuestion + 1 < quiz.length) {
                setCurrentQuestion(c => c + 1);
                setSelectedAnswer(null);
            } else { setQuizFinished(true); }
        }, 1000);
    };

    return (
        <div>
            <div className="bot-bubble" onClick={() => setIsOpen(!isOpen)}>🤖</div>
            {isOpen && (
                <div className="floating-bot-window glass">
                    <div className="bot-header">
                        <span style={{ fontWeight: 800 }}>BookBuddy AI</span>
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button className="pill active" style={{ padding: '4px 12px', fontSize: '0.75rem' }} onClick={() => mode === 'chat' ? startQuiz() : setMode('chat')}>
                                {mode === 'chat' ? '🎯 Start Quiz' : '💬 Chat Mode'}
                            </button>
                            <button onClick={() => setIsOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer', fontSize: '1.25rem' }}>✕</button>
                        </div>
                    </div>

                    <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>
                        {mode === 'chat' ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                {history.length === 0 && <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>Hi! I can answer questions across all your summarized books. Ask me anything!</p>}
                                {history.map((msg, i) => (
                                    <div key={i} className={`chat-message ${msg.role}`} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <span style={{ fontSize: '0.95rem', lineHeight: '1.5' }}>{msg.text}</span>
                                        <span style={{ fontSize: '0.7rem', opacity: 0.7, alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                                            {msg.role === 'user' ? 'You' : 'BookBuddy AI'}
                                        </span>
                                    </div>
                                ))}
                                {loading && (
                                    <div className="chat-message bot" style={{ fontSize: '0.9rem' }}>
                                        <div className="typing-indicator">
                                            <span></span><span></span><span></span>
                                        </div>
                                    </div>
                                )}
                                <div ref={chatContextRef} />
                            </div>
                        ) : (
                            <div style={{ padding: '0.5rem' }}>
                                {loading ? <div className="loading-spinner" style={{ borderColor: 'var(--accent-blue)', margin: '2rem auto' }}></div> : (
                                    quizFinished ? (
                                        <div style={{ textAlign: 'center' }}>
                                            <h3 style={{ fontFamily: 'var(--serif-font)' }}>Quiz Completed!</h3>
                                            <p style={{ fontSize: '3rem', margin: '2rem 0' }}>{score} / {quiz.length}</p>
                                            <button className="btn-generate" style={{ padding: '0.75rem 2rem', marginTop: 0 }} onClick={startQuiz}>Try Again</button>
                                        </div>
                                    ) : (
                                        quiz && quiz[currentQuestion] && (
                                            <div>
                                                <h4 style={{ marginBottom: '1.5rem' }}>Q: {quiz[currentQuestion].question}</h4>
                                                {quiz[currentQuestion].options.map((opt, i) => (
                                                    <div key={i} className={`quiz-option glass ${selectedAnswer !== null ? (i === quiz[currentQuestion].answer ? 'correct' : (i === selectedAnswer ? 'wrong' : '')) : ''}`} onClick={() => selectedAnswer === null && handleAnswer(i)}>
                                                        {opt}
                                                    </div>
                                                ))}
                                            </div>
                                        )
                                    )
                                )}
                            </div>
                        )}
                    </div>

                    {mode === 'chat' && (
                        <form onSubmit={handleChat} style={{ padding: '1.5rem', background: 'white', borderTop: '1px solid var(--border-glass)', display: 'flex', gap: '0.75rem' }}>
                            <input className="chat-input glass" style={{ fontSize: '0.9rem' }} placeholder="Ask AI Assistant..." value={query} onChange={e => setQuery(e.target.value)} />
                            <button className="btn-chat-send" style={{ borderRadius: '10px' }}>→</button>
                        </form>
                    )}
                </div>
            )}
        </div>
    );
}

function HistoryView({ user_id }) {
    const [books, setBooks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedBook, setSelectedBook] = useState(null);

    useEffect(() => {
        fetch(`${API_URL}/books?user_id=${user_id}`)
            .then(res => res.json())
            .then(data => setBooks(data))
            .finally(() => setLoading(false));
    }, [user_id]);

    if (selectedBook) return <BookDetail book={selectedBook} user_id={user_id} onBack={() => setSelectedBook(null)} />;
    if (loading) return <div style={{ textAlign: 'center', padding: '5rem' }}><div className="loading-spinner" style={{ borderColor: 'var(--accent-blue)', margin: '0 auto' }}></div></div>;

    return (
        <div>
            <h2 className="card-title" style={{ marginBottom: '3rem' }}>Your Intelligent Library</h2>
            <div className="history-grid">
                {books.length === 0 && <div className="glass animate-fade-in" style={{ padding: '4rem', textAlign: 'center', gridColumn: '1/-1' }}>No books yet. Start by summarizing one!</div>}
                {books.map((b, idx) => (
                    <div key={b.book_id} className="history-card glass animate-slide-up starts-hidden" style={{ animationDelay: `${idx * 100}ms` }} onClick={() => setSelectedBook(b)}>
                        <h3 style={{ fontFamily: 'var(--serif-font)', color: 'var(--accent-blue)', marginBottom: '0.5rem' }}>{b.title}</h3>
                        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>By {b.author || 'Unknown'}</p>
                        <div style={{ marginTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: '#9ca3af' }}>{new Date(b.upload_date).toLocaleDateString()}</span>
                            <span className="pill">View Intel →</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function AdminDashboard({ user_id }) {
    const [users, setUsers] = useState([]);
    const [books, setBooks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState('users');

    useEffect(() => {
        const fetchData = async () => {
            try {
                const uR = await fetch(`${API_URL}/admin/users?admin_id=${user_id}`);
                setUsers(await uR.json());
                const bR = await fetch(`${API_URL}/admin/books?admin_id=${user_id}`);
                setBooks(await bR.json());
            } catch (err) { console.error(err); } finally { setLoading(false); }
        };
        fetchData();
    }, [user_id]);

    const deleteUser = async (targetUserId) => {
        if (targetUserId === user_id) {
            alert("You cannot delete your own admin account.");
            return;
        }
        if (!confirm("Are you sure you want to delete this user? All their books and summaries will be lost.")) return;
        try {
            const res = await fetch(`${API_URL}/admin/users/${targetUserId}?admin_id=${user_id}`, { method: 'DELETE' });
            if (res.ok) {
                setUsers(users.filter(u => u.user_id !== targetUserId));
            } else {
                const data = await res.json();
                alert(data.detail || "Error deleting user");
            }
        } catch (e) {
            console.error(e);
            alert("Connection error.");
        }
    };

    const deleteBook = async (bookId) => {
        if (!confirm("Are you sure you want to delete this book?")) return;
        try {
            const res = await fetch(`${API_URL}/admin/books/${bookId}?admin_id=${user_id}`, { method: 'DELETE' });
            if (res.ok) {
                setBooks(books.filter(b => b.book_id !== bookId));
            } else {
                const data = await res.json();
                alert(data.detail || "Error deleting book");
            }
        } catch (e) {
            console.error(e);
            alert("Connection error.");
        }
    };

    if (loading) return <div style={{ textAlign: 'center', padding: '5rem' }}><div className="loading-spinner" style={{ borderColor: 'var(--accent-blue)', margin: '0 auto' }}></div></div>;

    return (
        <div className="input-card glass">
            <h2 className="card-title">System Administration</h2>
            <div className="nav-pills" style={{ justifyContent: 'flex-start', marginBottom: '3rem' }}>
                <button className={`nav-pill ${view === 'users' ? 'active' : ''}`} onClick={() => setView('users')}>Users ({users.length})</button>
                <button className={`nav-pill ${view === 'books' ? 'active' : ''}`} onClick={() => setView('books')}>Books ({books.length})</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginBottom: '3rem' }}>
                <div className="admin-stat glass">
                    <p style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Total Knowledge Seekers</p>
                    <h3>{users.length}</h3>
                </div>
                <div className="admin-stat glass">
                    <p style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>Intellectual Assets</p>
                    <h3>{books.length}</h3>
                </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                    <tr style={{ textAlign: 'left', borderBottom: '2px solid var(--border-glass)' }}>
                        <th style={{ padding: '1rem' }}>{view === 'users' ? 'User Identity' : 'Intel Asset'}</th>
                        <th style={{ padding: '1rem' }}>{view === 'users' ? 'Access Level' : 'Custodian'}</th>
                        <th style={{ padding: '1rem', textAlign: 'right' }}>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {view === 'users' ?
                        users.map(u => <tr key={u.user_id} style={{ borderBottom: '1px solid var(--border-glass)' }}>
                            <td style={{ padding: '1.25rem' }}><strong>{u.name}</strong> (@{u.username})<br /><small>{u.email}</small></td>
                            <td style={{ padding: '1rem' }}><span className="pill" style={{ background: u.role === 'admin' ? '#fee2e2' : 'var(--accent-blue-light)', color: u.role === 'admin' ? '#ef4444' : 'var(--accent-blue)' }}>{u.role}</span></td>
                            <td style={{ padding: '1rem', textAlign: 'right' }}><button className="pill" style={{ background: '#fee2e2', color: '#ef4444', padding: '0.4rem 0.8rem', fontSize: '0.85rem' }} onClick={() => deleteUser(u.user_id)}>Delete</button></td>
                        </tr>) :
                        books.map(b => <tr key={b.book_id} style={{ borderBottom: '1px solid var(--border-glass)' }}>
                            <td style={{ padding: '1.25rem' }}><strong>{b.title}</strong><br /><small>{b.author}</small></td>
                            <td style={{ padding: '1rem' }}>{b.users?.name || 'Unknown'}</td>
                            <td style={{ padding: '1rem', textAlign: 'right' }}><button className="pill" style={{ background: '#fee2e2', color: '#ef4444', padding: '0.4rem 0.8rem', fontSize: '0.85rem' }} onClick={() => deleteBook(b.book_id)}>Delete</button></td>
                        </tr>)
                    }
                </tbody>
            </table>
        </div>
    );
}

function App() {
    const [user, setUser] = useState(() => {
        try {
            const saved = localStorage.getItem('user');
            return (saved && saved !== 'undefined') ? JSON.parse(saved) : null;
        } catch (e) { return null; }
    });
    const [activeTab, setActiveTab] = useState('summarize'); // 'summarize', 'history', 'admin'
    const [inputMode, setInputMode] = useState('paste'); // 'paste', 'upload'
    const [loading, setLoading] = useState(false);
    const [summaryType, setSummaryType] = useState('detailed');
    const [pasteText, setPasteText] = useState("");
    const [selectedFile, setSelectedFile] = useState(null);
    const [currentSummaryBook, setCurrentSummaryBook] = useState(null);
    const [streamingSummary, setStreamingSummary] = useState("");

    const handleLogout = () => { localStorage.removeItem('user'); setUser(null); };

    const handleGenerate = async (e) => {
        if (e) e.preventDefault();
        if (inputMode === 'paste' && !pasteText.trim()) return;
        if (inputMode === 'upload' && !selectedFile) return;
        if (loading) return;

        setLoading(true);
        setStreamingSummary("");
        setCurrentSummaryBook({ title: "Synthesizing...", summary: "", raw_text: "" });

        setTimeout(() => {
            window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
        }, 100);

        const formData = new FormData();
        formData.append('user_id', user.user_id);
        formData.append('summary_type', summaryType);
        if (inputMode === 'paste') {
            formData.append('text', pasteText);
        } else {
            formData.append('file', selectedFile);
        }

        try {
            const res = await fetch(`${API_URL}/summarize`, {
                method: 'POST',
                body: formData
            });

            if (!res.ok) {
                const errData = await res.json();
                throw new Error(errData.detail || "Generation failed");
            }

            const bookId = res.headers.get('X-Book-ID');
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let fullText = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                fullText += chunk;
                setStreamingSummary(fullText);
                setCurrentSummaryBook(prev => ({ ...prev, book_id: bookId, summary: fullText }));
            }

            if (bookId) {
                setCurrentSummaryBook(prev => ({
                    ...prev,
                    book_id: bookId,
                    title: inputMode === 'upload' ? selectedFile.name : "Pasted Content",
                    raw_text: fullText ? inputMode === 'paste' ? pasteText : "Processing..." : "" // Ensure raw_text is available for MindMap
                }));
            }

        } catch (err) {
            alert(err.message);
            setCurrentSummaryBook(null);
        } finally {
            setLoading(false);
        }
    };

    if (!user) return <AuthView onLogin={(u) => { setUser(u); localStorage.setItem('user', JSON.stringify(u)); }} />;

    return (
        <div>
            <div className="ambient-glow"></div>
            <div className="ambient-glow right"></div>

            <header style={{ padding: '1.5rem 5%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255, 255, 255, 0.7)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(226, 232, 240, 0.5)', position: 'sticky', top: 0, zIndex: 100 }}>
                <a href="#" className="logo" style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none' }}>
                    <span className="logo-icon" style={{ background: 'var(--accent-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', fontSize: '1.75rem' }}>✧</span>
                    BookBrief
                </a>

                <nav className="nav-links" style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
                    <a href="#" className={activeTab === 'summarize' ? 'active' : ''} onClick={(e) => { e.preventDefault(); setActiveTab('summarize'); setCurrentSummaryBook(null); }} style={{ textDecoration: 'none', color: activeTab === 'summarize' ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: activeTab === 'summarize' ? 600 : 500, transition: 'color 0.3s', fontSize: '0.95rem', cursor: 'pointer' }}>Summarize</a>
                    <a href="#" className={activeTab === 'history' ? 'active' : ''} onClick={(e) => { e.preventDefault(); setActiveTab('history'); }} style={{ textDecoration: 'none', color: activeTab === 'history' ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: activeTab === 'history' ? 600 : 500, transition: 'color 0.3s', fontSize: '0.95rem', cursor: 'pointer' }}>Library</a>
                    {user.role === 'admin' && <a href="#" className={activeTab === 'admin' ? 'active' : ''} onClick={(e) => { e.preventDefault(); setActiveTab('admin'); }} style={{ textDecoration: 'none', color: activeTab === 'admin' ? 'var(--text-primary)' : 'var(--text-secondary)', fontWeight: activeTab === 'admin' ? 600 : 500, transition: 'color 0.3s', fontSize: '0.95rem', cursor: 'pointer' }}>Admin</a>}
                </nav>

                <div className="user-menu" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div className="avatar" style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'var(--accent-gradient)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, boxShadow: 'var(--shadow-sm)', cursor: 'pointer', transition: 'transform 0.2s', fontSize: '1.2rem' }}>
                        {user.name ? user.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <button onClick={handleLogout} style={{ background: 'none', border: 'none', color: '#ef4444', fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem' }}>Logout</button>
                </div>
            </header>

            <div className="container animate-fade-in" style={{ paddingTop: '0' }}>
                {activeTab === 'summarize' && (
                    <div className="animate-slide-up">
                        <section className="hero">
                            <div className="hero-content">
                                <div className="badge">✦ AI-Powered Precision</div>
                                <h1>Unlock the essence of <span>every book</span></h1>
                                <p>Transform lengthy texts into beautifully crafted, comprehensive summaries tailored to your reading style in seconds.</p>
                                <button className="btn-primary" onClick={() => window.scrollTo({ top: document.body.scrollHeight / 2, behavior: 'smooth' })}>Start Summarizing &rarr;</button>
                            </div>

                            <div className="hero-visual">
                                <div className="animated-book book2">
                                    <div className="book-content">
                                        <h3>Atomic Habits</h3>
                                        <p>James Clear</p>
                                    </div>
                                </div>
                                <div className="animated-book book3">
                                    <div className="book-content">
                                        <h3>Deep Work</h3>
                                        <p>Cal Newport</p>
                                    </div>
                                </div>
                                <div className="animated-book book1">
                                    <div className="book-content">
                                        <h3>The Great Gatsby</h3>
                                        <p>F. Scott Fitzgerald</p>
                                    </div>
                                </div>
                            </div>
                        </section>

                        <main className="app-interface">
                            <div className="controls-header">
                                <div className="control-group">
                                    <label>Synthesis Depth</label>
                                    <div className="pill-group">
                                        <button type="button" className={`pill ${summaryType === 'concise' ? 'active' : ''}`} onClick={() => setSummaryType('concise')}>Key Points</button>
                                        <button type="button" className={`pill ${summaryType === 'detailed' ? 'active' : ''}`} onClick={() => setSummaryType('detailed')}>Comprehensive</button>
                                    </div>
                                </div>
                                <div className="control-group">
                                    <label>Input Method</label>
                                    <div className="pill-group">
                                        <button type="button" className={`pill ${inputMode === 'paste' ? 'active' : ''}`} onClick={() => setInputMode('paste')}>📝 Paste</button>
                                        <button type="button" className={`pill ${inputMode === 'upload' ? 'active' : ''}`} onClick={() => setInputMode('upload')}>📂 Upload</button>
                                    </div>
                                </div>
                            </div>

                            <div className="input-area">
                                {inputMode === 'paste' ? (
                                    <textarea placeholder="Paste your text, chapter, or drop a document here..." value={pasteText} onChange={e => setPasteText(e.target.value)} />
                                ) : (
                                    <div style={{ textAlign: 'center', padding: '4rem', border: '2px dashed var(--border-light)', borderRadius: '24px', background: 'rgba(255,255,255,0.3)', width: '100%' }}>
                                        <p style={{ marginBottom: '1.5rem', fontWeight: 600 }}>Drop your PDF or TXT file here</p>
                                        <input type="file" accept=".pdf,.txt" onChange={e => setSelectedFile(e.target.files[0])} style={{ display: 'none' }} id="file-upload" />
                                        <label htmlFor="file-upload" className="pill active" style={{ cursor: 'pointer', padding: '1rem 2rem' }}>
                                            {selectedFile ? selectedFile.name : "Select File"}
                                        </label>
                                    </div>
                                )}
                                {inputMode === 'paste' && <button className="upload-trigger" onClick={() => setInputMode('upload')}>
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                        <polyline points="17 8 12 3 7 8"></polyline>
                                        <line x1="12" y1="3" x2="12" y2="15"></line>
                                    </svg>
                                    Upload File
                                </button>}
                            </div>

                            <div className="generate-row">
                                <button type="button" className="btn-primary" style={{ padding: '1.25rem 3rem', fontSize: '1.1rem', boxShadow: 'var(--shadow-glow)' }} onClick={handleGenerate} disabled={loading || (inputMode === 'paste' ? !pasteText : !selectedFile)}>
                                    {loading ? <div className="loading-spinner"></div> : "✨ Generate Summary"}
                                </button>
                            </div>
                        </main>
                        {currentSummaryBook && (
                            <div style={{ marginTop: '3rem' }}>
                                <BookDetail
                                    book={currentSummaryBook}
                                    user_id={user.user_id}
                                    initialDetails={{ summary: currentSummaryBook.summary, raw_text: currentSummaryBook.raw_text }}
                                    onBack={() => setCurrentSummaryBook(null)}
                                    isStreaming={loading}
                                    isInline={true}
                                />
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'history' && <div className="animate-slide-up"><HistoryView user_id={user.user_id} /></div>}
                {activeTab === 'admin' && <div className="animate-slide-up"><AdminDashboard user_id={user.user_id} /></div>}
            </div>

            <FloatingBot user_id={user.user_id} />
        </div>
    );
}

// SVG Icons
const IconEmail = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>;
const IconLock = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>;
const IconUser = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>;
const IconAdmin = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0"></path><line x1="12" y1="15" x2="12" y2="15"></line></svg>;
const IconRegister = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="8.5" cy="7" r="4"></circle><line x1="20" y1="8" x2="20" y2="14"></line><line x1="23" y1="11" x2="17" y2="11"></line></svg>;
const IconLogin = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path><polyline points="10 17 15 12 10 7"></polyline><line x1="15" y1="12" x2="3" y2="12"></line></svg>;

function AuthView({ onLogin }) {
    const [isBookOpen, setIsBookOpen] = useState(false);
    const [isLogin, setIsLogin] = useState(true);
    const [isAdminLogin, setIsAdminLogin] = useState(false);
    const [formData, setFormData] = useState({ name: '', username: '', email: '', password: '' });
    const [loading, setLoading] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        const endpoint = isLogin ? "/login" : "/register";
        const body = isLogin ? { login_identifier: formData.email, password: formData.password } : formData;

        try {
            const res = await fetch(`${API_URL}${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (res.ok) {
                setShowSuccess(true);
                setTimeout(() => onLogin(data), 1500);
            } else {
                alert(data.detail);
                setLoading(false);
            }
        } catch (err) {
            alert("Server error");
            setLoading(false);
        }
    };

    return (
        <div className="auth-wrapper animate-fade-in">
            <div className={`magic-book ${isBookOpen ? 'opening' : ''}`} onClick={() => setIsBookOpen(true)}>
                <div className="pages"></div>
                <div className="cover-front">
                    <div>
                        <h3 style={{ fontSize: '2.5rem', marginBottom: '0.5rem', borderBottom: '2px dotted rgba(255,255,255,0.3)', paddingBottom: '0.5rem' }}>BookBrief</h3>
                        <p style={{ fontSize: '1.1rem', opacity: 0.9, marginTop: '1rem', fontWeight: 400, fontFamily: 'var(--sans-font)' }}>Click to Open</p>
                    </div>
                </div>
            </div>

            <div className={`welcome-info ${isBookOpen ? 'fade-out' : ''}`}>
                <div className="badge" style={{ display: 'inline-block', padding: '0.4rem 1rem', background: 'rgba(124, 58, 237, 0.1)', color: '#7c3aed', borderRadius: '20px', fontSize: '0.85rem', fontWeight: 700, marginBottom: '1rem' }}>✨ Version 2.0</div>
                <h1 style={{ fontSize: '3.5rem', color: '#111827', fontFamily: 'var(--serif-font)', lineHeight: 1.1, marginBottom: '1.5rem' }}>Unlock the Library</h1>
                <p style={{ fontSize: '1.15rem', color: '#4b5563', lineHeight: 1.6 }}>Your AI-powered knowledge companion. Click the magic book to sign in and begin your journey.</p>

                <div style={{ marginTop: '2.5rem' }}>
                    <div className="welcome-feature">
                        <div className="welcome-feature-icon">🧠</div>
                        <div>
                            <strong style={{ display: 'block', color: '#111827' }}>Advanced RAG Engine</strong>
                            <span style={{ fontSize: '0.9rem' }}>Chat precisely with your entire library.</span>
                        </div>
                    </div>
                    <div className="welcome-feature">
                        <div className="welcome-feature-icon">🗺️</div>
                        <div>
                            <strong style={{ display: 'block', color: '#111827' }}>Mermaid Concept Maps</strong>
                            <span style={{ fontSize: '0.9rem' }}>Instantly visualize book architecture.</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className={`book-spread ${isBookOpen ? 'visible' : ''} ${!isLogin ? 'show-register' : ''}`}>
                <button type="button" className="close-card-btn" onClick={() => setIsBookOpen(false)} aria-label="Close">✕</button>

                {/* LEFT STATIC PAGE - Login Form */}
                <div className="book-half book-left">
                    <h2 style={{ fontSize: '2rem', marginBottom: '0.5rem', fontFamily: 'var(--serif-font)' }}>Sign In</h2>
                    <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>Welcome back to your library.</p>

                    <div className="form-scroll-area">
                        <div className="role-toggle" style={{ marginBottom: '1.5rem' }}>
                            <div className={`role-btn ${!isAdminLogin ? 'active' : ''}`} onClick={() => setIsAdminLogin(false)}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                                    <IconUser /> User
                                </div>
                            </div>
                            <div className={`role-btn ${isAdminLogin ? 'active' : ''}`} onClick={() => setIsAdminLogin(true)}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                                    <IconAdmin /> Admin
                                </div>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="input-group">
                                <label className="input-label">Email Address or Username</label>
                                <div className="input-wrapper">
                                    <i><IconEmail /></i>
                                    <input className="input-field" placeholder="kala@gmail.com" value={formData.email || ''} onChange={e => setFormData({ ...formData, email: e.target.value })} required />
                                </div>
                            </div>

                            <div className="input-group">
                                <label className="input-label">Password</label>
                                <div className="input-wrapper">
                                    <i><IconLock /></i>
                                    <input className="input-field" type="password" placeholder="••••••••" value={formData.password || ''} onChange={e => setFormData({ ...formData, password: e.target.value })} required />
                                </div>
                            </div>

                            {showSuccess && isLogin && (
                                <div className="success-banner animate-fade-in" style={{ marginTop: '1rem' }}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                                    Welcome! Redirecting...
                                </div>
                            )}

                            <button className="submit-btn" disabled={loading} style={{ marginTop: '1.5rem' }}>
                                {loading ? <div className="loading-spinner" style={{ width: '20px', height: '20px' }}></div> : 'Enter Library'}
                            </button>
                        </form>
                    </div>
                </div>

                {/* RIGHT STATIC PAGE - Register Form */}
                <div className="book-half book-right">
                    <h2 style={{ fontSize: '2rem', marginBottom: '0.5rem', fontFamily: 'var(--serif-font)' }}>Join BookBrief</h2>
                    <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>Start synthesizing knowledge instantly.</p>

                    <div className="form-scroll-area">
                        <form onSubmit={handleSubmit}>
                            <div className="input-group">
                                <label className="input-label">Full Name</label>
                                <div className="input-wrapper">
                                    <i><IconUser /></i>
                                    <input className="input-field" placeholder="John Doe" value={formData.name || ''} onChange={e => setFormData({ ...formData, name: e.target.value })} required={!isLogin} />
                                </div>
                            </div>
                            <div className="input-group">
                                <label className="input-label">Username</label>
                                <div className="input-wrapper">
                                    <i style={{ fontFamily: 'var(--sans-font)', fontWeight: 700, fontStyle: 'normal' }}>@</i>
                                    <input className="input-field" placeholder="johndoe" value={formData.username || ''} onChange={e => setFormData({ ...formData, username: e.target.value })} required={!isLogin} />
                                </div>
                            </div>
                            <div className="input-group">
                                <label className="input-label">Email Address</label>
                                <div className="input-wrapper">
                                    <i><IconEmail /></i>
                                    <input className="input-field" placeholder="kala@gmail.com" value={formData.email || ''} onChange={e => setFormData({ ...formData, email: e.target.value })} required={!isLogin} />
                                </div>
                            </div>

                            <div className="input-group">
                                <label className="input-label">Password</label>
                                <div className="input-wrapper">
                                    <i><IconLock /></i>
                                    <input className="input-field" type="password" placeholder="••••••••" value={formData.password || ''} onChange={e => setFormData({ ...formData, password: e.target.value })} required={!isLogin} />
                                </div>
                            </div>

                            {showSuccess && !isLogin && (
                                <div className="success-banner animate-fade-in" style={{ marginTop: '1rem' }}>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
                                    Registration successful!
                                </div>
                            )}

                            <button className="submit-btn" disabled={loading} style={{ marginTop: '1.5rem', background: 'linear-gradient(135deg, #10b981, #059669)' }}>
                                {loading ? <div className="loading-spinner" style={{ width: '20px', height: '20px' }}></div> : 'Create Account'}
                            </button>
                        </form>
                    </div>
                </div>

                {/* FLIPPING PAGE */}
                <div className="flip-page">
                    {/* Front of flap: Content shown when on Login (covers right page) */}
                    <div className="flip-page-front" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
                        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🚀</div>
                        <h3 style={{ fontSize: '1.8rem', fontFamily: 'var(--serif-font)', marginBottom: '1rem' }}>New Here?</h3>
                        <p style={{ color: '#4b5563', marginBottom: '2rem', maxWidth: '80%' }}>Create an account to save your book summaries, generate concept maps, and chat with your personalized library assistant.</p>
                        <button type="button" onClick={() => { setIsLogin(false); setIsAdminLogin(false); }} className="btn-generate" style={{ background: 'white', color: '#10b981', border: '2px solid #10b981', fontSize: '1rem', padding: '0.8rem 1.5rem' }}>Turn Page to Register</button>
                    </div>

                    {/* Back of flap: Content shown when on Register (covers left page) */}
                    <div className="flip-page-back" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
                        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>📚</div>
                        <h3 style={{ fontSize: '1.8rem', fontFamily: 'var(--serif-font)', marginBottom: '1rem' }}>Already a Reader?</h3>
                        <p style={{ color: '#4b5563', marginBottom: '2rem', maxWidth: '80%' }}>Flip back into your library to continue reading your summarized insights.</p>
                        <button type="button" onClick={() => setIsLogin(true)} className="btn-generate" style={{ background: 'white', color: '#7c3aed', border: '2px solid #7c3aed', fontSize: '1rem', padding: '0.8rem 1.5rem' }}>Turn Page to Login</button>
                    </div>
                </div>

            </div>
        </div>
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);