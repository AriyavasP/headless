import Link from "next/link";

type Props = { title: string; message: string; linkLabel: string; href: string };

export function EmptyState({ title, message, linkLabel, href }: Props) {
  return (
    <div className="mx-auto flex max-w-[1280px] flex-col items-center px-4 py-16 text-center lg:px-8">
      <h1 className="text-2xl font-semibold text-navy">{title}</h1>
      <p className="mt-3 text-muted">{message}</p>
      <Link href={href} className="mt-6 inline-flex min-h-11 items-center rounded-pill bg-navy px-6 font-bold text-white">
        {linkLabel}
      </Link>
    </div>
  );
}
