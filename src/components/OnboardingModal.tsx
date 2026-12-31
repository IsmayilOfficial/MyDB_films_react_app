import { useState } from 'react';
import { ArrowRight, Calendar, Film, Sparkles, Trophy, X } from 'lucide-react';

export const ONBOARDING_STORAGE_KEY = 'fm_cinema_onboarding_v1';

interface OnboardingModalProps {
  onClose: () => void;
  onJumpTo?: (tab: 'discover' | 'bracket' | 'planner' | 'watchlist') => void;
}

const STEPS = [
  {
    icon: Film,
    tag: 'Step 1 of 3',
    title: 'Discover & Save Instantly',
    body: 'Browse movies and TV shows by mood, decade, or runtime. Press Cmd+K / Ctrl+K anytime to search titles, run quick commands, and bookmark directly into your Watchlist.',
    ctaLabel: 'Browse Catalog',
    ctaTab: 'discover' as const,
  },
  {
    icon: Trophy,
    tag: 'Step 2 of 3',
    title: 'Play Brackets, Trivia & Showdowns',
    body: 'Crown favorites in the 8- or 16-title Bracket Cup, guess Box Office numbers in Higher or Lower, and export shareable Champion and Review PNG cards.',
    ctaLabel: 'Open Bracket Cup',
    ctaTab: 'bracket' as const,
  },
  {
    icon: Calendar,
    tag: 'Step 3 of 3',
    title: 'Plan Nights & Own Your Data',
    body: 'Schedule double features in your Weekly Watch Planner with downloadable .ics calendar events. Everything stays private in your browser and backs up cleanly to JSON v8.',
    ctaLabel: 'Open Watch Planner',
    ctaTab: 'planner' as const,
  },
];

export function OnboardingModal({ onClose, onJumpTo }: OnboardingModalProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const step = STEPS[stepIdx];
  const Icon = step.icon;

  const dismiss = (tab?: 'discover' | 'bracket' | 'planner' | 'watchlist') => {
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'done');
    } catch {
      // ignore
    }
    if (tab && onJumpTo) onJumpTo(tab);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to FM Cinema"
      onClick={() => dismiss()}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--cinema-border)] bg-[var(--cinema-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full bg-[var(--cinema-bg)]">
          <div
            className="h-full bg-[var(--cinema-accent)] transition-all duration-300"
            style={{ width: `${((stepIdx + 1) / STEPS.length) * 100}%` }}
          />
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <span className="font-data inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--cinema-accent)]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{step.tag}</span>
            </span>
            <button
              type="button"
              onClick={() => dismiss()}
              aria-label="Dismiss welcome tour"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[var(--cinema-muted)] hover:bg-[var(--cinema-bg)] hover:text-[var(--cinema-ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--cinema-accent-soft)] text-[var(--cinema-accent)]">
            <Icon className="h-6 w-6" />
          </div>

          <h2 className="font-display mt-4 text-2xl font-bold tracking-tight text-[var(--cinema-ink)]">
            {step.title}
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--cinema-muted)]">
            {step.body}
          </p>

          <div className="mt-6 flex items-center gap-1.5">
            {STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStepIdx(idx)}
                aria-label={`Go to step ${idx + 1}`}
                className={`h-1.5 cursor-pointer rounded-full transition-all ${
                  idx === stepIdx ? 'w-7 bg-[var(--cinema-accent)]' : 'w-2 bg-[var(--cinema-border)]'
                }`}
              />
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cinema-border)] pt-5">
            <button
              type="button"
              onClick={() => dismiss(step.ctaTab)}
              className="cursor-pointer text-xs font-medium text-[var(--cinema-accent)] hover:underline"
            >
              {step.ctaLabel}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => dismiss()}
                className="h-10 cursor-pointer rounded-xl px-4 text-xs font-medium text-[var(--cinema-muted)] hover:text-[var(--cinema-ink)]"
              >
                Skip
              </button>
              {stepIdx < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => i + 1)}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                >
                  <span>Next</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => dismiss()}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[var(--cinema-accent)] px-5 text-xs font-semibold text-[var(--cinema-accent-ink)]"
                >
                  <span>Start Exploring</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
