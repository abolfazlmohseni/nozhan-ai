import { ContactHeroSection } from "@/features/contact/components/ContactHeroSection";
import { ContactChannelsSection } from "@/features/contact/components/ContactChannelsSection";
import { ConsultationFormSection } from "@/features/contact/components/ConsultationFormSection";
import { CONTACT_HERO_SECTION_DATA } from "@/features/contact/data/contactHeroData";
import { CONTACT_CHANNELS_SECTION_DATA } from "@/features/contact/data/contactChannelsData";
import { CONSULTATION_FORM_SECTION_DATA } from "@/features/contact/data/consultationFormData";

export default function ContactPage() {
  return (
    <>
      <ContactHeroSection initialData={CONTACT_HERO_SECTION_DATA} />
      <ContactChannelsSection initialData={CONTACT_CHANNELS_SECTION_DATA} />
      <ConsultationFormSection initialData={CONSULTATION_FORM_SECTION_DATA} />
    </>
  );
}
