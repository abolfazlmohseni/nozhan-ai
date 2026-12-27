export interface NavItem {
    label: string;
    href: string;
}

export const NAV_ITEMS: NavItem[] = [
    { label: "خانه", href: "/" },
    { label: "خدمات", href: "/#services" },
    { label: "نمونه‌کارها", href: "/#portfolio" },
    { label: "وبلاگ", href: "/#blog" },
    { label: "تماس با ما", href: "/contact" },
];

export const PRIMARY_CTA = {
    label: "شروع پروژه",
    href: "/contact?start=1",
};