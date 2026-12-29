import Image from "next/image";
import Link from "next/link";

export default function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="brand" href={href}>
      <Image src="/icon.svg" width={38} height={38} unoptimized alt="" />
      Apna Interview
    </Link>
  );
}
