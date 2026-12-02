import Link from "next/link";

type Props = { title: string; message: string; linkLabel: string; href: string };

export function EmptyState({ title, message, linkLabel, href }: Props) {
  return (
    <div className="container-page flex flex-col items-center py-16 text-center">
      <h1 className="text-title font-semibold text-navy">{title}</h1>
      <p className="mt-3 text-muted">{message}</p>
      <Link href={href} className="mt-6 inline-flex min-h-[50px] items-center justify-center rounded-pill bg-navy px-5 text-base font-semibold text-white">
        {linkLabel}
      </Link>
    </div>
  );
}
