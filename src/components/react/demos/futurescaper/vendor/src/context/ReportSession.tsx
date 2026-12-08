import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Node, Edge } from '@xyflow/react';
import type { ReportData, Consequence, FutureInput } from '../types';

export interface ReportSession {
  report: ReportData;
  input: FutureInput;
  consequences: Consequence[];
  mapNodes: Node[];
  mapEdges: Edge[];
  /** Working-draft id of the map this report belongs to. */
  mapId?: string;
  /** Draft owner's account id when the report was opened. */
  ownerId?: string;
}

/** Window event fired when AuthContext clears a draft that belongs to another account. */
export const DRAFT_CLEARED_FOREIGN_EVENT = 'fs:draft-cleared-foreign';

interface ReportSessionContextValue {
  session: ReportSession | null;
  setSession: (s: ReportSession | null) => void;
}

const ReportSessionContext = createContext<ReportSessionContextValue>({
  session: null,
  setSession: () => {},
});

/** Holds the report snapshot in memory across SPA navigation. It does not survive a reload. */
export function ReportSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<ReportSession | null>(null);
  useEffect(() => {
    const onCleared = () => setSession(null);
    window.addEventListener(DRAFT_CLEARED_FOREIGN_EVENT, onCleared);
    return () => window.removeEventListener(DRAFT_CLEARED_FOREIGN_EVENT, onCleared);
  }, []);
  return (
    <ReportSessionContext.Provider value={{ session, setSession }}>
      {children}
    </ReportSessionContext.Provider>
  );
}

/** Reads and sets the report session. */
// eslint-disable-next-line react-refresh/only-export-components
export function useReportSession() {
  return useContext(ReportSessionContext);
}
