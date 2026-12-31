"use client";

import React from "react";
import { RoleGuard } from "@/components/panel/RoleGuard";

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
    return <RoleGuard allowedRole="admin">{children}</RoleGuard>;
}
