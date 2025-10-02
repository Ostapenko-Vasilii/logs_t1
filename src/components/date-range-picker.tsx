"use client"

import * as React from "react"
import { format, setHours, setMinutes, setSeconds, setMilliseconds } from "date-fns"
import { Calendar as CalendarIcon, X } from "lucide-react"
import { DateRange } from "react-day-picker"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Input } from "./ui/input"
import { Label } from "./ui/label"

interface DateRangePickerProps extends React.ComponentProps<"div"> {
    date: { from: Date | undefined; to: Date | undefined };
    onDateChange: (date: { from: Date | undefined; to: Date | undefined }) => void;
    disabled?: boolean;
}

const TimeInput = ({ date, onDateChange, label, disabled }: { date: Date, onDateChange: (newDate: Date) => void, label: string, disabled?: boolean }) => {
  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const [hours, minutes] = e.target.value.split(':').map(Number);
    if (!isNaN(hours) && !isNaN(minutes)) {
      const newDate = setSeconds(setMinutes(setHours(date, hours), minutes), 0);
      onDateChange(newDate);
    }
  };

  return (
    <div className="flex flex-col space-y-1">
       <Label htmlFor={`time-${label}`} className="text-xs">{label}</Label>
      <Input
        id={`time-${label}`}
        type="time"
        defaultValue={format(date, 'HH:mm')}
        onChange={handleTimeChange}
        className="w-full"
        disabled={disabled}
      />
    </div>
  );
};


export function DateRangePicker({
  className,
  date,
  onDateChange,
  disabled
}: DateRangePickerProps) {

  const handleDaySelect = (range: DateRange | undefined) => {
    let from = range?.from;
    let to = range?.to;

    // Preserve time if it exists on the current date
    if (from && date.from) {
      from = setMilliseconds(setSeconds(setMinutes(setHours(from, date.from.getHours()), date.from.getMinutes()), date.from.getSeconds()), date.from.getMilliseconds());
    }
    if (to && date.to) {
       to = setMilliseconds(setSeconds(setMinutes(setHours(to, date.to.getHours()), date.to.getMinutes()), date.to.getSeconds()), date.to.getMilliseconds());
    } else if (to) {
      // Set end of day for 'to' date if not set
       to = setMilliseconds(setSeconds(setMinutes(setHours(to, 23), 59), 59), 999);
    }
    
    onDateChange({ from, to });
  };
  
  const handleTimeFromChange = (newDate: Date) => {
    onDateChange({ from: newDate, to: date.to });
  }

  const handleTimeToChange = (newDate: Date) => {
     onDateChange({ from: date.from, to: newDate });
  }

  const clearDates = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onDateChange({ from: undefined, to: undefined });
  }

  const hasDate = date.from || date.to;

  return (
    <div className={cn("grid gap-2", className)}>
      <Popover>
        <div className="relative flex items-center">
            <PopoverTrigger asChild>
            <Button
                id="date"
                variant={"outline"}
                disabled={disabled}
                className={cn(
                "w-[300px] justify-start text-left font-normal",
                !hasDate && "text-muted-foreground"
                )}
            >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {date?.from ? (
                date.to ? (
                    <>
                    {format(date.from, "MMM d, HH:mm")} -{" "}
                    {format(date.to, "MMM d, HH:mm")}
                    </>
                ) : (
                    format(date.from, "MMM d, HH:mm")
                )
                ) : (
                <span>Pick a date range</span>
                )}
            </Button>
            </PopoverTrigger>
            {hasDate && (
                <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={clearDates} 
                    className="absolute right-1 h-7 w-7 text-muted-foreground hover:text-foreground"
                    aria-label="Clear date range"
                >
                    <X className="h-4 w-4"/>
                </Button>
            )}
        </div>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            initialFocus
            mode="range"
            defaultMonth={date?.from}
            selected={date}
            onSelect={handleDaySelect}
            numberOfMonths={2}
            disabled={disabled}
          />
          {(date.from || date.to) && (
             <div className="p-4 border-t flex gap-4">
                {date.from && <TimeInput date={date.from} onDateChange={handleTimeFromChange} label="From time" disabled={disabled} />}
                {date.to && <TimeInput date={date.to} onDateChange={handleTimeToChange} label="To time" disabled={disabled}/>}
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}
