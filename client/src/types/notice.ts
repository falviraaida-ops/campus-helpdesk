export type NoticeKind = 'success' | 'info' | 'warning' | 'error' | 'conflict';

export interface Notice {
  kind: NoticeKind;
  title: string;
  message: string;
  detail?: string;
  canRefresh?: boolean;
}
