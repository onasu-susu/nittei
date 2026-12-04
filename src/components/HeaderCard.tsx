import React from 'react';
import { CalendarDays, Info } from 'lucide-react';
import type { ScheduleEvent } from '../types';

interface HeaderCardProps {
  event: ScheduleEvent;
  badgeText?: string;
}

function renderDescriptionWithLinks(text: string): React.ReactNode {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return text.split('\n').map((line, lineIdx) => (
    <React.Fragment key={lineIdx}>
      {lineIdx > 0 && <br />}
      {line.split(urlRegex).map((part, idx) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={idx}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-link"
          >
            {part}
          </a>
        ) : (
          part
        )
      )}
    </React.Fragment>
  ));
}

export const HeaderCard: React.FC<HeaderCardProps> = ({ event, badgeText }) => {
  const hasAnyDefinition = event.choices.some((c) => c.description.trim().length > 0);

  return (
    <header className="card header-card">
      <div className="header-accent-bar" />
      <div className="header-card-body">
        <div className="header-meta-row">
          <span className="event-tag">
            <CalendarDays size={14} />
            日程調整
          </span>
          {badgeText && <span className="mode-badge">{badgeText}</span>}
        </div>
        <h1 className="event-title">{event.title}</h1>
        {event.description.trim() ? (
          <p className="event-description">{renderDescriptionWithLinks(event.description)}</p>
        ) : (
          <p className="event-description muted">
            各候補日程について、ご都合に合う選択肢を選んで回答してください。
          </p>
        )}

        {event.showLegend && hasAnyDefinition && (
          <div className="legend-box" role="region" aria-label="記号の定義">
            <div className="legend-header">
              <Info size={15} />
              <span>記号の意味</span>
            </div>
            <div className="legend-grid">
              {event.choices.map((choice) => (
                <div key={choice.key} className={`legend-item tone-${choice.key}`}>
                  <span className={`symbol-pill tone-${choice.key}`}>{choice.symbol}</span>
                  <span className="legend-desc">
                    {choice.description.trim() || '（説明なし）'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
