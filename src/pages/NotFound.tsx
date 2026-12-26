import { Link } from "react-router-dom";
import PageMeta from "@/components/common/PageMeta";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <PageMeta title="Page not found - Personal Finance Monitor" description="The requested page does not exist." />
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
        <p className="ed-meta">404</p>
        <h1 className="mt-3 text-3xl md:text-4xl">Page not found</h1>
        <p className="mt-3 max-w-sm text-sm text-muted-foreground">
          The page may have been moved or does not exist.
        </p>
        <Button asChild className="mt-8">
          <Link to="/">Back to dashboard</Link>
        </Button>
      </div>
    </>
  );
}
