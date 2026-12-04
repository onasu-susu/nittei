import React, { useState } from 'react';
import {
  BarChart3,
  Check,
  ClipboardList,
  Copy,
  Edit3,
  FolderKanban,
  Plus,
  Table2,
} from 'lucide-react';
import { buildFullUrl, copyToClipboard, navigate } from '../utils';

interface OrganizerNavProps {
  activeTab: 'admin' | 'new' | 'counts' | 'responses' | 'edit';
  eventId?: string;
}

export const OrganizerNav: React.FC<OrganizerNavProps> = ({ activeTab, eventId }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = async (key: string, url: string) => {
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    }
  };

  return (
    <nav className="organizer-nav" aria-label="主催者メニュー">
      <div className="organizer-nav-top">
        <div className="organizer-brand" onClick={() => navigate({ page: 'admin' })}>
          <span className="brand-dot" />
          <span className="brand-title">日程調整ツール</span>
          <span className="brand-pill">主催者</span>
        </div>

        <div className="organizer-top-actions">
          <button
            type="button"
            className={`nav-chip ${activeTab === 'admin' ? 'active' : ''}`}
            onClick={() => navigate({ page: 'admin' })}
          >
            <FolderKanban size={15} />
            <span>回の一覧</span>
          </button>
          <button
            type="button"
            className={`nav-chip primary ${activeTab === 'new' ? 'active' : ''}`}
            onClick={() => navigate({ page: 'new' })}
          >
            <Plus size={15} />
            <span>新規作成</span>
          </button>
        </div>
      </div>

      {eventId && (
        <div className="organizer-nav-sub">
          <div className="sub-tabs">
            <button
              type="button"
              className="sub-tab"
              onClick={() => navigate({ page: 'respond', eventId })}
            >
              <ClipboardList size={15} />
              <span>回答フォーム</span>
            </button>
            <button
              type="button"
              className={`sub-tab ${activeTab === 'counts' ? 'active' : ''}`}
              onClick={() => navigate({ page: 'counts', eventId })}
            >
              <BarChart3 size={15} />
              <span>人数集計のみ</span>
            </button>
            <button
              type="button"
              className={`sub-tab ${activeTab === 'responses' ? 'active' : ''}`}
              onClick={() => navigate({ page: 'responses', eventId })}
            >
              <Table2 size={15} />
              <span>回答状況</span>
            </button>
            <button
              type="button"
              className={`sub-tab ${activeTab === 'edit' ? 'active' : ''}`}
              onClick={() => navigate({ page: 'edit', eventId })}
            >
              <Edit3 size={15} />
              <span>日程・設定を編集</span>
            </button>
          </div>

          <div className="share-quick-bar">
            <button
              type="button"
              className="copy-mini-btn"
              onClick={() => handleCopy('respond', buildFullUrl({ page: 'respond', eventId }))}
              title="回答用URLをコピー"
            >
              {copiedKey === 'respond' ? <Check size={14} /> : <Copy size={14} />}
              <span>{copiedKey === 'respond' ? 'コピーしました' : '回答URLコピー'}</span>
            </button>
          </div>
        </div>
      )}
    </nav>
  );
};
