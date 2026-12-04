import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Check,
  Copy,
  Crown,
  Download,
  LayoutGrid,
  TableProperties,
  Users,
} from 'lucide-react';
import { HeaderCard } from '../components/HeaderCard';
import { OrganizerNav } from '../components/OrganizerNav';
import { subscribeEvent, subscribeResponses } from '../firebase';
import type { EventResponse, ScheduleEvent } from '../types';
import {
  buildFullUrl,
  copyToClipboard,
  exportCountsCsv,
  getWeekdayTone,
  navigate,
} from '../utils';

interface CountsPageProps {
  eventId: string;
}

export const CountsPage: React.FC<CountsPageProps> = ({ eventId }) => {
  const [event, setEvent] = useState<ScheduleEvent | null | undefined>(undefined);
  const [responses, setResponses] = useState<EventResponse[]>([]);
  const [viewMode, setViewMode] = useState<'sheet' | 'bars'>('sheet');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEvent(undefined);
    setResponses([]);
    const unsubEvent = subscribeEvent(
      eventId,
      (ev) => {
        setEvent(ev);
        if (ev) document.title = `${ev.title} - 人数集計 | 日程調整`;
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

  const stats = useMemo(() => {
    if (!event) return [];
    return event.dates.map((slot) => {
      let c1 = 0;
      let c2 = 0;
      let c3 = 0;
      responses.forEach((r) => {
        const ans = r.answers[slot.id];
        if (ans === 'opt1') c1 += 1;
        else if (ans === 'opt2') c2 += 1;
        else if (ans === 'opt3') c3 += 1;
      });
      return {
        slot,
        counts: { opt1: c1, opt2: c2, opt3: c3 },
        score: c1 * 2 + c2,
      };
    });
  }, [event, responses]);

  const maxOpt1 = useMemo(
    () => (stats.length > 0 ? Math.max(...stats.map((s) => s.counts.opt1)) : 0),
    [stats]
  );

  const bestDates = useMemo(() => {
    if (responses.length === 0 || maxOpt1 === 0) return [];
    const topByOpt1 = stats.filter((s) => s.counts.opt1 === maxOpt1);
    const maxScore = Math.max(...topByOpt1.map((s) => s.score));
    return topByOpt1.filter((s) => s.score === maxScore);
  }, [stats, responses.length, maxOpt1]);

  const bestSlotIds = useMemo(() => new Set(bestDates.map((b) => b.slot.id)), [bestDates]);

  const handleCopyCountsUrl = async () => {
    const ok = await copyToClipboard(buildFullUrl({ page: 'counts', eventId }));
    if (ok) {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  if (error) {
    return (
      <div className="container wide">
        <OrganizerNav activeTab="counts" eventId={eventId} />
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
        <OrganizerNav activeTab="counts" eventId={eventId} />
        <div className="card loading-card">
          <div className="spinner" />
          <p>集計データを読み込んでいます...</p>
        </div>
      </div>
    );
  }

  if (event === null) {
    return (
      <div className="container wide">
        <OrganizerNav activeTab="counts" />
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

  return (
    <div className="container wide">
      <OrganizerNav activeTab="counts" eventId={event.id} />
      <HeaderCard event={event} badgeText="人数集計のみ（回答者名は非表示）" />

      <div className="summary-kpi-grid">
        <div className="card kpi-card">
          <div className="kpi-icon indigo">
            <Users size={22} />
          </div>
          <div>
            <div className="kpi-label">投票総数</div>
            <div className="kpi-value">
              {responses.length}
              <span className="kpi-unit">名</span>
            </div>
          </div>
        </div>

        <div className="card kpi-card best">
          <div className="kpi-icon gold">
            <Crown size={22} />
          </div>
          <div className="kpi-best-content">
            <div className="kpi-label">
              最も「{event.choices[0].symbol}」が多い候補日程
            </div>
            {bestDates.length > 0 ? (
              <div className="best-dates-list">
                {bestDates.map((b) => (
                  <span key={b.slot.id} className="best-date-pill">
                    {b.slot.label}
                    <small>
                      （{event.choices[0].symbol} {b.counts.opt1} / {event.choices[1].symbol}{' '}
                      {b.counts.opt2}）
                    </small>
                  </span>
                ))}
              </div>
            ) : (
              <div className="kpi-empty">まだ回答がありません</div>
            )}
          </div>
        </div>
      </div>

      <section className="card table-card">
        <div className="toolbar-row">
          <div className="toolbar-title">
            <BarChart3 size={18} />
            <h2>各日程の人数集計</h2>
          </div>

          <div className="toolbar-actions">
            <div className="segmented-control" role="tablist" aria-label="表示形式">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'sheet'}
                className={viewMode === 'sheet' ? 'active' : ''}
                onClick={() => setViewMode('sheet')}
              >
                <TableProperties size={15} />
                <span>シート形式</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'bars'}
                className={viewMode === 'bars' ? 'active' : ''}
                onClick={() => setViewMode('bars')}
              >
                <LayoutGrid size={15} />
                <span>縦並びグラフ</span>
              </button>
            </div>

            <button
              type="button"
              className="btn secondary sm"
              onClick={handleCopyCountsUrl}
            >
              {copiedUrl ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedUrl ? 'コピー完了' : '集計ページURL'}</span>
            </button>

            <button
              type="button"
              className="btn secondary sm"
              onClick={() => exportCountsCsv(event, responses)}
            >
              <Download size={15} />
              <span>CSV出力</span>
            </button>
          </div>
        </div>

        {viewMode === 'sheet' ? (
          <div className="table-scroll">
            <table className="data-table counts-sheet-table">
              <thead>
                <tr>
                  <th className="sticky-col">人数</th>
                  {stats.map(({ slot }) => {
                    const tone = getWeekdayTone(slot.label);
                    const isBest = bestSlotIds.has(slot.id);
                    return (
                      <th
                        key={slot.id}
                        className={`date-th tone-${tone} ${isBest ? 'is-best' : ''}`}
                      >
                        <div className="th-inner">
                          {isBest && (
                            <span className="best-crown" title="最多候補">
                              <Crown size={12} />
                            </span>
                          )}
                          <span>{slot.label}</span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {event.choices.map((choice) => (
                  <tr key={choice.key}>
                    <th className={`sticky-col choice-row-head tone-${choice.key}`}>
                      <span className={`symbol-pill tone-${choice.key}`}>{choice.symbol}</span>
                    </th>
                    {stats.map(({ slot, counts }) => {
                      const val = counts[choice.key];
                      const isBestCell =
                        choice.key === 'opt1' && bestSlotIds.has(slot.id) && val > 0;
                      return (
                        <td
                          key={slot.id}
                          className={`num-cell ${val === 0 ? 'zero' : ''} ${
                            isBestCell ? 'best-cell' : ''
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bars-list">
            {stats.map(({ slot, counts }) => {
              const total = responses.length || 1;
              const p1 = (counts.opt1 / total) * 100;
              const p2 = (counts.opt2 / total) * 100;
              const p3 = (counts.opt3 / total) * 100;
              const isBest = bestSlotIds.has(slot.id);
              const tone = getWeekdayTone(slot.label);

              return (
                <div key={slot.id} className={`bar-row-card ${isBest ? 'is-best' : ''}`}>
                  <div className="bar-row-top">
                    <div className={`bar-date-label tone-${tone}`}>
                      {isBest && <Crown size={15} className="crown-inline" />}
                      <span>{slot.label}</span>
                    </div>
                    <div className="bar-counts-inline">
                      {event.choices.map((choice) => (
                        <span key={choice.key} className={`count-chip tone-${choice.key}`}>
                          <strong>{choice.symbol}</strong> {counts[choice.key]}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="stacked-bar" aria-hidden="true">
                    {responses.length > 0 && (
                      <>
                        <div className="bar-seg tone-opt1" style={{ width: `${p1}%` }} />
                        <div className="bar-seg tone-opt2" style={{ width: `${p2}%` }} />
                        <div className="bar-seg tone-opt3" style={{ width: `${p3}%` }} />
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="table-footer-note">
          投票総数：<strong>{responses.length}</strong> 件（リアルタイム自動更新）
        </div>
      </section>
    </div>
  );
};
