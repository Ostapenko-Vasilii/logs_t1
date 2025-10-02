'use server';

import { LogEntry, LogLevel, LogLevelSchema, PaginatedLogEntries } from '@/lib/types';
import { z } from 'zod';

const ALL_LOG_LEVELS: LogLevel[] = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'UNKNOWN'];

const LogParserInputSchema = z.object({
  fileContent: z.string(),
  page: z.number().min(1).default(1),
  pageSize: z.number().min(1).max(1000).default(50),
  searchTerm: z.string().optional(),
  levels: z.array(LogLevelSchema).optional().default(ALL_LOG_LEVELS),
  dateRange: z.object({
    from: z.string().optional(),
    to: z.string().optional(),
  }).optional(),
});

type LogParserInput = z.infer<typeof LogParserInputSchema>;

const getLogLevel = (levelStr: string | undefined): LogLevel => {
  if (!levelStr) return 'UNKNOWN';
  const upperLevel = levelStr.toUpperCase();
  if (['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR'].includes(upperLevel)) {
    return upperLevel as LogLevel;
  }
  if (levelStr.toLowerCase().includes('error')) return 'ERROR';
  if (levelStr.toLowerCase().includes('warn')) return 'WARN';
  if (levelStr.toLowerCase().includes('info')) return 'INFO';
  if (levelStr.toLowerCase().includes('debug')) return 'DEBUG';
  if (levelStr.toLowerCase().includes('trace')) return 'TRACE';
  return 'UNKNOWN';
};

const parseLogFile = (fileContent: string): LogEntry[] => {
    const lines = fileContent.split('\n').filter(line => line.trim() !== '');
    let logId = 0;
    let inPlanSection = false;
    let inApplySection = false;

    const logs: LogEntry[] = [];

    for (const line of lines) {
        try {
            const data = JSON.parse(line);
            const message: string = data['@message'] || data.message || '';

            if (message.includes('terraform plan')) inPlanSection = true;
            if (message.includes('terraform apply')) {
                inPlanSection = false;
                inApplySection = true;
            }

            const entry: LogEntry = {
                id: (logId++).toString(),
                timestamp: new Date(data['@timestamp'] || data.timestamp || Date.now()),
                level: getLogLevel(data['@level'] || data.level),
                message: message || "No message content",
                section: inApplySection ? 'apply' : inPlanSection ? 'plan' : undefined,
                tf_req_id: data.tf_req_id,
                tf_resource_type: data.tf_resource_type,
                tf_http_req_body: data.tf_http_req_body,
                tf_http_res_body: data.tf_http_res_body,
                raw: data,
            };
            logs.push(entry);

            if (message.includes('Plan:') && /to add|to change|to destroy/.test(message)) inPlanSection = false;
            if (message.includes('Apply complete!')) inApplySection = false;

        } catch (error) {
            const entry: LogEntry = {
                id: (logId++).toString(),
                timestamp: new Date(),
                level: 'UNKNOWN',
                message: `Unparsable log line: ${line.substring(0, 200)}${line.length > 200 ? '...' : ''}`,
                raw: { unparsable_line: line },
            };
            logs.push(entry);
        }
    }
    return logs;
};


export async function getPaginatedLogs(input: LogParserInput): Promise<PaginatedLogEntries> {
  const validatedInput = LogParserInputSchema.parse(input);
  const { fileContent, page, pageSize, searchTerm, levels, dateRange } = validatedInput;

  const allLogs = parseLogFile(fileContent);

  const lowerCaseSearchTerm = searchTerm?.toLowerCase();

  const fromDate = dateRange?.from ? new Date(dateRange.from) : undefined;
  const toDate = dateRange?.to ? new Date(dateRange.to) : undefined;

  const filteredLogs = allLogs.filter(log => {
    if (lowerCaseSearchTerm) {
      let found = false;
      if (log.message.toLowerCase().includes(lowerCaseSearchTerm)) found = true;
      else if (log.tf_req_id?.toLowerCase().includes(lowerCaseSearchTerm)) found = true;
      else if (log.tf_resource_type?.toLowerCase().includes(lowerCaseSearchTerm)) found = true;
      else if (JSON.stringify(log.raw).toLowerCase().includes(lowerCaseSearchTerm)) found = true;
      
      if (!found) return false;
    }

    if (levels && levels.length < ALL_LOG_LEVELS.length && !levels.includes(log.level)) {
        return false;
    }
    
    if (fromDate || toDate) {
        const logTime = log.timestamp.getTime();
        if (fromDate && logTime < fromDate.getTime()) return false;
        if (toDate && logTime > toDate.getTime()) return false;
    }
    
    return true;
  });

  const totalCount = filteredLogs.length;
  const totalPages = Math.ceil(totalCount / pageSize) || 1;
  const validCurrentPage = Math.max(1, Math.min(page, totalPages));

  const startIndex = (validCurrentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const logs = filteredLogs.slice(startIndex, endIndex);

  return {
    logs,
    totalCount,
    totalPages,
    currentPage: validCurrentPage,
    hasMore: validCurrentPage < totalPages,
  };
}
