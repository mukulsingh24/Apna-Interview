import Link from "next/link";
export default function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href}>
      <svg
        aria-hidden
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        width="40"
        height="40"
      >
        <path
          fill="#2854f5"
          d="M14 2h20a12 12 0 0 1 12 12v16a12 12 0 0 1-12 12H23l-11 5v-5A12 12 0 0 1 2 30V14A12 12 0 0 1 14 2Z"
        />
        <path d="m11 32 10-21h6l10 21h-7l-6-14-6 14z" fill="white" />
        <circle cx="24" cy="30" r="3" fill="#baff79" />
      </svg>
      Apna Interview
    </Link>
  );
}
