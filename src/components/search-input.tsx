"use client";

import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SearchInputProps {
    value: string;
    onSearchChange: (value: string) => void;
    placeholder?: string;
    className?: string;
}

export function SearchInput({ 
    value: externalValue, 
    onSearchChange, 
    placeholder, 
    className
}: SearchInputProps) {
    const [internalValue, setInternalValue] = useState(externalValue);
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (timeoutRef.current) {
            clearTimeout(timeoutRef.current);
        }

        timeoutRef.current = setTimeout(() => {
            if (internalValue !== externalValue) {
                onSearchChange(internalValue);
            }
        }, 300);

        return () => {
            if (timeoutRef.current) {
                clearTimeout(timeoutRef.current);
            }
        };
    }, [internalValue, onSearchChange, externalValue]);

    useEffect(() => {
        // Sync if the external value changes from the outside (e.g. reset button)
        if (externalValue !== internalValue) {
            setInternalValue(externalValue);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [externalValue]);


    return (
        <div className={cn("relative", className)}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
                type="search"
                placeholder={placeholder}
                className="pl-10 w-full"
                value={internalValue}
                onChange={(e) => setInternalValue(e.target.value)}
            />
        </div>
    );
}
