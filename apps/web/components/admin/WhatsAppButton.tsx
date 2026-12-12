import { whatsappUrl } from '@/lib/api/householdLabels';
import { MessageCircle } from 'lucide-react';

/** Opens a WhatsApp chat with an Indonesian number typed as digits (08…, 8…, 62…). */
export function WhatsAppButton({ phone, compact = false }: { phone: string; compact?: boolean }) {
  return (
    <a
      href={whatsappUrl(phone)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      aria-label={`Hubungi ${phone} lewat WhatsApp`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] text-white font-bold ${
        compact ? 'min-h-[32px] px-2.5 text-[11px]' : 'min-h-[40px] px-4 text-xs'
      }`}
    >
      <MessageCircle className="w-4 h-4" />
      WhatsApp
    </a>
  );
}
