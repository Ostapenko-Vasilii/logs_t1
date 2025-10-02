'use client';

import type { LogLevel } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Filter, X } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DateRangePicker } from './date-range-picker';
import { SearchInput } from './search-input';

const ALL_LOG_LEVELS: LogLevel[] = ['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'UNKNOWN'];

interface LogFiltersProps {
  searchTerm: string;
  onSearchTermChange: (term: string) => void;
  selectedLevels: LogLevel[];
  onSelectedLevelsChange: (levels: LogLevel[]) => void;
  dateRange: { from: Date | undefined; to: Date | undefined };
  onDateRangeChange: (range: { from: Date | undefined; to: Date | undefined }) => void;
  onResetFilters: () => void;
}

export default function LogFilters({
  searchTerm,
  onSearchTermChange,
  selectedLevels,
  onSelectedLevelsChange,
  dateRange,
  onDateRangeChange,
  onResetFilters,
}: LogFiltersProps) {
  
  const handleLevelChange = (level: LogLevel) => {
    onSelectedLevelsChange(
      selectedLevels.includes(level)
        ? selectedLevels.filter((l) => l !== level)
        : [...selectedLevels, level]
    );
  };

  const areFiltersActive = searchTerm || selectedLevels.length < ALL_LOG_LEVELS.length || dateRange.from || dateRange.to;

  return (
      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <SearchInput
              value={searchTerm}
              onSearchChange={onSearchTermChange}
              placeholder="Search logs..."
              className="flex-grow sm:flex-grow-0 sm:w-auto sm:min-w-48"
          />
          <DateRangePicker 
              date={dateRange}
              onDateChange={(range) => onDateRangeChange(range || { from: undefined, to: undefined })}
          />
          <DropdownMenu>
              <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="shrink-0">
                      <Filter className="mr-2 h-4 w-4" />
                      Level
                      {selectedLevels.length < ALL_LOG_LEVELS.length && (
                          <Badge variant="secondary" className="ml-2 rounded-sm px-1 font-normal">
                              {selectedLevels.length}
                          </Badge>
                      )}
                  </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Filter by level</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {ALL_LOG_LEVELS.map((level) => (
                  <DropdownMenuCheckboxItem
                      key={level}
                      checked={selectedLevels.includes(level)}
                      onCheckedChange={() => handleLevelChange(level)}
                  >
                      {level}
                  </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
          </DropdownMenu>
           {areFiltersActive && (
            <Button variant="ghost" onClick={onResetFilters} className="text-muted-foreground hover:text-foreground">
              <X className="mr-2 h-4 w-4" />
              Reset
            </Button>
          )}
      </div>
  );
}
