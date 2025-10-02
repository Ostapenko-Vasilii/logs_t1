import type { LogEntry, LogLevel, ChartDataPoint, PieChartData, PieSlice } from './types';
import { format } from 'date-fns';

// Ensure this is treated as a module.
export {};


// --- STATE MANAGED BY THE WORKER ---
let allLogs: LogEntry[] = [];
let filteredLogs: LogEntry[] = [];
let latestFilterJobId = 0;
let currentFileName = '';

const ALL_LOG_LEVELS: LogLevel[] = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'UNKNOWN'];

// --- LOG PARSING LOGIC ---
const getLogLevel = (levelStr: string | undefined): LogLevel => {
  if (!levelStr) return 'UNKNOWN';
  const upperLevel = levelStr.toUpperCase();
  if (ALL_LOG_LEVELS.includes(upperLevel as LogLevel)) {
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
        let data;
        try {
            data = JSON.parse(line);
        } catch (e) {
            const errorEntry: LogEntry = {
                id: (logId++).toString(),
                timestamp: new Date(),
                level: 'ERROR',
                message: `Invalid JSON: ${line.substring(0, 200)}${line.length > 200 ? '...' : ''}`,
                raw: { unparsable_line: line },
                isError: true,
                errorReason: 'Invalid JSON format',
            };
            logs.push(errorEntry);
            continue;
        }

        const message: string = data['@message'] || data.message;
        const timestampStr: string = data['@timestamp'] || data.timestamp;

        if (!timestampStr) {
             const errorEntry: LogEntry = {
                id: (logId++).toString(),
                timestamp: new Date(),
                level: 'ERROR',
                message: `Missing timestamp. Original message: ${message || 'N/A'}`,
                raw: data,
                isError: true,
                errorReason: 'Missing required field: @timestamp',
            };
            logs.push(errorEntry);
            continue;
        }
        
        if (!message) {
            const errorEntry: LogEntry = {
                id: (logId++).toString(),
                timestamp: new Date(timestampStr),
                level: getLogLevel(data['@level'] || data.level),
                message: 'Log entry with missing message',
                raw: data,
                isError: true,
                errorReason: 'Missing required field: @message',
            };
            logs.push(errorEntry);
            continue;
        }

        if (message.includes('terraform plan')) inPlanSection = true;
        if (message.includes('terraform apply')) {
            inPlanSection = false;
            inApplySection = true;
        }

        const entry: LogEntry = {
            id: (logId++).toString(),
            timestamp: new Date(timestampStr),
            level: getLogLevel(data['@level'] || data.level),
            message: message,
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
    }
    return logs;
};

// --- CHART DATA AGGREGATION ---
const getChartData = (logs: LogEntry[]): ChartDataPoint[] => {
    if (logs.length < 2) return [];

    const TARGET_BUCKETS = 100;
    const sortedLogs = logs.filter(l => !l.isError).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    
    if (sortedLogs.length < 2) return [];

    const first = sortedLogs[0].timestamp.getTime();
    const last = sortedLogs[sortedLogs.length - 1].timestamp.getTime();
    const totalRange = last - first;

    if (totalRange === 0) {
        const bucketDate = new Date(first);
        const point: ChartDataPoint = { 
            name: format(bucketDate, 'HH:mm:ss'),
            timestamp: bucketDate.getTime(),
            endTimestamp: bucketDate.getTime() + 1000, // 1 second interval
        };
        logs.forEach(log => {
            if (!log.isError) {
                point[log.level] = (point[log.level] || 0) + 1;
            }
        });
        return [point];
    }
    
    const bucketInterval = Math.max(1, Math.ceil(totalRange / TARGET_BUCKETS));

    let formatter = (d: Date) => format(d, 'MMM d, HH:mm');
    if (totalRange < 60 * 1000) { // less than 1 min
        formatter = (d: Date) => format(d, 'HH:mm:ss');
    } else if (totalRange < 2 * 60 * 60 * 1000) { // less than 2 hours
        formatter = (d: Date) => format(d, 'HH:mm');
    } else if (totalRange < 48 * 60 * 60 * 1000) { // less than 2 days
        formatter = (d: Date) => format(d, 'MMM d, HH:mm');
    }

    const aggregated: { [key: number]: ChartDataPoint } = {};

    sortedLogs.forEach(log => {
        const bucketTimestamp = Math.floor((log.timestamp.getTime() - first) / bucketInterval) * bucketInterval + first;
        
        if (!aggregated[bucketTimestamp]) {
            aggregated[bucketTimestamp] = { 
                name: formatter(new Date(bucketTimestamp)),
                timestamp: bucketTimestamp,
                endTimestamp: bucketTimestamp + bucketInterval,
            };
        }
        aggregated[bucketTimestamp][log.level] = (aggregated[bucketTimestamp][log.level] || 0) + 1;
    });

    return Object.values(aggregated);
};

const getPieChartData = (logs: LogEntry[]): PieChartData => {
    const PIE_SLICE_LIMIT = 5;
    const pieData = {} as PieChartData;

    for (const level of ALL_LOG_LEVELS) {
        pieData[level] = [];
    }

    const messageCountsByLevel: { [key in LogLevel]?: { [message: string]: number } } = {};
    
    const validLogs = logs.filter(log => !log.isError);

    validLogs.forEach(log => {
        if (!messageCountsByLevel[log.level]) {
            messageCountsByLevel[log.level] = {};
        }
        const counts = messageCountsByLevel[log.level]!;
        // Simple message grouping for pie chart
        const representativeMessage = log.message.split('\n')[0].replace(/: .*$/, '');
        counts[representativeMessage] = (counts[representativeMessage] || 0) + 1;
    });

    for (const level of ALL_LOG_LEVELS) {
        const counts = messageCountsByLevel[level];
        if (!counts) continue;

        const sortedMessages = Object.entries(counts).sort(([, a], [, b]) => b - a);
        
        const topSlices = sortedMessages.slice(0, PIE_SLICE_LIMIT).map(([name, value]) => ({ name, value }));
        
        const otherCount = sortedMessages.slice(PIE_SLICE_LIMIT).reduce((sum, [, value]) => sum + value, 0);

        if (otherCount > 0) {
            topSlices.push({ name: 'Other', value: otherCount });
        }
        
        pieData[level] = topSlices;
    }

    return pieData;
}


// --- LOG FILTERING AND PAGINATION LOGIC ---
interface FilterOptions {
    searchTerm?: string;
    levels?: LogLevel[];
    dateRange?: { from?: string; to?: string };
    isIncremental?: boolean;
}

const filterAndPaginate = (filters: FilterOptions, page: number, pageSize: number) => {
    const { searchTerm, levels, dateRange, isIncremental } = filters;
    const lowerCaseSearchTerm = searchTerm?.trim().toLowerCase();
    const fromDate = dateRange?.from ? new Date(dateRange.from) : undefined;
    const toDate = dateRange?.to ? new Date(dateRange.to) : undefined;

    // Decide the base list for filtering: all logs, or already filtered logs (for incremental search)
    const sourceLogs = isIncremental && lowerCaseSearchTerm ? filteredLogs : allLogs;
    
    // Check if search term is a quoted string for exact match
    const isExactMatch = lowerCaseSearchTerm?.startsWith('"') && lowerCaseSearchTerm.endsWith('"');
    const exactSearchTerm = isExactMatch ? lowerCaseSearchTerm.slice(1, -1) : null;


    filteredLogs = sourceLogs.filter(log => {
        // Text search
        if (lowerCaseSearchTerm) {
            if (isExactMatch) {
                if (log.message.toLowerCase() !== exactSearchTerm) return false;
            } else {
                let found = false;
                if (log.message.toLowerCase().includes(lowerCaseSearchTerm)) found = true;
                else if (log.tf_req_id?.toLowerCase().includes(lowerCaseSearchTerm)) found = true;
                else if (log.tf_resource_type?.toLowerCase().includes(lowerCaseSearchTerm)) found = true;
                if (!found) return false;
            }
        }

        // Level filter
        if (levels && levels.length < ALL_LOG_LEVELS.length && !levels.includes(log.level)) {
            return false;
        }
        
        // Date range filter
        if (fromDate || toDate) {
            const logTime = log.timestamp.getTime();
            if (fromDate && logTime < fromDate.getTime()) return false;
            if (toDate && logTime > toDate.getTime()) return false;
        }
        
        return true;
    });

    // --- After filtering, generate chart data ---
    const chartData = getChartData(filteredLogs);
    const pieChartData = getPieChartData(filteredLogs);

    // Pagination logic
    const totalCount = filteredLogs.length;
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const validCurrentPage = Math.max(1, Math.min(page, totalPages));

    const startIndex = (validCurrentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const logsForPage = filteredLogs.slice(startIndex, endIndex);

    return {
        logs: logsForPage,
        totalCount,
        totalPages,
        currentPage: validCurrentPage,
        hasMore: validCurrentPage < totalPages,
        chartData: chartData,
        pieChartData: pieChartData,
    }
}


// --- WORKER MESSAGE HANDLING ---

export type WorkerCommand = 
    | { type: 'LOAD_FILE', payload: { file: File } }
    | { type: 'FILTER_AND_PAGINATE', payload: { filters: FilterOptions, page: number, pageSize: number } };

export type WorkerResponse = 
    | { type: 'PARSE_SUCCESS', payload: { totalCount: number, fileName: string } }
    | { type: 'PARSE_ERROR', payload: { error: string } }
    | { type: 'FILTER_SUCCESS', payload: { 
        logs: LogEntry[], 
        totalCount: number, 
        totalPages: number, 
        currentPage: number, 
        hasMore: boolean,
        chartData: ChartDataPoint[],
        pieChartData: PieChartData,
      } 
    };


onmessage = async (event: MessageEvent<WorkerCommand>) => {
    const { type, payload } = event.data;

    if (type === 'LOAD_FILE') {
        try {
            const fileContent = await payload.file.text();
            currentFileName = payload.file.name;
            allLogs = parseLogFile(fileContent);
            filteredLogs = allLogs; // Initially, filtered is all
            const response: WorkerResponse = { type: 'PARSE_SUCCESS', payload: { totalCount: allLogs.length, fileName: currentFileName } };
            postMessage(response);
        } catch (e: any) {
            allLogs = [];
            filteredLogs = [];
            currentFileName = '';
            const response: WorkerResponse = { type: 'PARSE_ERROR', payload: { error: e.message } };
            postMessage(response);
        }
    } else if (type === 'FILTER_AND_PAGINATE') {
        const jobId = ++latestFilterJobId;
        
        const paginatedResult = filterAndPaginate(payload.filters, payload.page, payload.pageSize);
        
        if (jobId === latestFilterJobId) {
            const response: WorkerResponse = { type: 'FILTER_SUCCESS', payload: paginatedResult };
            postMessage(response);
        }
    }
};
