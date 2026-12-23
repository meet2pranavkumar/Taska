import { useState, useEffect } from 'react'
import { RefreshCw, Sparkles, X } from 'lucide-react'

const quotes = [
  'A little practice today makes tomorrow’s first step easier.',
  'Start with the question you keep coming back to.',
  'Give one small idea ten minutes of your full attention.',
  'A page you understand is worth a chapter you rush.',
  'Make the next step small enough to take right now.',
  'Every skill you admire began with someone trying for the first time.',
  'Today’s rough draft gives tomorrow something to improve.',
  'Take a minute to notice what has become easier.',
  'A mistake can show you exactly what to practice next.',
  'Choose one thing you can finish before your next break.',
  'The best part of learning is getting to use it.',
  'Try explaining one new idea in your own words.',
  'A quiet day of practice still counts.',
  'Leave yourself a clue about where to begin tomorrow.',
  'One decision made with care can change the rest of your day.',
  'Keep a promise to yourself today, however small.',
  'Your next attempt gets to use everything you learned last time.',
  'A few focused minutes are enough to get moving.',
  'Be curious about the part you find difficult.',
  'If you missed yesterday, you can still begin today.',
]
let last = -1
function next() {
  try {
    last = Number(localStorage.getItem('taska-quote') ?? last)
  } catch {}
  last = (Number.isInteger(last) && last >= -1 ? last + 1 : 0) % quotes.length
  try {
    localStorage.setItem('taska-quote', String(last))
  } catch {}
  return quotes[last]
}
export function Quote() {
  const [text, set] = useState(next)
  useEffect(() => {
    function resume() {
      if (!document.hidden) set(next())
    }
    function show(e: PageTransitionEvent) {
      if (e.persisted) resume()
    }
    document.addEventListener('visibilitychange', resume)
    window.addEventListener('pageshow', show)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      window.removeEventListener('pageshow', show)
    }
  }, [])
  return text ? (
    <div className="quote">
      <Sparkles size={17} />
      <q>{text}</q>
      <button className="icon" aria-label="Next quote" onClick={() => set(next())}>
        <RefreshCw size={15} />
      </button>
      <button className="icon" aria-label="Dismiss quote" onClick={() => set('')}>
        <X size={16} />
      </button>
    </div>
  ) : null
}
