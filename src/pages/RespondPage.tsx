import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Send,
  Settings2,
  Sparkles,
} from 'lucide-react';
import { HeaderCard } from '../components/HeaderCard';
import { submitResponse, subscribeEvent } from '../firebase';
import type { ChoiceKey, ScheduleEvent } from '../types';
import { getWeekdayTone, navigate } from '../utils';

interface RespondPageProps {
  eventId: string;
}

interface SavedDraft {
  responseId: string;
  name: string;
  answers: Record<string, ChoiceKey>;
  comment?: string;
}

const STORAGE_PREFIX = 'nittei_my_resp_v1_';

function loadSavedResponse(eventId: string): SavedDraft | null {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + eventId);
    if (!raw) return null;
    return JSON.parse(raw) as SavedDraft;
  } catch {
    return null;
  }
}

function saveLocalResponse(eventId: string, draft: SavedDraft): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + eventId, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

export const RespondPage: React.FC<RespondPageProps> = ({ eventId }) => {
  const [event, setEvent] = useState<ScheduleEvent | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [answers, setAnswers] = useState<Record<string, ChoiceKey>>({});
  const [comment, setComment] = useState('');
  const [editingResponseId, setEditingResponseId] = useState<string | undefined>(undefined);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [highlightMissing, setHighlightMissing] = useState(false);

  const previousLocal = useMemo(() => loadSavedResponse(eventId), [eventId]);

  useEffect(() => {
    setEvent(undefined);
    setSubmitted(false);
    setValidationError(null);
    setHighlightMissing(false);
    setName('');
    setAnswers({});
    setComment('');
    setEditingResponseId(undefined);

    const unsub = subscribeEvent(
      eventId,
      (ev) => {
        setEvent(ev);
        if (ev) {
          document.title = `${ev.title} | 日程調整`;
        }
      },
      (err) => {
        setError(`データの読み込みに失敗しました: ${err.message}`);
      }
    );
    return () => unsub();
  }, [eventId]);

  const answeredCount = useMemo(() => {
    if (!event) return 0;
    return event.dates.filter((d) => Boolean(answers[d.id])).length;
  }, [event, answers]);

  const totalDates = event?.dates.length ?? 0;
  const progressPercent = totalDates > 0 ? Math.round((answeredCount / totalDates) * 100) : 0;

  const setChoice = (slotId: string, key: ChoiceKey) => {
    setAnswers((prev) => ({ ...prev, [slotId]: key }));
    if (validationError) setValidationError(null);
  };

  const fillAll = (key: ChoiceKey, onlyMissing: boolean) => {
    if (!event) return;
    setAnswers((prev) => {
      const next = { ...prev };
      event.dates.forEach((slot) => {
        if (!onlyMissing || !next[slot.id]) {
          next[slot.id] = key;
        }
      });
      return next;
    });
    setValidationError(null);
  };

  const loadPreviousForEdit = () => {
    if (!previousLocal) return;
    setName(previousLocal.name);
    setAnswers(previousLocal.answers);
    setComment(previousLocal.comment || '');
    setEditingResponseId(previousLocal.responseId);
    setSubmitted(false);
    setValidationError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setValidationError('氏名を入力してください。');
      document.getElementById('respondent-name')?.focus();
      return;
    }

    const missingSlots = event.dates.filter((slot) => !answers[slot.id]);
    if (missingSlots.length > 0) {
      setHighlightMissing(true);
      setValidationError(`未選択の日程が ${missingSlots.length} 件あります。すべての日程から1つ選択してください。`);
      const firstMissing = document.getElementById(`slot-row-${missingSlots[0].id}`);
      firstMissing?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSubmitting(true);
    setValidationError(null);
    try {
      const cleanAnswers: Record<string, ChoiceKey> = {};
      event.dates.forEach((slot) => {
        cleanAnswers[slot.id] = answers[slot.id];
      });

      const savedId = await submitResponse(
        event.id,
        { name: trimmedName, answers: cleanAnswers, comment },
        editingResponseId
      );

      saveLocalResponse(event.id, {
        responseId: savedId,
        name: trimmedName,
        answers: cleanAnswers,
        comment,
      });
      setEditingResponseId(savedId);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setValidationError(
        `送信に失敗しました。時間をおいて再度お試しください。（${
          err instanceof Error ? err.message : '不明なエラー'
        }）`
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (error) {
    return (
      <div className="container narrow">
        <div className="card status-card error">
          <AlertCircle size={32} />
          <h2>読み込みエラー</h2>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (event === undefined) {
    return (
      <div className="container narrow">
        <div className="card loading-card">
          <div className="spinner" />
          <p>日程を読み込んでいます...</p>
        </div>
      </div>
    );
  }

  if (event === null) {
    return (
      <div className="container narrow">
        <div className="card status-card">
          <AlertCircle size={36} className="muted-icon" />
          <h2>日程調整ページが見つかりません</h2>
          <p>URLが誤っているか、この日程調整は削除された可能性があります。</p>
          <button
            type="button"
            className="btn primary"
            onClick={() => navigate({ page: 'admin' })}
          >
            主催者ページ（一覧）を開く
          </button>
        </div>
      </div>
    );
  }

  const symbolOf = (key: ChoiceKey) =>
    event.choices.find((c) => c.key === key)?.symbol ?? '';

  return (
    <div className="container narrow">
      <HeaderCard event={event} />

      {submitted ? (
        <section className="card success-card">
          <div className="success-icon-wrap">
            <CheckCircle2 size={44} />
          </div>
          <h2>回答を送信しました</h2>
          <p className="success-sub">
            <strong>{name}</strong> さんの日程回答を受け付けました。ご協力ありがとうございます！
          </p>

          <div className="submitted-summary">
            <div className="summary-list-title">送信した回答内容</div>
            <div className="summary-chips">
              {event.dates.map((slot) => {
                const key = answers[slot.id];
                const tone = getWeekdayTone(slot.label);
                return (
                  <div key={slot.id} className="summary-chip-row">
                    <span className={`slot-label tone-${tone}`}>{slot.label}</span>
                    <span className={`symbol-pill tone-${key}`}>{symbolOf(key)}</span>
                  </div>
                );
              })}
            </div>
            {event.allowComment && comment.trim() && (
              <div className="submitted-comment">
                <span className="muted">備考：</span>
                {comment}
              </div>
            )}
          </div>

          <div className="success-actions">
            <button
              type="button"
              className="btn secondary"
              onClick={() => setSubmitted(false)}
            >
              <Edit3 size={16} />
              <span>回答を修正する</span>
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setName('');
                setAnswers({});
                setComment('');
                setEditingResponseId(undefined);
                setSubmitted(false);
                setHighlightMissing(false);
              }}
            >
              別の人の回答を入力する
            </button>
          </div>
        </section>
      ) : (
        <form className="respond-form" onSubmit={handleSubmit} noValidate>
          {previousLocal && !editingResponseId && (
            <div className="info-banner">
              <div>
                この端末から送信した <strong>{previousLocal.name}</strong> さんの前回回答があります。
              </div>
              <button
                type="button"
                className="btn secondary sm"
                onClick={loadPreviousForEdit}
              >
                <Edit3 size={14} />
                前回の回答を修正する
              </button>
            </div>
          )}

          {editingResponseId && (
            <div className="info-banner editing">
              <div>
                <strong>{name || previousLocal?.name}</strong> さんの回答を編集中です（送信すると上書き更新されます）。
              </div>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => {
                  setEditingResponseId(undefined);
                  setName('');
                  setAnswers({});
                  setComment('');
                }}
              >
                新規回答に切替
              </button>
            </div>
          )}

          <section className="card form-section">
            <label htmlFor="respondent-name" className="field-label">
              氏名 <span className="required-mark">*</span>
            </label>
            <input
              id="respondent-name"
              type="text"
              className="text-input"
              placeholder="例：山田 太郎"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (validationError) setValidationError(null);
              }}
              maxLength={100}
              required
              autoComplete="name"
            />
          </section>

          <section className="card form-section">
            <div className="grid-section-header">
              <div>
                <div className="field-label">
                  候補日程 <span className="required-mark">*</span>
                </div>
                <p className="field-hint">
                  各日程について、{event.choices.map((c) => c.symbol).join('・')} から1つ選んでください。
                </p>
              </div>
              <div className="progress-pill">
                <span>
                  {answeredCount} / {totalDates} 件選択済み
                </span>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
                </div>
              </div>
            </div>

            <div className="quick-fill-bar">
              <span className="quick-fill-label">
                <Sparkles size={13} />
                まとめて選択：
              </span>
              <button
                type="button"
                className="quick-btn"
                onClick={() => fillAll('opt1', false)}
              >
                すべて {event.choices[0].symbol}
              </button>
              <button
                type="button"
                className="quick-btn"
                onClick={() => fillAll('opt3', true)}
              >
                未選択をすべて {event.choices[2].symbol}
              </button>
            </div>

            <div className="schedule-grid-wrap">
              <div className="schedule-grid-head" aria-hidden="true">
                <div className="grid-col-date">日程</div>
                {event.choices.map((choice) => (
                  <div key={choice.key} className={`grid-col-choice tone-${choice.key}`}>
                    <span className="head-symbol">{choice.symbol}</span>
                  </div>
                ))}
              </div>

              <div className="schedule-grid-body">
                {event.dates.map((slot) => {
                  const selected = answers[slot.id];
                  const isMissing = highlightMissing && !selected;
                  const tone = getWeekdayTone(slot.label);

                  return (
                    <div
                      key={slot.id}
                      id={`slot-row-${slot.id}`}
                      className={`schedule-grid-row ${isMissing ? 'missing' : ''}`}
                      role="radiogroup"
                      aria-label={slot.label}
                    >
                      <div className={`grid-date-label tone-${tone}`}>
                        <span>{slot.label}</span>
                        {isMissing && <span className="missing-tag">未選択</span>}
                      </div>

                      {event.choices.map((choice) => {
                        const isSelected = selected === choice.key;
                        return (
                          <div key={choice.key} className="grid-choice-cell">
                            <button
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              aria-label={`${slot.label} を ${choice.symbol} にする`}
                              className={`choice-btn tone-${choice.key} ${
                                isSelected ? 'selected' : ''
                              }`}
                              onClick={() => setChoice(slot.id, choice.key)}
                            >
                              {choice.symbol}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {event.allowComment && (
            <section className="card form-section">
              <label htmlFor="respondent-comment" className="field-label">
                備考・メモ（任意）
              </label>
              <textarea
                id="respondent-comment"
                className="textarea-input"
                rows={3}
                placeholder="遅れて参加できる時間帯や補足があれば入力してください"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                maxLength={500}
              />
            </section>
          )}

          {validationError && (
            <div className="form-error-box" role="alert">
              <AlertCircle size={18} />
              <span>{validationError}</span>
            </div>
          )}

          <div className="submit-bar">
            <button
              type="submit"
              className="btn primary lg submit-btn"
              disabled={submitting}
            >
              <Send size={18} />
              <span>
                {submitting
                  ? '送信中...'
                  : editingResponseId
                  ? '回答を更新する'
                  : '回答を送信する'}
              </span>
            </button>
          </div>
        </form>
      )}

      <footer className="subtle-footer">
        <button
          type="button"
          className="footer-link"
          onClick={() => navigate({ page: 'counts', eventId: event.id })}
        >
          <Settings2 size={14} />
          <span>主催者ページ（人数集計・回答状況・日程管理）</span>
        </button>
      </footer>
    </div>
  );
};
