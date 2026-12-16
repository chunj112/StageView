import { Box } from 'lucide-react';

export function StageViewHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <div className="wordmark">
          <span className="wordmark-icon">
            <Box size={21} strokeWidth={1.7} />
          </span>
          StageView
        </div>
        <span className="header-label">Development Preview</span>
      </div>
    </header>
  );
}
