"use client";

import React from "react";
import { RoleGuard } from "@/components/panel/RoleGuard";

export default function ClientPanelLayout({ children }: { children: React.ReactNode }) {
    return <RoleGuard allowedRole="client">{children}</RoleGuard>;
}
