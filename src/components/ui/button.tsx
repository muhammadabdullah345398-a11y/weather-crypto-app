import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
export const buttonVariants=cva("inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-xs font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300",{variants:{variant:{default:"bg-emerald-300 text-emerald-950 hover:bg-emerald-200",outline:"border border-slate-600 bg-transparent text-slate-200 hover:bg-slate-800",ghost:"text-slate-300 hover:bg-slate-800 hover:text-white"},size:{default:"h-9 px-3",sm:"h-8 px-2.5",icon:"size-9"}},defaultVariants:{variant:"default",size:"default"}});
export type ButtonProps=React.ComponentProps<"button">&VariantProps<typeof buttonVariants>&{asChild?:boolean};
export const Button=React.forwardRef<HTMLButtonElement,ButtonProps>(({className,variant,size,asChild=false,...props},ref)=>{const Component=asChild?Slot:"button";return <Component className={cn(buttonVariants({variant,size}),className)} ref={ref} {...props}/>;});
Button.displayName="Button";