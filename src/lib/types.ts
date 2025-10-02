import { z } from 'zod';

export const LogLevelSchema = z.enum(['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'UNKNOWN']);
export type LogLevel = z.infer<typeof LogLevelSchema>;


export interface LogEntry {
  id: string;
  timestamp: Date;
  level: LogLevel;
  message: string;
  section?: 'plan' | 'apply';
  tf_req_id?: string;
  tf_resource_type?: string;
  tf_http_req_body?: string; // Kept as string for lazy parsing
  tf_http_res_body?: string; // Kept as string for lazy parsing
  raw: any;
  isError?: boolean;
  errorReason?: string;
}

export type ChartDataPoint = { 
    name: string;
    timestamp: number;
    endTimestamp: number;
} & { 
    [key in LogLevel]?: number 
};

export interface PieSlice {
  name: string;
  value: number;
}

export type PieChartData = {
  [key in LogLevel]: PieSlice[];
};


export interface PaginatedLogEntries {
  logs: LogEntry[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  hasMore: boolean;
  chartData: ChartDataPoint[];
  pieChartData: PieChartData;
}
