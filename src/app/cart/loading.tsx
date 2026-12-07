import { cartStrings } from "@/config/strings";

export default function CartLoading() {
  return (
    <div className="container-page py-8 lg:py-10">
      <h1 className="text-title font-semibold text-navy">{cartStrings.title}</h1>
      <p role="status" className="mt-6 text-muted">
        {cartStrings.loading}
      </p>
    </div>
  );
}
