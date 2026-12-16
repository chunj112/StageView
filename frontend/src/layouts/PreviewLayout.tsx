import type { ReactNode } from 'react';
import { StageViewHeader } from '../components/StageViewHeader';

export function PreviewLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <StageViewHeader />
      <main className="preview-layout">{children}</main>
    </>
  );
}
