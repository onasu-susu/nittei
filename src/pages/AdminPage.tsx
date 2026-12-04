import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  Check,
  ClipboardList,
  Copy,
  CopyPlus,
  Edit3,
  Plus,
  Star,
  Table2,
  Trash2,
} from 'lucide-react';
import { OrganizerNav } from '../components/OrganizerNav';
import {
  deleteEvent,
  getResponseCount,
  setDefaultEventId,
  subscribeEvents,
  subscribeSiteSettings,
} from '../firebase';
import type { ScheduleEvent, SiteSettings } from '../types';
import { buildFullUrl, copyToClipboard, formatShortDate, navigate } from '../utils';

export const AdminPage: React.FC = () => {
  const [events, setEvents] = useState<ScheduleEvent[] | undefined>(undefined);
  const [settings, setSettings] = useState<SiteSettings>({
    defaultEventId: null,
    updatedAt: 0,
  });
  const [countsMap, setCountsMap] = useState<Record<string, number>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = '日程調整 管理一覧';
    const unsubEvents = subscribeEvents(
      (list) => {
        setEvents(list);
        list.forEach((ev) => {
          getResponseCount(ev.id)
            .then((n) => setCountsMap((prev) => ({ ...prev, [ev.id]: n })))
            .catch(() => {});
        });
      },
      (err) => setError(err.message)
    );
    const unsubSettings = subscribeSiteSettings(setSettings);
    return () => {
      unsubEvents();
      unsubSettings();
    };
  }, []);

  const handleCopy = async (key: string, url: string) => {
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleSetDefault = async (eventId: string) => {
    const next = settings.defaultEventId === eventId ? null : eventId;
    try {
      await setDefaultEventId(next);
    } catch (err) {
      alert(`設定に失敗しました: ${err instanceof Error ? err.message : ''}`);
    }
  };

  const handleDelete = async (ev: ScheduleEvent) => {
    const ok = window.confirm(
      `「${ev.title}」（ID: ${ev.id}）と、この回に集まったすべての回答データを削除しますか？この操作は取り消せません。`
    );
    if (!ok) return;
    try {
      await deleteEvent(ev.id);
    } catch (err) {
      alert(`削除に失敗しました: ${err instanceof Error ? err.message : ''}`);
    }
  };

  const topUrl = buildFullUrl({ page: 'home' });

  return (
    <div className="container wide">
      <OrganizerNav activeTab="admin" />

      <section className="card admin-hero">
        <div>
          <h1 className="admin-title">日程調整の管理（回ごとの一覧）</h1>
          <p className="admin-subtitle">
            回ごとに新規で候補日程を作成し、短いURLで回答を集められます。「トップに表示」を設定すると、一番短いトップURL（
            <code>{topUrl}</code>）からそのまま最新の回答ページが開きます。
          </p>
        </div>
        <button
          type="button"
          className="btn primary lg"
          onClick={() => navigate({ page: 'new' })}
        >
          <Plus size={18} />
          <span>新しい回を作成</span>
        </button>
      </section>

      {error && (
        <div className="card status-card error">
          <AlertCircle size={28} />
          <p>{error}</p>
        </div>
      )}

      {events === undefined ? (
        <div className="card loading-card">
          <div className="spinner" />
          <p>読み込み中...</p>
        </div>
      ) : events.length === 0 ? (
        <section className="card empty-admin-card">
          <CalendarDays size={44} className="empty-hero-icon" />
          <h2>まだ日程調整が作成されていません</h2>
          <p>
            「新しい回を作成」ボタンから、タイトル・説明・◯△□の定義・候補日程を入力して最初の日程調整を作成しましょう。
          </p>
          <button
            type="button"
            className="btn primary lg"
            onClick={() => navigate({ page: 'new' })}
          >
            <Plus size={18} />
            <span>最初の日程調整を作成する</span>
          </button>
        </section>
      ) : (
        <div className="event-cards-grid">
          {events.map((ev) => {
            const isDefault = settings.defaultEventId === ev.id;
            const respondUrl = buildFullUrl({ page: 'respond', eventId: ev.id });
            const countsUrl = buildFullUrl({ page: 'counts', eventId: ev.id });
            const respCount = countsMap[ev.id];

            return (
              <article key={ev.id} className={`card event-card ${isDefault ? 'is-default' : ''}`}>
                <div className="event-card-head">
                  <div className="event-card-badges">
                    <span className="id-badge">#{ev.id}</span>
                    {isDefault && (
                      <span className="default-badge">
                        <Star size={12} fill="currentColor" />
                        トップURL表示中
                      </span>
                    )}
                    <span className="date-meta">作成: {formatShortDate(ev.createdAt)}</span>
                  </div>

                  <button
                    type="button"
                    className={`star-btn ${isDefault ? 'active' : ''}`}
                    onClick={() => handleSetDefault(ev.id)}
                    title={
                      isDefault
                        ? 'トップURLのデフォルト設定を解除'
                        : 'この回をトップURLのデフォルト表示に設定'
                    }
                  >
                    <Star size={16} fill={isDefault ? 'currentColor' : 'none'} />
                    <span>{isDefault ? 'トップ設定中' : 'トップに設定'}</span>
                  </button>
                </div>

                <h2 className="event-card-title">{ev.title}</h2>
                {ev.description && (
                  <p className="event-card-desc">{ev.description}</p>
                )}

                <div className="event-card-stats">
                  <span>候補日程：<strong>{ev.dates.length}件</strong></span>
                  <span>回答数：<strong>{respCount ?? '…'}名</strong></span>
                  <span>
                    選択肢：
                    <strong>{ev.choices.map((c) => c.symbol).join(' / ')}</strong>
                  </span>
                </div>

                <div className="url-copy-box">
                  <div className="url-line">
                    <span className="url-label">回答URL</span>
                    <code className="url-code">{isDefault ? topUrl : respondUrl}</code>
                    <button
                      type="button"
                      className="copy-icon-btn"
                      onClick={() =>
                        handleCopy(`resp-${ev.id}`, isDefault ? topUrl : respondUrl)
                      }
                      title="回答URLをコピー"
                    >
                      {copiedId === `resp-${ev.id}` ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                  {isDefault && (
                    <div className="url-sub-note">
                      固定URL：<code>{respondUrl}</code>
                    </div>
                  )}
                </div>

                <div className="event-card-actions">
                  <button
                    type="button"
                    className="btn primary sm"
                    onClick={() => navigate({ page: 'respond', eventId: ev.id })}
                  >
                    <ClipboardList size={15} />
                    <span>回答画面</span>
                  </button>
                  <button
                    type="button"
                    className="btn secondary sm"
                    onClick={() => navigate({ page: 'counts', eventId: ev.id })}
                  >
                    <BarChart3 size={15} />
                    <span>人数集計のみ</span>
                  </button>
                  <button
                    type="button"
                    className="btn secondary sm"
                    onClick={() => navigate({ page: 'responses', eventId: ev.id })}
                  >
                    <Table2 size={15} />
                    <span>回答状況</span>
                  </button>
                </div>

                <div className="event-card-footer-actions">
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => handleCopy(`cnt-${ev.id}`, countsUrl)}
                  >
                    {copiedId === `cnt-${ev.id}` ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedId === `cnt-${ev.id}` ? 'コピー済' : '集計URL'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => navigate({ page: 'edit', eventId: ev.id })}
                  >
                    <Edit3 size={14} />
                    <span>編集</span>
                  </button>
                  <button
                    type="button"
                    className="btn ghost sm"
                    onClick={() => navigate({ page: 'new', copyFrom: ev.id })}
                  >
                    <CopyPlus size={14} />
                    <span>複製して次回作成</span>
                  </button>
                  <button
                    type="button"
                    className="btn ghost danger sm"
                    onClick={() => handleDelete(ev)}
                  >
                    <Trash2 size={14} />
                    <span>削除</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
