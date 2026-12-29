export interface PlayerReportRecord {
  reportedAtMs: number;
  roomName: string;
  reporterGuestId: string;
  targetSessionId: string;
  reason: string;
}

const reports: PlayerReportRecord[] = [];
const MAX_REPORTS = 500;

export function recordPlayerReport(entry: PlayerReportRecord): void {
  reports.unshift(entry);
  if (reports.length > MAX_REPORTS) {
    reports.length = MAX_REPORTS;
  }
  console.warn("[lobby:report]", JSON.stringify(entry));
}

export function recentReports(limit = 32): PlayerReportRecord[] {
  return reports.slice(0, limit);
}