"use client";

import { OTPInput, type OTPInputProps, REGEXP_ONLY_DIGITS } from "input-otp";
import { cn } from "@/lib/utils";
import { fontWeights } from "@/lib/font-weight";
import { useShape } from "@/lib/shape-context";
import { typeClass, useSizeContext } from "@/lib/size-context";

// ---------------------------------------------------------------------------
// A one-time code, one box per digit. Fluid ships no code field, so typing,
// pasting and autofill come from input-otp (https://input-otp.rodz.dev) and the
// boxes are drawn like Fluid's Input: hairline, hover fill, darker on focus.
// ---------------------------------------------------------------------------

type InputOTPProps = Omit<
  OTPInputProps,
  "render" | "children" | "containerClassName" | "maxLength"
> & {
  /** How many digits the code has. */
  length?: number;
};

export function InputOTP({ length = 6, ...props }: InputOTPProps) {
  const shape = useShape();
  const { size } = useSizeContext();
  const invalid = props["aria-invalid"] === true;

  return (
    <OTPInput
      data-slot="input-otp"
      autoComplete="one-time-code"
      inputMode="numeric"
      pattern={REGEXP_ONLY_DIGITS}
      // Codes are often copied as "123 456" or "123-456".
      pasteTransformer={(pasted) => pasted.replace(/\D/g, "")}
      containerClassName="w-full has-disabled:opacity-50"
      {...props}
      maxLength={length}
      render={({ slots, isHovering }) => (
        <div aria-hidden className="flex w-full gap-2">
          {slots.map((slot, index) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: a box is its position
              key={index}
              className={cn(
                "flex h-12 min-w-0 flex-1 items-center justify-center border border-border text-foreground tabular-nums",
                "transition-[background-color,border-color] duration-80",
                shape.input,
                typeClass("subtitle", size),
                isHovering && !slot.isActive && "bg-hover",
                invalid && "border-destructive/50",
                slot.isActive && "border-foreground/40",
              )}
              style={{ fontVariationSettings: fontWeights.semibold }}
            >
              {slot.char}
              {slot.hasFakeCaret && (
                <span className="otp-caret h-5 w-px bg-foreground" />
              )}
            </div>
          ))}
        </div>
      )}
    />
  );
}
