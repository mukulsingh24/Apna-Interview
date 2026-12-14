"use client";
import { FaEye, FaEyeSlash } from "react-icons/fa";
type PasswordInputProps = {
  placeholder: string;
  autoComplete?: "new-password" | "current-password";
  value: string;
  onChange: (value: string) => void;
  showPassword: boolean;
  setShowPassword: (show: boolean) => void;
};
export default function PasswordInput({
  placeholder,
  autoComplete = "new-password",
  value,
  onChange,
  showPassword,
  setShowPassword,
}: PasswordInputProps) {
  return (
    <div className="relative mb-4">
      <input
        type={showPassword ? "text" : "password"}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full border border-gray-300 rounded-lg py-3.5 pl-4 pr-14 outline-none focus:ring-2 focus:ring-blue-400 text-black"
      />
      <button
        type="button"
        aria-label={showPassword ? "Hide password" : "Show password"}
        onClick={() => setShowPassword(!showPassword)}
        className="absolute inset-y-0 right-4 flex items-center text-ink-soft hover:text-primary-dark"
      >
        {showPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
      </button>
    </div>
  );
}
