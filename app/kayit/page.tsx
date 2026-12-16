import { AuthPage } from "@/app/ui/auth-page";
import type { PageQuery } from "@/app/ui/portal";

export const instant = false;

export default function Page({ searchParams }: { searchParams: PageQuery }) {
  return <AuthPage register searchParams={searchParams} />;
}
