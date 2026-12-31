import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Pause,
  Play,
  Plus,
  Popcorn,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';

interface IntermissionTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

interface SnackItem {
  id: string;
  label: string;
  checked: boolean;
}

const SNACKS_KEY = 'fm_cinema_snacks_v1';

const DEFAULT_SNACKS: SnackItem[] = [
  { id: 'popcorn', label: 'Popcorn & seasoning ready', checked: false },
  { id: 'drinks', label: 'Chilled drinks poured', checked: false },
  { id: 'lights', label: 'Dim lights & silence phones', checked: false },
  { id: 'blankets', label: 'Blankets & comfy seating', checked: false },
  { id: 'subtitles', label: 'Check audio & subtitle sync', checked: false },
];

function readSnacks(): SnackItem[] {
  try {
    const raw = window.localStorage.getItem(SNACKS_KEY);
    if (!raw) return DEFAULT_SNACKS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_SNACKS;
    return parsed
      .filter((i): i is SnackItem => i && typeof i.id === 'string' && typeof i.label === 'string')
      .map((i) => ({ id: i.id, label: i.label.slice(0, 80), checked: Boolean(i.checked) }));
  } catch {
    return DEFAULT_SNACKS;
  }
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // ignore audio restrictions
  }
}

export function IntermissionTimerModal({ isOpen, onClose, onNotify }: IntermissionTimerModalProps) {
  const [durationSec, setDurationSec] = useState(600);
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [running, setRunning] = useState(false);
  const [snacks, setSnacks] = useState<SnackItem[]>(() => readSnacks());
  const [newSnack, setNewSnack] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(SNACKS_KEY, JSON.stringify(snacks));
    } catch {
      // ignore
    }
  }, [snacks]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playGentleChime();
          onNotify?.('Intermission is over — showtime!');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, onNotify]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const pct = durationSec > 0 ? ((durationSec - secondsLeft) / durationSec) * 100 : 0;

  const applyPreset = (minutes: number) => {
    const s = minutes * 60;
    setRunning(false);
    setDurationSec(s);
    setSecondsLeft(s);
  };

  const addSnack = () => {
    const label = newSnack.trim().slice(0, 80);
    if (!label) return;
    setSnacks((prev) => [...prev, { id: `snack_${Date.now().toString(36)}`, label, checked: false }]);
    setNewSnack('');
  };

  const checkedCount = snacks.filter((s) => s.checked).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Movie Night Intermission Timer and Snack Checklist"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <button
        type="button"
        aria-label="Close intermission timer"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-black/75 backdrop-blur-sm"
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] shadow-2xl animate-cinema-in">
        <div className="flex items-center justify-between border-b border-[var(--cinema-border)] px-6 py-4">
          <h2 className="font-display flex items-center gap-2 text-lg font-semibold text-[var(--cinema-ink)]">
            <Popcorn className="h-5 w-5 text-[var(--cinema-accent)]" />
            <span>Intermission &amp; Snack Checklist</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--cinema-border)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-6 space-y-6">
          <div className="rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] p-5 text-center space-y-4">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--cinema-accent)]">
              <Clock className="h-3.5 w-3.5" />
              <span>Break Countdown</span>
            </div>
            <p className="font-data text-5xl font-extrabold tracking-tight text-[var(--cinema-ink)]">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--cinema-surface)]">
              <div
                className="h-full bg-[var(--cinema-accent)] transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {[5, 10, 15, 20].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => applyPreset(m)}
                  className={`font-data h-8 cursor-pointer rounded-lg border px-3 text-xs font-semibold transition-colors ${
                    durationSec === m * 60
                      ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]'
                      : 'border-[var(--cinema-border)] bg-[var(--cinema-surface)] text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>

            <div className="flex justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (secondsLeft === 0) setSecondsLeft(durationSec);
                  setRunning((r) => !r);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                <span>{running ? 'Pause' : secondsLeft === 0 ? 'Restart' : 'Start Timer'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(durationSec);
                }}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-4 text-xs font-semibold text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--cinema-faint)]">
                Movie Night Prep ({checkedCount}/{snacks.length})
              </h3>
              {checkedCount > 0 && (
                <button
                  type="button"
                  onClick={() => setSnacks((prev) => prev.map((s) => ({ ...s, checked: false })))}
                  className="cursor-pointer text-[11px] font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-accent)]"
                >
                  Uncheck all
                </button>
              )}
            </div>

            <ul className="space-y-2">
              {snacks.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSnacks((prev) =>
                        prev.map((s) => (s.id === item.id ? { ...s, checked: !s.checked } : s))
                      )
                    }
                    className="flex flex-1 cursor-pointer items-center gap-2.5 text-left"
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        item.checked
                          ? 'border-[var(--cinema-accent)] bg-[var(--cinema-accent)] text-[var(--cinema-accent-ink)]'
                          : 'border-[var(--cinema-border)]'
                      }`}
                    >
                      {item.checked && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span
                      className={`text-sm ${
                        item.checked ? 'text-[var(--cinema-faint)] line-through' : 'text-[var(--cinema-ink)]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSnacks((prev) => prev.filter((s) => s.id !== item.id))}
                    aria-label={`Remove ${item.label}`}
                    className="cursor-pointer text-[var(--cinema-faint)] hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newSnack}
                onChange={(e) => setNewSnack(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addSnack();
                }}
                placeholder="Add snack or prep item..."
                className="h-9 flex-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-bg)] px-3 text-xs text-[var(--cinema-ink)] focus:border-[var(--cinema-accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={addSnack}
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg border border-[var(--cinema-border)] bg-[var(--cinema-surface)] px-3 text-xs font-semibold text-[var(--cinema-ink)] hover:border-[var(--cinema-accent)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
