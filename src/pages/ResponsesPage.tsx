import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Edit3,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { HeaderCard } from '../components/HeaderCard';
import { OrganizerNav } from '../components/OrganizerNav';
import {
  deleteResponse,
  submitResponse,
  subscribeEvent,
  subscribeResponses,
} from '../firebase';
import type { ChoiceKey, EventResponse, ScheduleEvent } from '../types';
import {
  buildFullUrl,
  copyToClipboard,
  exportResponsesCsv,
  formatTimestamp,
  getWeekdayTone,
  navigate,
} from '../utils';

interface ResponsesPageProps {
  eventId: string;
}

export const ResponsesPage: React.FC<ResponsesPageProps> = ({ eventId }) => {
  const [event, setEvent] = useState<ScheduleEvent | null | undefined>(undefined);
  const [responses, setResponses] = useState<EventResponse[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | 'name'>('asc');
  const [filterDateId, setFilterDateId] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 編集モーダル用
  const [editing, setEditing] = useState<EventResponse | null>(null);
  const [editName, setEditName] = useState('');
  const [editAnswers, setEditAnswers] = useState<Record<string, ChoiceKey>>({});
  const [editComment, setEditComment] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    setEvent(undefined);
    setResponses([]);
    const unsubEvent = subscribeEvent(
      eventId,
      (ev) => {
        setEvent(ev);
        if (ev) document.title = `${ev.title} - 回答状況 | 日程調整`;
      },
      (err) => setError(err.message)
    );
    const unsubResp = subscribeResponses(
      eventId,
      (items) => setResponses(items),
      (err) => setError(err.message)
    );
    return () => {
      unsubEvent();
      unsubResp();
    };
  }, [eventId]);

  const filteredResponses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = responses.filter((r) => {
      if (q && !r.name.toLowerCase().includes(q)) return false;
      if (filterDateId && r.answers[filterDateId] !== 'opt1') return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortOrder === 'asc') return a.createdAt - b.createdAt;
      if (sortOrder === 'desc') return b.createdAt - a.createdAt;
      return a.name.localeCompare(b.name, 'ja');
    });
    return list;
  }, [responses, searchQuery, sortOrder, filterDateId]);

  const openEditModal = (resp: EventResponse) => {
    setEditing(resp);
    setEditName(resp.name);
    setEditAnswers({ ...resp.answers });
    setEditComment(resp.comment || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event || !editing || !editName.trim()) return;
    setSavingEdit(true);
    try {
      await submitResponse(
        event.id,
        {
          name: editName.trim(),
          answers: editAnswers,
          comment: editComment,
        },
        editing.id
      );
      setEditing(null);
    } catch (err) {
      alert(`更新に失敗しました: ${err instanceof Error ? err.message : ''}`);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (resp: EventResponse) => {
    if (!event) return;
    const ok = window.confirm(`「${resp.name}」さんの回答を削除してもよろしいですか？`);
    if (!ok) return;
    try {
      await deleteResponse(event.id, resp.id);
    } catch (err) {
      alert(`削除に失敗しました: ${err instanceof Error ? err.message : ''}`);
    }
  };

  const handleCopyUrl = async () => {
    const ok = await copyToClipboard(buildFullUrl({ page: 'responses', eventId }));
    if (ok) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  if (error) {
    return (
      <div className="container wide">
        <OrganizerNav activeTab="responses" eventId={eventId} />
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
      <div className="container wide">
        <OrganizerNav activeTab="responses" eventId={eventId} />
        <div className="card loading-card">
          <div className="spinner" />
          <p>回答状況を読み込んでいます...</p>
        </div>
      </div>
    );
  }

  if (event === null) {
    return (
      <div className="container wide">
        <OrganizerNav activeTab="responses" />
        <div className="card status-card">
          <AlertCircle size={36} className="muted-icon" />
          <h2>日程が見つかりません</h2>
          <button
            type="button"
            className="btn primary"
            onClick={() => navigate({ page: 'admin' })}
          >
            回の一覧に戻る
          </button>
        </div>
      </div>
    );
  }

  const symbolMap: Record<string, string> = {};
  event.choices.forEach((c) => {
    symbolMap[c.key] = c.symbol;
  });

  return (
    <div className="container wide">
      <OrganizerNav activeTab="responses" eventId={event.id} />
      <HeaderCard event={event} badgeText="回答状況（主催者用）" />

      <section className="card table-card">
        <div className="toolbar-row">
          <div className="toolbar-title">
            <Table2 size={18} />
            <h2>
              回答一覧 <span className="count-badge">{responses.length}名</span>
            </h2>
          </div>

          <div className="toolbar-actions">
            <button type="button" className="btn secondary sm" onClick={handleCopyUrl}>
              {copiedUrl ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedUrl ? 'コピー完了' : '回答状況URL'}</span>
            </button>
            <button
              type="button"
              className="btn secondary sm"
              onClick={() => exportResponsesCsv(event, responses)}
            >
              <Download size={15} />
              <span>CSV出力</span>
            </button>
          </div>
        </div>

        <div className="filter-bar">
          <div className="search-box">
            <Search size={15} />
            <input
              type="text"
              placeholder="氏名で検索..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="select-input"
            value={filterDateId}
            onChange={(e) => setFilterDateId(e.target.value)}
            aria-label="日程で絞り込み"
          >
            <option value="">すべての日程を表示</option>
            {event.dates.map((slot) => (
              <option key={slot.id} value={slot.id}>
                「{slot.label}」が {event.choices[0].symbol} の人だけ表示
              </option>
            ))}
          </select>

          <select
            className="select-input"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc' | 'name')}
            aria-label="並び替え"
          >
            <option value="asc">回答日時（古い順）</option>
            <option value="desc">回答日時（新しい順）</option>
            <option value="name">氏名順</option>
          </select>
        </div>

        {responses.length === 0 ? (
          <div className="empty-table-state">
            <p>まだ回答がありません。回答用URLをメンバーに共有して回答を集めましょう。</p>
            <button
              type="button"
              className="btn primary sm"
              onClick={() => navigate({ page: 'respond', eventId: event.id })}
            >
              回答フォームを開く
            </button>
          </div>
        ) : filteredResponses.length === 0 ? (
          <div className="empty-table-state">
            <p>検索・絞り込み条件に一致する回答がありません。</p>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table responses-table">
              <thead>
                <tr>
                  <th className="sticky-col name-col">氏名</th>
                  <th className="time-col">タイムスタンプ</th>
                  {event.dates.map((slot) => {
                    const tone = getWeekdayTone(slot.label);
                    return (
                      <th
                        key={slot.id}
                        className={`date-th tone-${tone} ${
                          filterDateId === slot.id ? 'highlighted-col' : ''
                        }`}
                      >
                        {slot.label}
                      </th>
                    );
                  })}
                  {event.allowComment && <th className="comment-col">備考</th>}
                  <th className="action-col">操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredResponses.map((resp) => (
                  <tr key={resp.id}>
                    <td className="sticky-col name-cell">{resp.name}</td>
                    <td className="time-cell">{formatTimestamp(resp.createdAt)}</td>
                    {event.dates.map((slot) => {
                      const ans = resp.answers[slot.id];
                      return (
                        <td
                          key={slot.id}
                          className={`ans-cell ${
                            filterDateId === slot.id ? 'highlighted-col' : ''
                          }`}
                        >
                          {ans ? (
                            <span className={`symbol-pill sm tone-${ans}`}>
                              {symbolMap[ans]}
                            </span>
                          ) : (
                            <span className="muted">-</span>
                          )}
                        </td>
                      );
                    })}
                    {event.allowComment && (
                      <td className="comment-cell">{resp.comment || ''}</td>
                    )}
                    <td className="action-cell">
                      <button
                        type="button"
                        className="icon-btn xs"
                        onClick={() => openEditModal(resp)}
                        title="回答を編集"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn xs danger"
                        onClick={() => handleDelete(resp)}
                        title="回答を削除"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="summary-foot-row">
                  <td className="sticky-col foot-label">
                    {event.choices[0].symbol} 合計
                  </td>
                  <td className="time-cell">{filteredResponses.length}名表示中</td>
                  {event.dates.map((slot) => {
                    const count = filteredResponses.filter(
                      (r) => r.answers[slot.id] === 'opt1'
                    ).length;
                    return (
                      <td key={slot.id} className="num-cell foot-num">
                        {count}
                      </td>
                    );
                  })}
                  {event.allowComment && <td />}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="回答の編集">
          <div className="modal-card">
            <div className="modal-header">
              <h3>回答を編集</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setEditing(null)}
                aria-label="閉じる"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="modal-body">
              <div className="form-group">
                <label className="field-label" htmlFor="edit-name">
                  氏名
                </label>
                <input
                  id="edit-name"
                  type="text"
                  className="text-input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </div>

              <div className="modal-dates-list">
                {event.dates.map((slot) => (
                  <div key={slot.id} className="modal-date-row">
                    <span className={`tone-${getWeekdayTone(slot.label)}`}>
                      {slot.label}
                    </span>
                    <div className="modal-choice-group">
                      {event.choices.map((choice) => (
                        <button
                          key={choice.key}
                          type="button"
                          className={`choice-btn sm tone-${choice.key} ${
                            editAnswers[slot.id] === choice.key ? 'selected' : ''
                          }`}
                          onClick={() =>
                            setEditAnswers((prev) => ({
                              ...prev,
                              [slot.id]: choice.key,
                            }))
                          }
                        >
                          {choice.symbol}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {event.allowComment && (
                <div className="form-group">
                  <label className="field-label" htmlFor="edit-comment">
                    備考
                  </label>
                  <textarea
                    id="edit-comment"
                    className="textarea-input"
                    rows={2}
                    value={editComment}
                    onChange={(e) => setEditComment(e.target.value)}
                  />
                </div>
              )}

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setEditing(null)}
                >
                  キャンセル
                </button>
                <button type="submit" className="btn primary" disabled={savingEdit}>
                  {savingEdit ? '保存中...' : '変更を保存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
