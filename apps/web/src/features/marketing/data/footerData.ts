export interface FooterLinkItem {
    label: string;
    href: string;
}

export const FOOTER_SERVICES_LINKS: FooterLinkItem[] = [
    { label: "طراحی سایت وردپرس", href: "/services#wordpress" },
    { label: "کدنویسی اختصاصی", href: "/services#custom-dev" },
    { label: "تعرفه‌ها و پلن‌ها", href: "/services#plans" },
    { label: "سئو و بهینه‌سازی سرعت", href: "/services#seo-speed" },
];

export const FOOTER_COMPANY_LINKS: FooterLinkItem[] = [
    { label: "درباره ما", href: "/about" },
    { label: "نمونه‌کارها", href: "/#portfolio" },
    { label: "تیم ما", href: "/#team" },
    { label: "تماس با ما", href: "/contact" },
    { label: "ورود به پنل کاربری", href: "/login" },
];

export const FOOTER_CONTACT_INFO = {
    phoneDisplay: "۰۲۱-۱۲۳۴۵۶۷۸",
    phoneHref: "tel:02112345678",
    email: "info@nozhantech.ir",
    location: "ایران، تهران",
};