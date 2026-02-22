import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MODE_MAP, QUESTION_BANK, SUBJECTS } from './data/subjects';

const STORAGE_KEY = 'study-shift-state-v1';

const normalize = (value) =>
  value
    .toString()
    .trim()
    .replace(/[\s　]/g, '')
    .replace(/[。、,.!！?？・]/g, '')
    .replace(/[()（）]/g, '')
    .toLowerCase();

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

const buildQuestions = (subject, mode) => {
  if (subject === 'kanji' && mode === 'compound') {
    return QUESTION_BANK.kanji.compoundBase.map((q, i) => {
      const askReading = Math.random() > 0.5;
      return {
        id: `kc-r-${i}-${askReading ? 'r' : 'w'}`,
        prompt: askReading ? q.word : q.reading,
        answers: askReading ? [q.reading] : [q.word],
        hint: askReading ? '熟語の読みを入力' : '熟語を書いて入力'
      };
    });
  }
  return QUESTION_BANK[subject]?.[mode] ?? [];
};

function DrawingPad({ onClear }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#e2e8f0';

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const touch = e.touches?.[0];
      const x = (touch?.clientX ?? e.clientX) - rect.left;
      const y = (touch?.clientY ?? e.clientY) - rect.top;
      return { x, y };
    };

    const start = (e) => {
      drawing.current = true;
      const { x, y } = getPos(e);
      ctx.beginPath();
      ctx.moveTo(x, y);
    };

    const move = (e) => {
      if (!drawing.current) return;
      e.preventDefault();
      const { x, y } = getPos(e);
      ctx.lineTo(x, y);
      ctx.stroke();
    };

    const end = () => {
      drawing.current = false;
      ctx.closePath();
    };

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: true });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end);

    onClear.current = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    return () => {
      canvas.removeEventListener('mousedown', start);
      canvas.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', end);
      canvas.removeEventListener('touchstart', start);
      canvas.removeEventListener('touchmove', move);
      canvas.removeEventListener('touchend', end);
    };
  }, [onClear]);

  return <canvas className="drawing-pad" ref={canvasRef} width="360" height="180" />;
}

export default function App() {
  const [subject, setSubject] = useState('kanji');
  const [mode, setMode] = useState('reading');
  const [questions, setQuestions] = useState([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [stats, setStats] = useState({ total: 0, correct: 0, streak: 0, mistakes: [] });
  const [reviewOnly, setReviewOnly] = useState(false);
  const clearPadRef = useRef(() => {});

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      setStats(parsed.stats ?? stats);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ stats }));
  }, [stats]);

  useEffect(() => {
    const base = buildQuestions(subject, mode);
    setQuestions(shuffle(base));
    setIndex(0);
    setAnswer('');
    setFeedback(null);
  }, [subject, mode, reviewOnly]);

  const currentQuestions = useMemo(() => {
    if (!reviewOnly) return questions;
    const mistakenIds = new Set(stats.mistakes.map((m) => m.id));
    return questions.filter((q) => mistakenIds.has(q.id));
  }, [questions, reviewOnly, stats.mistakes]);

  const current = currentQuestions[index];
  const progress = currentQuestions.length ? ((index + (feedback ? 1 : 0)) / currentQuestions.length) * 100 : 0;
  const accuracy = stats.total ? Math.round((stats.correct / stats.total) * 100) : 0;

  const check = () => {
    if (!current) return;
    const given = normalize(answer);
    const isCorrect = current.answers.some((a) => normalize(a) === given);

    setFeedback(isCorrect ? 'correct' : 'wrong');
    setStats((prev) => ({
      total: prev.total + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      streak: isCorrect ? prev.streak + 1 : 0,
      mistakes: isCorrect ? prev.mistakes : [...prev.mistakes, current].slice(-120)
    }));
  };

  const next = () => {
    setFeedback(null);
    setAnswer('');
    clearPadRef.current?.();
    if (index + 1 >= currentQuestions.length) {
      setQuestions(shuffle(buildQuestions(subject, mode)));
      setIndex(0);
      return;
    }
    setIndex((v) => v + 1);
  };

  return (
    <div className="app">
      <header>
        <h1>Study Shift</h1>
        <p>1タップで進む、教科切り替え学習アプリ</p>
      </header>

      <section className="subject-grid">
        {SUBJECTS.map((s) => (
          <button
            key={s.id}
            className={`subject-card ${subject === s.id ? 'active' : ''}`}
            style={{ '--subject-color': s.color }}
            disabled={s.locked}
            onClick={() => {
              setSubject(s.id);
              setMode(MODE_MAP[s.id]?.[0]?.id ?? 'reading');
              setReviewOnly(false);
            }}
          >
            <span>{s.name}</span>
            {s.locked && <small>準備中</small>}
          </button>
        ))}
      </section>

      <section className="mode-tabs">
        {(MODE_MAP[subject] ?? []).map((m) => (
          <button key={m.id} onClick={() => setMode(m.id)} className={mode === m.id ? 'active' : ''}>
            {m.name}
          </button>
        ))}
      </section>

      <main className="quiz-card">
        <div className="stats-row">
          <span>正解率 {accuracy}%</span>
          <span>連続正解 {stats.streak}</span>
          <button onClick={() => setReviewOnly((v) => !v)} className="ghost-btn">
            {reviewOnly ? '通常モードへ' : '間違い復習'}
          </button>
        </div>
        <div className="progress-track">
          <div className="progress-bar" style={{ width: `${Math.min(progress, 100)}%` }} />
        </div>

        {!current && <p className="empty">問題がありません。別モードを選択してください。</p>}

        {current && (
          <>
            <p className="hint">{current.hint ?? '意味を入力して Enter'}</p>
            <div className="prompt">{current.prompt}</div>

            {subject === 'kanji' && mode === 'writing' && <DrawingPad onClear={clearPadRef} />}

            <input
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="ここに入力"
              onKeyDown={(e) => {
                if (e.key === 'Enter') (feedback ? next : check)();
              }}
            />

            <button className="primary" onClick={feedback ? next : check}>
              {feedback ? '次へ' : '判定'}
            </button>

            {feedback === 'correct' && <div className="feedback ok">✅ 正解！</div>}
            {feedback === 'wrong' && (
              <div className="feedback ng">❌ 不正解（正解: {current.answers.join(' / ')}）</div>
            )}

            {stats.streak > 0 && stats.streak % 5 === 0 && <div className="bonus">🔥 {stats.streak}連続ボーナス！</div>}
          </>
        )}
      </main>
    </div>
  );
}
