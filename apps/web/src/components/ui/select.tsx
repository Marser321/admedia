"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type SelectContextValue = {
  contentId: string;
  open: boolean;
  value?: string;
  setOpen: (open: boolean) => void;
  onValueChange?: (value: string) => void;
};

const SelectContext = React.createContext<SelectContextValue | null>(null);

function useSelectContext() {
  const context = React.useContext(SelectContext);
  if (!context) {
    throw new Error("Select components must be used inside Select");
  }
  return context;
}

export function Select({
  value,
  onValueChange,
  children,
}: {
  value?: string;
  onValueChange?: (value: string) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const contentId = React.useId();

  return (
    <SelectContext.Provider value={{ contentId, open, value, setOpen, onValueChange }}>
      <div className="relative inline-flex">{children}</div>
    </SelectContext.Provider>
  );
}

export const SelectTrigger = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ className, children, onClick, onKeyDown, ...props }, ref) => {
    const { contentId, open, setOpen } = useSelectContext();

    return (
      <button
        ref={ref}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={contentId}
        className={cn(
          "inline-flex items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-sm shadow-sm transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
          className,
        )}
        onClick={(event) => {
          setOpen(!open);
          onClick?.(event);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          onKeyDown?.(event);
        }}
        {...props}
      >
        {children}
        <ChevronDown className="h-4 w-4 opacity-60" aria-hidden="true" />
      </button>
    );
  },
);
SelectTrigger.displayName = "SelectTrigger";

export function SelectValue({ placeholder }: { placeholder?: string }) {
  const { value } = useSelectContext();
  return <span>{value || placeholder}</span>;
}

export function SelectContent({ children }: { children: React.ReactNode }) {
  const { contentId, open } = useSelectContext();
  if (!open) return null;

  return (
    <div id={contentId} role="listbox" className="absolute right-0 top-full z-50 mt-1 min-w-full rounded-lg border border-border bg-popover p-1 shadow-md">
      {children}
    </div>
  );
}

export function SelectItem({ value, children }: { value: string; children: React.ReactNode }) {
  const { value: currentValue, onValueChange, setOpen } = useSelectContext();

  return (
    <button
      type="button"
      role="option"
      aria-selected={currentValue === value}
      className="block w-full rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      onClick={() => {
        onValueChange?.(value);
        setOpen(false);
      }}
    >
      {children}
    </button>
  );
}
