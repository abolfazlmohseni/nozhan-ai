import { useState, type FormEvent } from "react";
import { PlusCircle, Settings2 } from "lucide-react";
import { portalApi } from "../../shared/api/client";
import { API } from "../../shared/api/endpoints";
import { useBusy } from "../../shared/hooks/useBusy";
import { slugifyLatin } from "../../shared/constants/billing";
import {
    Button,
    FeedbackBanner,
    Field,
    GlassCard,
    Input,
    SectionHeader,
    Select,
    Textarea,
} from "../../shared/components/UiPrimitives";

export default function AdminContractSettingsPage() {
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const { isBusy, run } = useBusy();

    const [customerType, setCustomerType] = useState<"INDIVIDUAL" | "ORGANIZATION">("ORGANIZATION");
    const [sellerName, setSellerName] = useState("");
    const [nationalId, setNationalId] = useState("");
    const [taxRatePercent, setTaxRatePercent] = useState("10");
    const [address, setAddress] = useState("");
    const [phone, setPhone] = useState("");

    const [paramKey, setParamKey] = useState("");
    const [paramLabel, setParamLabel] = useState("");
    const [paramType, setParamType] = useState("TEXT");

    const handleSaveSettings = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        await run("save-settings", async () => {
            try {
                await portalApi(API.admin.contractSettingsByType(customerType), {
                    method: "PUT",
                    body: JSON.stringify({
                        sellerName: sellerName.trim() || undefined,
                        nationalId: nationalId.trim() || undefined,
                        taxRateBps: Math.round((Number(taxRatePercent) || 0) * 100),
                        address: address.trim() || undefined,
                        phone: phone.trim() || undefined,
                    }),
                });
                setFeedback({ type: "success", text: `تنظیمات فروشنده و مالیات برای ${customerType === "ORGANIZATION" ? "مشتریان حقوقی" : "مشتریان حقیقی"} ذخیره شد.` });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در ذخیره تنظیمات" });
            }
        });
    };

    const handleAddParam = async (e: FormEvent) => {
        e.preventDefault();
        setFeedback(null);
        await run("add-param", async () => {
            try {
                await portalApi(API.admin.contractParameters, {
                    method: "POST",
                    body: JSON.stringify({
                        key: slugifyLatin(paramKey || paramLabel),
                        label: paramLabel.trim(),
                        type: paramType,
                    }),
                });
                setParamKey("");
                setParamLabel("");
                setFeedback({ type: "success", text: "پارامتر سفارشی قرارداد اضافه شد." });
            } catch (err) {
                setFeedback({ type: "error", text: err instanceof Error ? err.message : "خطا در افزودن پارامتر" });
            }
        });
    };

    return (
        <div className="space-y-6">
            <SectionHeader
                title="تنظیمات فروشنده، مالیات و پارامترهای قرارداد"
                subtitle="پیکربندی اطلاعات رسمی فروشنده و نرخ مالیات برای مشتریان حقیقی و حقوقی بدون نیاز به کدنویسی JSON."
            />
            {feedback && (
                <FeedbackBanner type={feedback.type} message={feedback.text} onDismiss={() => setFeedback(null)} />
            )}

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <GlassCard>
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <Settings2 className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        پروفایل فروشنده و مالیات
                    </h2>
                    <form onSubmit={handleSaveSettings} className="space-y-4">
                        <Field label="نوع مشتری">
                            <Select value={customerType} onChange={(e) => setCustomerType(e.target.value as "INDIVIDUAL" | "ORGANIZATION")}>
                                <option value="ORGANIZATION">حقوقی (سازمان / شرکت)</option>
                                <option value="INDIVIDUAL">حقیقی (شخص)</option>
                            </Select>
                        </Field>
                        <Field label="نام رسمی فروشنده / شرکت"><Input value={sellerName} onChange={(e) => setSellerName(e.target.value)} /></Field>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Field label="شناسه ملی / کد اقتصادی"><Input value={nationalId} onChange={(e) => setNationalId(e.target.value)} dir="ltr" /></Field>
                            <Field label="نرخ مالیات بر ارزش افزوده (%)"><Input type="number" min={0} max={100} value={taxRatePercent} onChange={(e) => setTaxRatePercent(e.target.value)} dir="ltr" /></Field>
                        </div>
                        <Field label="شماره تماس فروشنده"><Input value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" /></Field>
                        <Field label="نشانی رسمی"><Textarea value={address} onChange={(e) => setAddress(e.target.value)} /></Field>
                        <Button type="submit" loading={isBusy("save-settings")}>ذخیره تنظیمات</Button>
                    </form>
                </GlassCard>

                <GlassCard>
                    <h2 className="mb-4 flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
                        <PlusCircle className="h-5 w-5 text-[#08738C] dark:text-cyan-400" />
                        افزودن پارامتر سفارشی قرارداد
                    </h2>
                    <form onSubmit={handleAddParam} className="space-y-4">
                        <Field label="عنوان فارسی پارامتر"><Input value={paramLabel} onChange={(e) => setParamLabel(e.target.value)} placeholder="مثلاً: آدرس وب‌سایت کارفرما" required /></Field>
                        <Field label="کلید انگلیسی پارامتر"><Input value={paramKey} onChange={(e) => setParamKey(e.target.value)} placeholder="client-website-url" dir="ltr" required /></Field>
                        <Field label="نوع داده">
                            <Select value={paramType} onChange={(e) => setParamType(e.target.value)}>
                                <option value="TEXT">متن (TEXT)</option>
                                <option value="NUMBER">عدد (NUMBER)</option>
                                <option value="DATE">تاریخ (DATE)</option>
                                <option value="BOOLEAN">بله/خیر (BOOLEAN)</option>
                            </Select>
                        </Field>
                        <Button type="submit" loading={isBusy("add-param")}>ثبت پارامتر</Button>
                    </form>
                </GlassCard>
            </div>
        </div>
    );
}
