import { EmptyState } from "@/components/catalogue/EmptyState";
import { strings } from "@/config/strings";

export default function NotFound() {
  return (
    <div className="min-h-[60vh]">
      <EmptyState title={strings.notFoundHeading} message={strings.notFoundMessage} linkLabel={strings.allProducts} href="/products/" />
    </div>
  );
}
