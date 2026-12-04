import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Save,
  Table2,
} from 'lucide-react';
import { CalendarPicker } from '../components/CalendarPicker';
import { OrganizerNav } from '../components/OrganizerNav';
import {
  getEvent,
  getSiteSettings,
  listEvents,
  saveEvent,
  setDefaultEventId,
} from '../firebase';
import {
  DEFAULT_CHOICES_CROSS,
  DEFAULT_CHOICES_SQUARE,
  type ChoiceOption,
  type DateSlot,
  type ScheduleEvent,
} from '../types';
import {
  buildFullUrl,
  copyToClipboard,
  navigate,
  sanitizeEventId,
  suggestNextEventId,
  validateEventId,
} from '../utils';

interface EventFormPageProps {
  mode: 'new' | 'edit';
  eventId?: string;
  copyFrom?: string;
}

export const EventFormPage: React.FC<EventFormPageProps> = ({
  mode,
  eventId,
  copyFrom,
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingIds, setExistingIds] = useState<string[]>([]);

  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [showLegend, setShowLegend] = useState(true);
  const [choices, setChoices] = useState<[ChoiceOption, ChoiceOption, ChoiceOption]>(
    () => DEFAULT_CHOICES_SQUARE.map((c) => ({ ...c })) as [ChoiceOption, ChoiceOption, ChoiceOption]
  );
  const [dates, setDates] = useState<DateSlot[]>([]);
  const [allowComment, setAllowComment] = useState(false);
  const [setAsDefault, setSetAsDefault] = useState(true);
  const [originalCreatedAt, setOriginalCreatedAt] = useState<number | null>(null);

  const [createdEvent, setCreatedEvent] = useState<ScheduleEvent | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    document.title = mode === 'edit' ? '日程の編集 | 日程調整' : '新しい回を作成 | 日程調整';
    let cancelled = false;

    async function init() {
      setLoading(true);
      setError(null);
      setCreatedEvent(null);
      try {
        const [allEvents, settings] = await Promise.all([listEvents(), getSiteSettings()]);
        if (cancelled) return;
        const ids = allEvents.map((e) => e.id);
        setExistingIds(ids);

        if (mode === 'edit' && eventId) {
          const target = await getEvent(eventId);
          if (cancelled) return;
          if (!target) {
            setError('編集対象の日程が見つかりませんでした。');
            setLoading(false);
            return;
          }
          setSlug(target.id);
          setTitle(target.title);
          setDescription(target.description);
          setShowLegend(target.showLegend);
          setChoices(
            target.choices.map((c) => ({ ...c })) as [ChoiceOption, ChoiceOption, ChoiceOption]
          );
          setDates(target.dates);
          setAllowComment(Boolean(target.allowComment));
          setSetAsDefault(settings.defaultEventId === target.id);
          setOriginalCreatedAt(target.createdAt);
        } else {
          const suggested = suggestNextEventId(ids);
          setSlug(suggested);
          setSetAsDefault(true);

          if (copyFrom) {
            const source = await getEvent(copyFrom);
            if (!cancelled && source) {
              setTitle(`${source.title}（次回）`);
              setDescription(source.description);
              setShowLegend(source.showLegend);
              setChoices(
                source.choices.map((c) => ({ ...c })) as [
                  ChoiceOption,
                  ChoiceOption,
                  ChoiceOption,
                ]
              );
              setAllowComment(Boolean(source.allowComment));
              setDates([]);
            }
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            `初期化に失敗しました: ${err instanceof Error ? err.message : '不明なエラー'}`
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [mode, eventId, copyFrom]);

  const updateChoice = (index: 0 | 1 | 2, field: 'symbol' | 'description', value: string) => {
    setChoices((prev) => {
      const next = prev.map((c) => ({ ...c })) as [ChoiceOption, ChoiceOption, ChoiceOption];
      next[index][field] = value;
      return next;
    });
  };

  const applyPreset = (preset: 'square' | 'cross') => {
    const src = preset === 'square' ? DEFAULT_CHOICES_SQUARE : DEFAULT_CHOICES_CROSS;
    setChoices((prev) =>
      src.map((item, idx) => ({
        ...item,
        description: prev[idx].description || item.description,
      })) as [ChoiceOption, ChoiceOption, ChoiceOption]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanId = mode === 'edit' && eventId ? eventId : sanitizeEventId(slug);
    const idError = validateEventId(cleanId);
    if (idError) {
      setError(idError);
      return;
    }
    if (mode === 'new' && existingIds.includes(cleanId)) {
      setError(`URL ID「${cleanId}」はすでに使われています。別のIDを指定してください。`);
      return;
    }

    if (!title.trim()) {
      setError('サイト最上部に表示するタイトルを入力してください。');
      return;
    }

    const cleanedChoices = choices.map((c) => ({
      ...c,
      symbol: c.symbol.trim(),
      description: c.description.trim(),
    })) as [ChoiceOption, ChoiceOption, ChoiceOption];

    if (cleanedChoices.some((c) => !c.symbol)) {
      setError('3つの選択肢の記号（例：◯、△、□）をすべて入力してください。');
      return;
    }

    const validDates = dates
      .map((d) => ({ ...d, label: d.label.trim() }))
      .filter((d) => d.label.length > 0);
    if (validDates.length === 0) {
      setError('候補日程を1つ以上追加してください。');
      return;
    }

    setSaving(true);
    try {
      const now = Date.now();
      const payload: ScheduleEvent = {
        id: cleanId,
        title: title.trim(),
        description: description.trim(),
        showLegend,
        choices: cleanedChoices,
        dates: validDates,
        allowComment,
        createdAt: originalCreatedAt ?? now,
        updatedAt: now,
      };

      await saveEvent(payload);

      if (setAsDefault) {
        await setDefaultEventId(cleanId);
      } else if (mode === 'edit') {
        const settings = await getSiteSettings();
        if (settings.defaultEventId === cleanId) {
          await setDefaultEventId(null);
        }
      }

      if (mode === 'new') {
        setCreatedEvent(payload);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate({ page: 'counts', eventId: cleanId });
      }
    } catch (err) {
      setError(`保存に失敗しました: ${err instanceof Error ? err.message : '不明なエラー'}`);
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  if (loading) {
    return (
      <div className="container wide">
        <OrganizerNav activeTab={mode} eventId={eventId} />
        <div className="card loading-card">
          <div className="spinner" />
          <p>読み込み中...</p>
        </div>
      </div>
    );
  }

  if (createdEvent) {
    const topUrl = buildFullUrl({ page: 'home' });
    const respondUrl = buildFullUrl({ page: 'respond', eventId: createdEvent.id });
    const countsUrl = buildFullUrl({ page: 'counts', eventId: createdEvent.id });
    const responsesUrl = buildFullUrl({ page: 'responses', eventId: createdEvent.id });

    return (
      <div className="container narrow">
        <OrganizerNav activeTab="new" eventId={createdEvent.id} />
        <section className="card success-card">
          <div className="success-icon-wrap">
            <CheckCircle2 size={44} />
          </div>
          <h2>日程調整を作成しました！</h2>
          <p className="success-sub">
            「<strong>{createdEvent.title}</strong>」の準備ができました。以下のURLを共有してください。
          </p>

          <div className="created-urls-box">
            {setAsDefault && (
              <div className="created-url-row featured">
                <div>
                  <div className="url-row-label">回答者用URL（最短トップURL）</div>
                  <code className="url-row-code">{topUrl}</code>
                </div>
                <button
                  type="button"
                  className="btn primary sm"
                  onClick={() => handleCopy('top', topUrl)}
                >
                  {copiedKey === 'top' ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedKey === 'top' ? 'コピー済' : 'コピー'}</span>
                </button>
              </div>
            )}

            <div className="created-url-row">
              <div>
                <div className="url-row-label">回答者用URL（この回の固定URL）</div>
                <code className="url-row-code">{respondUrl}</code>
              </div>
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => handleCopy('resp', respondUrl)}
              >
                {copiedKey === 'resp' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'resp' ? 'コピー済' : 'コピー'}</span>
              </button>
            </div>

            <div className="created-url-row">
              <div>
                <div className="url-row-label">主催者用：人数集計のみページ</div>
                <code className="url-row-code">{countsUrl}</code>
              </div>
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => handleCopy('cnt', countsUrl)}
              >
                {copiedKey === 'cnt' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'cnt' ? 'コピー済' : 'コピー'}</span>
              </button>
            </div>

            <div className="created-url-row">
              <div>
                <div className="url-row-label">主催者用：回答状況ページ</div>
                <code className="url-row-code">{responsesUrl}</code>
              </div>
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => handleCopy('ans', responsesUrl)}
              >
                {copiedKey === 'ans' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'ans' ? 'コピー済' : 'コピー'}</span>
              </button>
            </div>
          </div>

          <div className="success-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => navigate({ page: 'respond', eventId: createdEvent.id })}
            >
              <ClipboardList size={16} />
              <span>回答ページを確認</span>
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => navigate({ page: 'counts', eventId: createdEvent.id })}
            >
              <BarChart3 size={16} />
              <span>人数集計を見る</span>
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={() => navigate({ page: 'responses', eventId: createdEvent.id })}
            >
              <Table2 size={16} />
              <span>回答状況を見る</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const previewUrl = buildFullUrl({
    page: 'respond',
    eventId: sanitizeEventId(slug) || '1',
  });

  return (
    <div className="container wide">
      <OrganizerNav activeTab={mode} eventId={eventId} />

      <form onSubmit={handleSubmit} className="editor-form" noValidate>
        <section className="card form-section">
          <h1 className="section-heading">
            {mode === 'edit' ? '日程・設定の編集' : '新しい日程調整を作成'}
          </h1>
          <p className="field-hint">
            タイトル・説明はサイト最上部に表示されます。回ごとに短いURLが自動で割り当てられます。
          </p>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="field-label" htmlFor="event-title">
                タイトル（サイト最上部に表示） <span className="required-mark">*</span>
              </label>
              <input
                id="event-title"
                type="text"
                className="text-input"
                placeholder="例：PJミーティング日程調整（12月）"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                required
              />
            </div>

            <div className="form-group">
              <label className="field-label" htmlFor="event-slug">
                短いURL ID（半角英数字） <span className="required-mark">*</span>
              </label>
              <input
                id="event-slug"
                type="text"
                className="text-input"
                placeholder="例：1, 2, pj2, dec"
                value={slug}
                onChange={(e) => setSlug(sanitizeEventId(e.target.value))}
                disabled={mode === 'edit'}
                maxLength={24}
                required
              />
              <div className="url-preview">
                URLプレビュー：<code>{previewUrl}</code>
              </div>
            </div>
          </div>

          <div className="form-group">
            <label className="field-label" htmlFor="event-desc">
              説明文（サイト最上部に表示）
            </label>
            <textarea
              id="event-desc"
              className="textarea-input"
              rows={3}
              placeholder="例：次回のプロジェクトミーティングの日程を調整します。12/10までにご回答ください。"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
            />
          </div>

          <div className="toggle-options-row">
            <label className="checkbox-card">
              <input
                type="checkbox"
                checked={setAsDefault}
                onChange={(e) => setSetAsDefault(e.target.checked)}
              />
              <div>
                <strong>この回をトップURL（最短URL）に表示する</strong>
                <span>
                  オンにすると <code>{buildFullUrl({ page: 'home' })}</code> を開くだけでこの回の回答画面が表示されます
                </span>
              </div>
            </label>

            <label className="checkbox-card">
              <input
                type="checkbox"
                checked={allowComment}
                onChange={(e) => setAllowComment(e.target.checked)}
              />
              <div>
                <strong>任意の備考・メモ欄を表示する</strong>
                <span>回答者が時間帯の補足などを自由記述できるようにします</span>
              </div>
            </label>
          </div>
        </section>

        <section className="card form-section">
          <div className="section-row-between">
            <div>
              <h2 className="section-subheading">◯・△・□ の選択肢と定義の説明</h2>
              <p className="field-hint">
                回答者が選ぶ3つの記号と、その意味（定義）を自由に設定できます。
              </p>
            </div>
            <div className="preset-buttons">
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => applyPreset('square')}
              >
                ◯ / △ / □
              </button>
              <button
                type="button"
                className="btn secondary sm"
                onClick={() => applyPreset('cross')}
              >
                ◯ / △ / ×
              </button>
            </div>
          </div>

          <label className="switch-row">
            <input
              type="checkbox"
              checked={showLegend}
              onChange={(e) => setShowLegend(e.target.checked)}
            />
            <span>
              <strong>記号の定義をサイト上部に表示する</strong>（任意でON/OFF切替できます）
            </span>
          </label>

          <div className="choices-editor-grid">
            {choices.map((choice, idx) => {
              const i = idx as 0 | 1 | 2;
              return (
                <div key={choice.key} className={`choice-editor-item tone-${choice.key}`}>
                  <div className="choice-symbol-col">
                    <label className="mini-label" htmlFor={`sym-${idx}`}>
                      記号 {idx + 1}
                    </label>
                    <input
                      id={`sym-${idx}`}
                      type="text"
                      className={`text-input symbol-input tone-${choice.key}`}
                      value={choice.symbol}
                      onChange={(e) => updateChoice(i, 'symbol', e.target.value)}
                      maxLength={4}
                      required
                    />
                  </div>
                  <div className="choice-desc-col">
                    <label className="mini-label" htmlFor={`desc-${idx}`}>
                      定義の説明（例：参加可能）
                    </label>
                    <input
                      id={`desc-${idx}`}
                      type="text"
                      className="text-input"
                      placeholder="説明を入力（任意）"
                      value={choice.description}
                      onChange={(e) => updateChoice(i, 'description', e.target.value)}
                      maxLength={100}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="card form-section">
          <h2 className="section-subheading">
            候補日程を入力 <span className="required-mark">*</span>
          </h2>
          <p className="field-hint">
            カレンダーの日付をクリックして複数選択したり、期間一括追加・自由テキスト編集ができます。
          </p>
          <CalendarPicker dates={dates} onChange={setDates} />
        </section>

        {error && (
          <div className="form-error-box" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="editor-submit-bar">
          <button
            type="button"
            className="btn ghost"
            onClick={() => navigate({ page: 'admin' })}
          >
            キャンセル
          </button>
          <button type="submit" className="btn primary lg" disabled={saving}>
            <Save size={18} />
            <span>
              {saving
                ? '保存中...'
                : mode === 'edit'
                ? '変更を保存する'
                : 'この内容で日程調整を作成する'}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
