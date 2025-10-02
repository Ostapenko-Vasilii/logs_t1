'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import type { ChartDataPoint, LogEntry, LogLevel, PieChartData } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Loader2, FileUp, TerminalSquare } from 'lucide-react';
import LogViewer from '@/components/log-viewer';
import LogFilters from '@/components/log-filters';
import type { WorkerCommand, WorkerResponse } from '@/lib/log-processor.worker';

const PAGE_SIZE = 50;
const ALL_LOG_LEVELS: LogLevel[] = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'UNKNOWN'];

export default function Home() {
  const [paginatedLogs, setPaginatedLogs] = useState<LogEntry[]>([]);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [pieChartData, setPieChartData] = useState<PieChartData>({ TRACE: [], DEBUG: [], INFO: [], WARN: [], ERROR: [], UNKNOWN: [] });

  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  
  const [fileName, setFileName] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  
  const [isParsing, setIsParsing] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  
  const [selectedLevels, setSelectedLevels] = useState<LogLevel[]>(ALL_LOG_LEVELS);
  const [dateRange, setDateRange] = useState<{ from: Date | undefined, to: Date | undefined }>({ from: undefined, to: undefined });
  const [activeTab, setActiveTab] = useState('logs');
  
  const { toast } = useToast();
  const workerRef = useRef<Worker>();
  const isFileLoaded = useRef(false);
  const lastSearchTerm = useRef('');

  const filterAndPaginateLogs = useCallback(({ page, term, levels, range }: { page: number, term: string, levels: LogLevel[], range: {from: Date | undefined, to: Date | undefined} }) => {
      if (!isFileLoaded.current || !workerRef.current) return;
      
      setIsFiltering(true);
      
      const isIncremental = term.startsWith(lastSearchTerm.current) && lastSearchTerm.current !== '';

      const command: WorkerCommand = {
        type: 'FILTER_AND_PAGINATE',
        payload: {
          filters: {
            searchTerm: term,
            levels: levels,
            dateRange: {
              from: range.from?.toISOString(),
              to: range.to?.toISOString(),
            },
            isIncremental,
          },
          page,
          pageSize: PAGE_SIZE,
        }
      };
      workerRef.current.postMessage(command);
      lastSearchTerm.current = term;

  }, []);

  useEffect(() => {
    workerRef.current = new Worker(new URL('../lib/log-processor.worker.ts', import.meta.url));
    
    workerRef.current.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const { type, payload } = event.data;
      
      if (type === 'PARSE_SUCCESS') {
        isFileLoaded.current = true;
        setIsParsing(false);
        setFileName(payload.fileName);
        toast({
          title: "Log file loaded and parsed",
          description: `Found ${payload.totalCount} entries in ${payload.fileName}.`,
        });
        filterAndPaginateLogs({ page: 1, term: '', levels: ALL_LOG_LEVELS, range: {from: undefined, to: undefined} });
      } else if (type === 'PARSE_ERROR') {
        setIsParsing(false);
        setFileName('');
        isFileLoaded.current = false;
        toast({
          variant: "destructive",
          title: "Error parsing file",
          description: payload.error,
        });
      } else if (type === 'FILTER_SUCCESS') {
        const logsWithDates = payload.logs.map(log => ({...log, timestamp: new Date(log.timestamp)}));
        
        setPaginatedLogs(logsWithDates);
        setChartData(payload.chartData);
        setPieChartData(payload.pieChartData);

        setTotalCount(payload.totalCount);
        setTotalPages(payload.totalPages);
        setCurrentPage(payload.currentPage);
        setIsFiltering(false);
      }
    };

    return () => {
      workerRef.current?.terminate();
    }
  }, [toast, filterAndPaginateLogs]);

  useEffect(() => {
    if (isFileLoaded.current) {
      filterAndPaginateLogs({ page: 1, term: debouncedSearchTerm, levels: selectedLevels, range: dateRange });
    }
  }, [debouncedSearchTerm, selectedLevels, dateRange, filterAndPaginateLogs]);


  const resetFilters = useCallback(() => {
    setDebouncedSearchTerm('');
    setSelectedLevels(ALL_LOG_LEVELS);
    setDateRange({ from: undefined, to: undefined });
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setIsParsing(true);
      setPaginatedLogs([]);
      setChartData([]);
      setPieChartData({ TRACE: [], DEBUG: [], INFO: [], WARN: [], ERROR: [], UNKNOWN: [] });
      setTotalCount(0);
      setTotalPages(0);
      setCurrentPage(1);
      setFileName('Loading...');
      isFileLoaded.current = false;
      setActiveTab('logs');
      
      resetFilters();
      
      if (workerRef.current) {
        const command: WorkerCommand = { type: 'LOAD_FILE', payload: { file } };
        workerRef.current.postMessage(command);
      }
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      filterAndPaginateLogs({ page: newPage, term: debouncedSearchTerm, levels: selectedLevels, range: dateRange });
    }
  };
  
  const handleSearchTermChange = (term: string) => {
    // Reset page to 1 when search term changes
    setCurrentPage(1);
    setDebouncedSearchTerm(term);
  }

  const hasContent = isFileLoaded.current;
  const isLoading = isParsing;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-10 border-b bg-card/80 backdrop-blur-sm">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3">
            <TerminalSquare className="h-8 w-8 text-primary" />
            <h1 className="text-2xl font-bold font-headline tracking-tight">
              Terraform <span className="text-primary">Insights</span>
            </h1>
          </div>
        </div>
      </header>
      <main className="container mx-auto p-4 md:p-6 lg:p-8 flex-grow">
        <Card className="mx-auto max-w-4xl shadow-md">
          <CardHeader>
            <CardTitle>Upload Terraform Log File</CardTitle>
            <CardDescription>Select a JSON-formatted Terraform log file to begin analysis.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid w-full items-center gap-4">
              <div className="flex flex-col space-y-1.5">
                <Label htmlFor="log-file-input">Log File</Label>
                <div className="flex items-center gap-2">
                  <Input id="log-file-input" type="file" accept=".json,.log" onChange={handleFileChange} disabled={isLoading} className="hidden" />
                  <Button variant="outline" onClick={() => document.getElementById('log-file-input')?.click()} disabled={isLoading} className="w-full justify-start text-left font-normal text-muted-foreground">
                    <FileUp className="mr-2 h-4 w-4" />
                    {fileName || 'Choose a file...'}
                  </Button>
                </div>
                {fileName && fileName !== 'Loading...' && !isLoading && <p className="text-sm text-muted-foreground">Loaded: {fileName}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {isLoading && (
          <div className="mt-8 flex flex-col items-center justify-center gap-4 text-center">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="text-lg font-medium">Processing logs...</p>
            <p className="text-muted-foreground">This may take a moment for large files.</p>
          </div>
        )}
        
        {hasContent && !isLoading && (
          <div className="mt-8">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
                <LogFilters
                    searchTerm={debouncedSearchTerm}
                    onSearchTermChange={handleSearchTermChange}
                    selectedLevels={selectedLevels}
                    onSelectedLevelsChange={setSelectedLevels}
                    dateRange={dateRange}
                    onDateRangeChange={setDateRange}
                    onResetFilters={resetFilters}
                />
                <div className="text-sm text-muted-foreground w-full sm:w-auto text-left sm:text-right shrink-0">
                    {isFiltering ? 'Filtering...' : `${totalCount.toLocaleString()} results`}
                </div>
            </div>
              <LogViewer
                logs={paginatedLogs}
                chartData={chartData}
                pieChartData={pieChartData}
                totalCount={totalCount}
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                isLoading={isFiltering}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                onDateRangeChange={setDateRange}
                onSearchTermChange={handleSearchTermChange}
              />
          </div>
        )}

      </main>
      <footer className="border-t py-6 mt-8">
          <div className="container mx-auto px-4 md:px-6 text-center text-sm text-muted-foreground">
            <p>&copy; {new Date().getFullYear()} Terraform Insights. Created to simplify log analysis.</p>
          </div>
      </footer>
    </div>
  );
}
