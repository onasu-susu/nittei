import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  ListPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import type { DateSlot } from '../types';
import { createSlotId, formatDateLabel, getWeekdayTone } from '../utils';

interface CalendarPickerProps {
  dates: DateSlot[];
  onChange: (next: DateSlot[]) => void;
}

const WEEKDAY_HEADERS = ['日', '月', '火', '水', '木', '金', '土'];

export const CalendarPicker: React.FC<CalendarPickerProps> = ({ dates, onChange }) => {
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-11
  const [timeSuffix, setTimeSuffix] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [skipWeekend, setSkipWeekend] = useState(false);

  const labelSet = useMemo(() => new Set(dates.map((d) => d.label)), [dates]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: (Date | null)[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(new Date(viewYear, viewMonth, day));
    }
    return cells;
  }, [viewYear, viewMonth]);

  const makeLabel = (date: Date) => {
    const base = formatDateLabel(date);
    return timeSuffix.trim() ? `${base} ${timeSuffix.trim()}` : base;
  };

  const toggleCalendarDate = (date: Date) => {
    const label = makeLabel(date);
    if (labelSet.has(label)) {
      onChange(dates.filter((d) => d.label !== label));
    } else {
      onChange([...dates, { id: createSlotId(dates.length), label }]);
    }
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const addCustomDate = () => {
    const trimmed = customInput.trim();
    if (!trimmed) return;
    onChange([...dates, { id: createSlotId(dates.length), label: trimmed }]);
    setCustomInput('');
  };

  const addDateRange = () => {
    if (!rangeStart || !rangeEnd) return;
    const [sy, sm, sd] = rangeStart.split('-').map(Number);
    const [ey, em, ed] = rangeEnd.split('-').map(Number);
    const start = new Date(sy, sm - 1, sd);
    const end = new Date(ey, em - 1, ed);
    if (start > end) return;

    const added: DateSlot[] = [];
    const existing = new Set(dates.map((d) => d.label));
    const cursor = new Date(start);
    let safety = 0;
    while (cursor <= end && safety < 60) {
      const dow = cursor.getDay();
      if (!skipWeekend || (dow !== 0 && dow !== 6)) {
        const label = makeLabel(cursor);
        if (!existing.has(label)) {
          existing.add(label);
          added.push({ id: createSlotId(dates.length + added.length), label });
        }
      }
      cursor.setDate(cursor.getDate() + 1);
      safety += 1;
    }

    if (added.length > 0) {
      onChange([...dates, ...added]);
    }
  };

  const addBulkLines = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const added = lines.map((label, idx) => ({
      id: createSlotId(dates.length + idx),
      label,
    }));
    onChange([...dates, ...added]);
    setBulkText('');
    setBulkOpen(false);
  };

  const updateSlotLabel = (id: string, label: string) => {
    onChange(dates.map((d) => (d.id === id ? { ...d, label } : d)));
  };

  const moveSlot = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= dates.length) return;
    const next = [...dates];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChange(next);
  };

  const removeSlot = (id: string) => {
    onChange(dates.filter((d) => d.id !== id));
  };

  return (
    <div className="date-picker-layout">
      <div className="calendar-panel">
        <div className="calendar-header">
          <button type="button" className="icon-btn" onClick={prevMonth} aria-label="前の月">
            <ChevronLeft size={18} />
          </button>
          <span className="calendar-month-label">
            {viewYear}年 {viewMonth + 1}月
          </span>
          <button type="button" className="icon-btn" onClick={nextMonth} aria-label="次の月">
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="time-suffix-row">
          <label className="mini-label" htmlFor="timeSuffix">
            時刻を自動で付ける（任意）
          </label>
          <input
            id="timeSuffix"
            type="text"
            className="text-input compact"
            placeholder="例: 19:00〜（空欄なら日付のみ）"
            value={timeSuffix}
            onChange={(e) => setTimeSuffix(e.target.value)}
          />
        </div>

        <div className="calendar-grid">
          {WEEKDAY_HEADERS.map((w, idx) => (
            <div
              key={w}
              className={`cal-weekday ${idx === 0 ? 'sun' : idx === 6 ? 'sat' : ''}`}
            >
              {w}
            </div>
          ))}
          {calendarCells.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} className="cal-empty" />;
            const label = makeLabel(cell);
            const selected = labelSet.has(label);
            const dow = cell.getDay();
            const isToday =
              cell.getFullYear() === today.getFullYear() &&
              cell.getMonth() === today.getMonth() &&
              cell.getDate() === today.getDate();

            return (
              <button
                key={cell.toISOString()}
                type="button"
                className={`cal-day ${selected ? 'selected' : ''} ${
                  dow === 0 ? 'sun' : dow === 6 ? 'sat' : ''
                } ${isToday ? 'today' : ''}`}
                onClick={() => toggleCalendarDate(cell)}
              >
                {cell.getDate()}
              </button>
            );
          })}
        </div>

        <div className="range-box">
          <div className="range-title">
            <CalendarPlus size={15} />
            <span>期間で一括追加</span>
          </div>
          <div className="range-inputs">
            <input
              type="date"
              className="text-input compact"
              value={rangeStart}
              onChange={(e) => setRangeStart(e.target.value)}
              aria-label="開始日"
            />
            <span className="range-sep">〜</span>
            <input
              type="date"
              className="text-input compact"
              value={rangeEnd}
              onChange={(e) => setRangeEnd(e.target.value)}
              aria-label="終了日"
            />
          </div>
          <div className="range-footer">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={skipWeekend}
                onChange={(e) => setSkipWeekend(e.target.checked)}
              />
              <span>土日を除く</span>
            </label>
            <button
              type="button"
              className="btn secondary sm"
              onClick={addDateRange}
              disabled={!rangeStart || !rangeEnd}
            >
              一括追加
            </button>
          </div>
        </div>
      </div>

      <div className="selected-dates-panel">
        <div className="selected-dates-header">
          <div>
            <strong>追加済みの候補日程</strong>
            <span className="count-badge">{dates.length}件</span>
          </div>
          <div className="selected-dates-tools">
            <button
              type="button"
              className="btn ghost sm"
              onClick={() => setBulkOpen((v) => !v)}
            >
              <ListPlus size={14} />
              <span>まとめて貼付</span>
            </button>
            {dates.length > 0 && (
              <button
                type="button"
                className="btn ghost danger sm"
                onClick={() => onChange([])}
              >
                全削除
              </button>
            )}
          </div>
        </div>

        {bulkOpen && (
          <div className="bulk-paste-box">
            <textarea
              className="textarea-input"
              rows={4}
              placeholder={'1行に1つずつ候補日程を入力\n例:\n12/10(木)\n12/11(金) 19:00〜'}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
            />
            <div className="bulk-actions">
              <button type="button" className="btn ghost sm" onClick={() => setBulkOpen(false)}>
                閉じる
              </button>
              <button type="button" className="btn primary sm" onClick={addBulkLines}>
                リストに追加
              </button>
            </div>
          </div>
        )}

        <div className="manual-add-row">
          <input
            type="text"
            className="text-input compact"
            placeholder="自由入力で追加（例: 12/15(火) 午後）"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomDate();
              }
            }}
          />
          <button type="button" className="btn secondary sm" onClick={addCustomDate}>
            <Plus size={15} />
            追加
          </button>
        </div>

        {dates.length === 0 ? (
          <div className="empty-slots">
            左のカレンダーから日付をクリックするか、上の入力欄から候補日程を追加してください。
          </div>
        ) : (
          <ul className="slot-list">
            {dates.map((slot, index) => {
              const tone = getWeekdayTone(slot.label);
              return (
                <li key={slot.id} className="slot-item">
                  <span className="slot-index">{index + 1}</span>
                  <input
                    type="text"
                    className={`slot-edit-input tone-${tone}`}
                    value={slot.label}
                    onChange={(e) => updateSlotLabel(slot.id, e.target.value)}
                    aria-label={`候補日程 ${index + 1}`}
                  />
                  <div className="slot-actions">
                    <button
                      type="button"
                      className="icon-btn xs"
                      disabled={index === 0}
                      onClick={() => moveSlot(index, -1)}
                      title="上へ移動"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn xs"
                      disabled={index === dates.length - 1}
                      onClick={() => moveSlot(index, 1)}
                      title="下へ移動"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn xs danger"
                      onClick={() => removeSlot(slot.id)}
                      title="削除"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
