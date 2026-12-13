import Link from "next/link";
import { FiActivity } from "react-icons/fi";

export default function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href}>
      <span>
        <FiActivity size={23} />
      </span>
      Apna Interview
    </Link>
  );
}
