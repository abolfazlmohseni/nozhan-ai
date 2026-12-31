"use client";

import { createContext, useContext, type ReactNode } from "react";
import {
    DEFAULT_BRAND_CONFIG,
    type FooterConfigData,
    type SiteBrandConfig,
} from "@/features/marketing/api/marketingApi";
import {
    FOOTER_COMPANY_LINKS,
    FOOTER_CONTACT_INFO,
    FOOTER_SERVICES_LINKS,
} from "@/features/marketing/data/footerData";

const DEFAULT_VALUE: FooterConfigData = {
    brand: DEFAULT_BRAND_CONFIG,
    servicesLinks: FOOTER_SERVICES_LINKS,
    companyLinks: FOOTER_COMPANY_LINKS,
    contact: FOOTER_CONTACT_INFO,
};

const SiteConfigContext = createContext<FooterConfigData>(DEFAULT_VALUE);

export function SiteConfigProvider({
    initialConfig,
    children,
}: {
    initialConfig?: FooterConfigData;
    children: ReactNode;
}) {
    return (
        <SiteConfigContext.Provider value={initialConfig ?? DEFAULT_VALUE}>
            {children}
        </SiteConfigContext.Provider>
    );
}

export function useSiteConfig(): FooterConfigData {
    return useContext(SiteConfigContext);
}

export function useSiteBrand(): SiteBrandConfig {
    return useContext(SiteConfigContext).brand;
}
