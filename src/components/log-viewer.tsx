'use client';

import { useMemo } from 'react';
import type { LogEntry, LogLevel, ChartDataPoint, PieChartData, PieSlice } from '@/lib/types';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format } from 'date-fns';
import { GanttChartSquare, List, Loader2, ChevronLeft, ChevronRight, Info, SearchX, AreaChart as AreaChartIcon, PieChart as PieChartIcon, AlertTriangle, ChevronDown } from 'lucide-react';
import { 
    ResponsiveContainer, 
    BarChart, Bar, 
    AreaChart, Area,
    PieChart, Pie, Cell,
    XAxis, YAxis, Tooltip, CartesianGrid, Legend 
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import JsonViewer from './json-viewer';
import { cn } from '@/lib/utils';

interface LogViewerProps {
  logs: LogEntry[];
  chartData: ChartDataPoint[];
  pieChartData: PieChartData;
  totalCount: number;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isLoading: boolean;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onDateRangeChange: (range: { from: Date | undefined; to: Date | undefined }) => void;
  onSearchTermChange: (term: string) => void;
}

const LogLevelBadge = ({ level }: { level: LogEntry['level'] }) => {
  const levelStyles = {
    INFO: 'bg-blue-500/10 border-blue-500/20 text-blue-600 dark:text-blue-400',
    WARN: 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400',
    ERROR: 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400',
    TRACE: 'bg-gray-500/10 border-gray-500/20 text-gray-500 dark:text-gray-400',
    DEBUG: 'bg-purple-500/10 border-purple-500/20 text-purple-600 dark:text-purple-400',
    UNKNOWN: 'bg-gray-500/10 border-gray-500/20 text-gray-500 dark:text-gray-400',
  };
  return (
    <Badge variant="outline" className={`w-16 flex-shrink-0 justify-center font-semibold ${levelStyles[level]}`}>
      {level}
    </Badge>
  );
};

const StructuredLogView = ({ log }: { log: LogEntry }) => {
    const data = [
      { key: '@level', value: log.raw['@level'] },
      { key: '@message', value: log.raw['@message'] },
      { key: '@timestamp', value: log.raw['@timestamp'] },
      { key: 'tf_req_id', value: log.tf_req_id },
      { key: 'tf_resource_type', value: log.tf_resource_type },
    ].filter(item => item.value);

    return (
        <div className="font-code text-xs space-y-1">
            {data.map(item => (
                <div key={item.key} className="flex items-start">
                    <span className="font-semibold text-muted-foreground w-32 flex-shrink-0">{item.key}:</span>
                    <span className="break-all">{JSON.stringify(item.value)}</span>
                </div>
            ))}
        </div>
    );
}

const LogList = ({ logs, isLoading, totalCount }: { logs: LogEntry[], isLoading: boolean, totalCount: number }) => {
    if (totalCount === 0 && !isLoading) {
        return (
            <Card className="mt-4 shadow-md h-[60vh]">
                <CardContent className="flex flex-col items-center justify-center gap-4 p-8 text-center h-full">
                  <SearchX className="h-16 w-16 text-muted-foreground" />
                  <h3 className="text-xl font-semibold">No Logs Found</h3>
                  <p className="text-muted-foreground">
                    No log entries match your search criteria. <br /> Please try a different search term or adjust filters.
                  </p>
                </CardContent>
              </Card>
        )
    }
    
    return (
        <div className="space-y-1 relative">
             {isLoading && (
                <div className="absolute inset-0 bg-background/50 flex items-center justify-center z-10 rounded-lg">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
            )}
            <Accordion type="multiple" className="w-full">
                {logs.map((log) => (
                    <AccordionItem 
                        key={log.id} 
                        value={log.id} 
                        className="border-b-0"
                    >
                        <Card className={cn("shadow-none border rounded-lg overflow-hidden", log.isError && "bg-destructive/10 border-destructive/30")}>
                        <AccordionTrigger className="relative w-full text-left hover:bg-secondary/50 px-2 py-2 text-sm data-[state=open]:bg-secondary/50 data-[state=open]:rounded-b-none group">
                           <div className="flex items-center gap-4 w-full">
                                <span className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                                    {format(new Date(log.timestamp), 'HH:mm:ss.SSS')}
                                </span>
                                <LogLevelBadge level={log.level} />
                                <p className="truncate text-left flex-grow min-w-0">{log.message}</p>
                                {log.section && <Badge variant="secondary">{log.section}</Badge>}
                           </div>
                           <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                        </AccordionTrigger>
                        <AccordionContent className="p-4 bg-card rounded-b-lg border-t">
                            <div className="space-y-4">
                                {log.isError && log.errorReason && (
                                  <div className="flex items-center gap-2 text-destructive font-medium p-2 bg-destructive/10 rounded-md">
                                    <AlertTriangle className="h-4 w-4"/>
                                    <p>Parsing Error: {log.errorReason}</p>
                                  </div>
                                )}
                                {!log.isError && (
                                  <div>
                                      <h5 className="font-semibold text-sm mb-2 flex items-center gap-2"><Info className="w-4 h-4"/>Details</h5>
                                      <StructuredLogView log={log} />
                                  </div>
                                )}
                                {log.tf_http_req_body && (
                                    <div>
                                        <h5 className="font-semibold text-sm mb-2">HTTP Request Body</h5>
                                        <JsonViewer jsonString={log.tf_http_req_body} />
                                    </div>
                                )}
                                {log.tf_http_res_body && (
                                    <div>
                                        <h5 className="font-semibold text-sm mb-2">HTTP Response Body</h5>
                                        <JsonViewer jsonString={log.tf_http_res_body} />
                                    </div>
                                )}
                                <div>
                                    <h5 className="font-semibold text-sm mb-2">Raw Log</h5>
                                    <JsonViewer jsonString={JSON.stringify(log.raw)} />
                                </div>
                            </div>
                        </AccordionContent>
                        </Card>
                    </AccordionItem>
                ))}
            </Accordion>
        </div>
    );
}

const CustomTimelineTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="rounded-lg border bg-background p-3 shadow-sm text-sm">
          <p className="font-bold mb-2 break-all">{data.name}</p>
          <p><span className="text-muted-foreground">Start:</span> {data.offset}ms</p>
          <p><span className="text-muted-foreground">Duration:</span> <span className="text-primary font-semibold">{data.duration}ms</span></p>
        </div>
      );
    }
    return null;
  };

const TimelineView = ({ logs }: { logs: LogEntry[] }) => {
    const timelineData = useMemo(() => {
        const reqs: { [key: string]: { start: Date; end: Date; name: string } } = {};
        
        const relevantLogs = logs.filter(log => log.tf_req_id && !log.isError);
        if (relevantLogs.length === 0) return [];

        const firstLogTime = relevantLogs.reduce((min, log) => {
            const time = new Date(log.timestamp).getTime();
            return time < min ? time : min;
        }, new Date(relevantLogs[0].timestamp).getTime());

        relevantLogs.forEach(log => {
            if (log.tf_req_id) {
                const timestamp = new Date(log.timestamp);
                if (!reqs[log.tf_req_id]) {
                    reqs[log.tf_req_id] = {
                        start: timestamp,
                        end: timestamp,
                        name: log.tf_resource_type || log.tf_req_id,
                    };
                } else {
                    if (timestamp < reqs[log.tf_req_id].start) reqs[log.tf_req_id].start = timestamp;
                    if (timestamp > reqs[log.tf_req_id].end) reqs[log.tf_req_id].end = timestamp;
                    if (reqs[log.tf_req_id].name === log.tf_req_id && log.tf_resource_type) {
                        reqs[log.tf_req_id].name = log.tf_resource_type;
                    }
                }
            }
        });

        return Object.values(reqs).map(req => ({
            name: req.name,
            offset: req.start.getTime() - firstLogTime,
            duration: Math.max(req.end.getTime() - req.start.getTime(), 20), // min duration for visibility
        })).sort((a, b) => a.offset - b.offset);
    }, [logs]);

    if (timelineData.length === 0) {
        return (
            <Card className="h-full">
                <CardContent className="flex flex-col items-center justify-center h-full p-8 text-center">
                    <GanttChartSquare className="w-16 h-16 text-muted-foreground mb-4" />
                    <h3 className="text-xl font-semibold">No Timeline Data</h3>
                    <p className="text-muted-foreground">No logs with 'tf_req_id' were found to build a timeline.</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Request Timeline</CardTitle>
                <CardDescription>Chronological visualization of Terraform provider requests. (Based on currently visible logs)</CardDescription>
            </CardHeader>
            <CardContent>
                <ResponsiveContainer width="100%" height={Math.min(timelineData.length * 40 + 80, 800)}>
                    <BarChart data={timelineData} layout="vertical" margin={{ top: 5, right: 30, left: 50, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" unit="ms" domain={['dataMin', 'dataMax']} label={{ value: 'Time since first log (ms)', position: 'insideBottom', offset: -10 }}/>
                        <YAxis type="category" dataKey="name" width={200} tick={{fontSize: 12}} interval={0} />
                        <Tooltip content={<CustomTimelineTooltip />} cursor={{ fill: 'hsl(var(--accent) / 0.1)' }}/>
                        <Bar dataKey="offset" stackId="a" fill="transparent" stroke="transparent" />
                        <Bar dataKey="duration" stackId="a" fill="hsl(var(--primary))" barSize={20} />
                    </BarChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
}

const levelColors: Record<LogLevel, string> = {
    ERROR: 'hsl(var(--destructive))',
    WARN: 'hsl(var(--chart-2))',
    INFO: 'hsl(var(--chart-1))',
    DEBUG: 'hsl(var(--chart-4))',
    TRACE: 'hsl(var(--chart-5))',
    UNKNOWN: 'hsl(var(--muted-foreground))',
};

const pieColors = [
    'hsl(var(--chart-1))',
    'hsl(var(--chart-2))',
    'hsl(var(--chart-3))',
    'hsl(var(--chart-4))',
    'hsl(var(--chart-5))',
    'hsl(var(--muted))',
];

const PieChartTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const {name, value} = payload[0];
      return (
        <div className="rounded-lg border bg-background p-3 shadow-sm text-sm max-w-sm">
          <p className="font-bold mb-1">Count: {value.toLocaleString()}</p>
          <p className="text-muted-foreground break-all">{name}</p>
        </div>
      );
    }
    return null;
  };

const CustomPieLegend = ({ payload }: any) => {
    return (
        <div className="text-xs space-y-2">
            {payload.map((entry: any, index: number) => {
                const { value, color } = entry;
                // 'value' from payload is the name/message, entry.payload.payload.value is the count
                const count = entry.payload.payload.value; 
                return (
                    <div key={`legend-${index}`} className="flex items-center justify-start gap-2">
                        <span style={{ backgroundColor: color }} className="inline-block w-2.5 h-2.5 rounded-full shrink-0" />
                        <span className="text-muted-foreground w-12 text-right shrink-0 font-medium">{count.toLocaleString()}</span>
                        <span className="break-all text-left" title={value}>{value}</span>
                    </div>
                );
            })}
        </div>
    );
};


const LogLevelPieCharts = ({ pieChartData, onSearchTermChange, onTabChange }: { pieChartData: PieChartData; onSearchTermChange: (term: string) => void; onTabChange: (tab: string) => void; }) => {
    const levelsWithData = Object.keys(pieChartData).filter(level => pieChartData[level as LogLevel].length > 0) as LogLevel[];

    if (levelsWithData.length === 0) return null;

    const handlePieClick = (slice: PieSlice) => {
        if (slice && slice.name && slice.name !== 'Other') {
            onSearchTermChange(`"${slice.name}"`);
            onTabChange('logs');
        }
    }
    
    return (
        <div className="mt-8">
            <h3 className="text-2xl font-semibold tracking-tight mb-4">Log Message Distributions</h3>
            <div className="grid grid-cols-1 gap-6">
                {levelsWithData.map(level => (
                    <Card key={level}>
                        <CardHeader className="items-center pb-2">
                            <CardTitle>
                                <LogLevelBadge level={level} /> 
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                              <ResponsiveContainer width="100%" height={250}>
                                  <PieChart>
                                      <Pie
                                          data={pieChartData[level]}
                                          dataKey="value"
                                          nameKey="name"
                                          cx="50%"
                                          cy="50%"
                                          outerRadius={80}
                                          labelLine={false}
                                          label={false}
                                          onClick={(data) => handlePieClick(data)}
                                          className="cursor-pointer"
                                      >
                                          {pieChartData[level].map((entry, index) => (
                                              <Cell key={`cell-${index}`} fill={pieColors[index % pieColors.length]} />
                                          ))}
                                      </Pie>
                                      <Tooltip content={<PieChartTooltip />} />
                                  </PieChart>
                              </ResponsiveContainer>
                              <div className="text-xs space-y-2 pr-4">
                                {pieChartData[level].map((entry, index) => (
                                    <div key={`legend-${index}`} className="flex items-center justify-start gap-2">
                                        <span style={{ backgroundColor: pieColors[index % pieColors.length] }} className="inline-block w-2.5 h-2.5 rounded-full shrink-0" />
                                        <span className="text-muted-foreground w-12 text-right shrink-0 font-medium">{entry.value.toLocaleString()}</span>
                                        <span className="break-all text-left" title={entry.name}>{entry.name}</span>
                                    </div>
                                ))}
                              </div>
                          </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}

const DiagramsView = ({ chartData, pieChartData, onDateRangeChange, onTabChange, onSearchTermChange }: { 
    chartData: ChartDataPoint[],
    pieChartData: PieChartData,
    onDateRangeChange: (range: { from: Date | undefined; to: Date | undefined }) => void,
    onTabChange: (tab: string) => void,
    onSearchTermChange: (term: string) => void;
}) => {
    const activeLevels = useMemo(() => {
        const levels = new Set<LogLevel>();
        chartData.forEach(dataPoint => {
            Object.keys(dataPoint).forEach(key => {
                if(key !== 'name' && key !== 'timestamp' && key !== 'endTimestamp') {
                    levels.add(key as LogLevel);
                }
            })
        });
        return Array.from(levels);
    }, [chartData]);

    const handleChartClick = (data: any) => {
        if (data && data.activePayload && data.activePayload.length > 0) {
            const payload = data.activePayload[0].payload;
            const from = new Date(payload.timestamp);
            const to = new Date(payload.endTimestamp);

            onDateRangeChange({ from, to });
            onTabChange('logs');
        }
    };


    if (chartData.length === 0) {
        return (
             <Card className="h-[60vh]">
                <CardContent className="flex flex-col items-center justify-center h-full p-8 text-center">
                    <AreaChartIcon className="w-16 h-16 text-muted-foreground mb-4" />
                    <h3 className="text-xl font-semibold">No Data for Diagrams</h3>
                    <p className="text-muted-foreground">Your current filter selection resulted in no logs. <br/> Adjust your filters to see a diagram.</p>
                </CardContent>
            </Card>
        )
    }
    
    return (
        <ScrollArea className="h-[75vh]">
            <Card>
                <CardHeader>
                    <CardTitle>Log Levels Over Time</CardTitle>
                    <CardDescription>Distribution of log levels based on your current filters. Click to focus on a time range.</CardDescription>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                        <AreaChart 
                            data={chartData} 
                            onClick={handleChartClick} 
                            margin={{ top: 10, right: 30, left: 20, bottom: 0 }}
                            className="cursor-pointer"
                        >
                             <defs>
                                {activeLevels.map(level => (
                                <linearGradient key={level} id={`color${level}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={levelColors[level]} stopOpacity={0.8}/>
                                    <stop offset="95%" stopColor={levelColors[level]} stopOpacity={0}/>
                                </linearGradient>
                                ))}
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
                            <YAxis allowDecimals={false} />
                            <Tooltip
                                cursor={{ fill: 'hsl(var(--accent) / 0.1)' }}
                                contentStyle={{
                                    background: "hsl(var(--background))",
                                    border: "1px solid hsl(var(--border))",
                                    borderRadius: "var(--radius)",
                                }}
                            />
                            <Legend />
                            {activeLevels.map(level => (
                                <Area
                                    key={level}
                                    type="monotone"
                                    dataKey={level}
                                    stroke={levelColors[level]}
                                    fillOpacity={1}
                                    fill={`url(#color${level})`}
                                    name={level}
                                    stackId="1"
                                />
                            ))}
                        </AreaChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>
            <LogLevelPieCharts pieChartData={pieChartData} onSearchTermChange={onSearchTermChange} onTabChange={onTabChange} />
        </ScrollArea>
    )
}

const PaginationControls = ({ currentPage, totalPages, onPageChange, isLoading }: { currentPage: number, totalPages: number, onPageChange: (page: number) => void, isLoading: boolean }) => {
    if (totalPages <= 1) return null;

    return (
        <div className="flex items-center justify-end gap-2 mt-4">
            <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(currentPage - 1)}
                disabled={currentPage <= 1 || isLoading}
            >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
            </Button>
            <span className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
            </span>
            <Button
                variant="outline"
                size="sm"
                onClick={() => onPageChange(currentPage + 1)}
                disabled={currentPage >= totalPages || isLoading}
            >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
        </div>
    );
};

export default function LogViewer({ 
    logs, 
    chartData,
    pieChartData,
    totalCount,
    currentPage,
    totalPages,
    onPageChange,
    isLoading,
    activeTab,
    onTabChange,
    onDateRangeChange,
    onSearchTermChange,
}: LogViewerProps) {
  return (
    <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
        <TabsList>
          <TabsTrigger value="logs"><List className="mr-2 h-4 w-4"/>Logs</TabsTrigger>
          <TabsTrigger value="timeline"><GanttChartSquare className="mr-2 h-4 w-4"/>Timeline</TabsTrigger>
          <TabsTrigger value="diagrams"><PieChartIcon className="mr-2 h-4 w-4"/>Diagrams</TabsTrigger>
        </TabsList>
      <TabsContent value="logs">
          <>
            <ScrollArea className="h-[60vh] relative">
                 <LogList logs={logs} isLoading={isLoading} totalCount={totalCount} />
            </ScrollArea>
            <PaginationControls
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={onPageChange}
                isLoading={isLoading}
            />
          </>
      </TabsContent>
      <TabsContent value="timeline">
        <TimelineView logs={logs} />
      </TabsContent>
      <TabsContent value="diagrams">
        <DiagramsView 
            chartData={chartData} 
            pieChartData={pieChartData}
            onDateRangeChange={onDateRangeChange} 
            onTabChange={onTabChange} 
            onSearchTermChange={onSearchTermChange}
        />
      </TabsContent>
    </Tabs>
  );
}
