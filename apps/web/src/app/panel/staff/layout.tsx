"use client";

import React from "react";
import { RoleGuard } from "@/components/panel/RoleGuard";

export default function StaffPanelLayout({ children }: { children: React.ReactNode }) {
    return <RoleGuard allowedRole="staff">{children}</RoleGuard>;
}
