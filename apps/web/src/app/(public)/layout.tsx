import type { ReactNode } from "react";
import { PublicShell } from "@/components/layout/PublicShell";
import { getFooterConfig } from "@/features/marketing/api/marketingApi";

export const dynamic = "force-dynamic";

export default async function PublicLayout({
    children,
}: {
    children: ReactNode;
}) {
    const siteConfig = await getFooterConfig();
    return <PublicShell initialConfig={siteConfig}>{children}</PublicShell>;
}