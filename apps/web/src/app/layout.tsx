import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import "./globals.css";

const vazirmatn = Vazirmatn({
    subsets: ["arabic", "latin"],
    weight: ["300", "400", "500", "600", "700", "800"],
    variable: "--font-vazirmatn",
    display: "swap",
});

export const metadata: Metadata = {
    title: "نوژان تک | پلتفرم مدیریت یکپارچه آژانس و خدمات دیجیتال",
    description:
        "طراحی وب‌سایت، سئو، زیرساخت و مدیریت یکپارچه پروژه‌ها در نوژان تک.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="fa" dir="rtl" className={vazirmatn.variable}>
            <body className="min-h-screen bg-background font-sans text-foreground antialiased selection:bg-primary/15 selection:text-primary">
                {children}
            </body>
        </html>
    );
}