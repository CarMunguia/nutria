import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
};

const variants = {
  primary:
    "bg-[#1E4D3B] text-white hover:bg-[#163c2e] disabled:cursor-not-allowed disabled:opacity-60",
  secondary:
    "border border-[#1E4D3B]/20 text-[#1E4D3B] hover:bg-white disabled:opacity-60",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`rounded-full px-6 py-3.5 font-bold transition ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
