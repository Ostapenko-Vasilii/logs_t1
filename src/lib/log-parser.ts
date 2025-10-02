import type { LogEntry, LogLevel, PaginatedLogEntries } from '@/lib/types';

const getLogLevel = (levelStr: string | undefined): LogLevel => {
  if (!levelStr) return 'UNKNOWN';
  const upperLevel = levelStr.toUpperCase();
  if (['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR'].includes(upperLevel)) {
    return upperLevel as LogLevel;
  }
  // Heuristics for non-standard level values
  if (levelStr.toLowerCase().includes('error')) return 'ERROR';
  if (levelStr.toLowerCase().includes('warn')) return 'WARN';
  if (levelStr.toLowerCase().includes('info')) return 'INFO';
  if (levelStr.toLowerCase().includes('debug')) return 'DEBUG';
  if (levelStr.toLowerCase().includes('trace')) return 'TRACE';
  return 'UNKNOWN';
};

export const parseLogFile = (fileContent: string): LogEntry[] => {
  const lines = fileContent.split('\n').filter(line => line.trim() !== '');
  let logId = 0;
  let inPlanSection = false;
  let inApplySection = false;

  const logs: LogEntry[] = [];

  for (const line of lines) {
    try {
      const data = JSON.parse(line);
      const message: string = data['@message'] || data.message || '';

      // Section detection
      if (message.includes('terraform plan')) inPlanSection = true;
      if (message.includes('terraform apply')) {
        inPlanSection = false; // Apply starts, plan must have ended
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
      // Create a dummy log entry for unparsable lines to not lose context.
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
