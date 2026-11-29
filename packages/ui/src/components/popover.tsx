"use client";

// Selective coss adaptation; pinned source and MIT notice: ../../THIRD_PARTY_NOTICES.md.
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "@selfx/ui/lib/utils";
import { useAdminUiScope } from "../theme/admin-ui-scope";

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export const PopoverTitle = PopoverPrimitive.Title;
export const PopoverDescription = PopoverPrimitive.Description;

export function PopoverPopup({
  className,
  children,
  align = "end",
  sideOffset = 8,
  anchor,
  ...props
}: PopoverPrimitive.Popup.Props & {
  align?: PopoverPrimitive.Positioner.Props["align"];
  sideOffset?: number;
  anchor?: PopoverPrimitive.Positioner.Props["anchor"];
}) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        align={align}
        anchor={anchor}
        sideOffset={sideOffset}
        collisionPadding={12}
        className="isolate z-50 outline-none"
      >
        <PopoverPrimitive.Popup
          data-slot="popover-popup"
          data-selfx-admin-ui={useAdminUiScope()}
          className={cn(
            "max-h-(--available-height) max-w-(--available-width) overflow-y-auto rounded-xl border bg-popover text-popover-foreground shadow-xl outline-none",
            className,
          )}
          {...props}
        >
          {children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}
