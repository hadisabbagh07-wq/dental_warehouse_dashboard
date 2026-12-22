import type { Decimal } from '@/core/money';
import { RateChangeDialog } from '@/core/ui/rate-change-dialog';
import { useToast } from '@/core/ui/use-toast';
import { useSetRate } from '@/features/exchange-rates/hooks/use-exchange-rate';

interface RateDialogProps {
  open: boolean;
  current: Decimal;
  onClose: () => void;
}

/** "تعديل السعر" on the overview rate card (the same two-step dialog as the rate page). */
export function RateDialog({ open, current, onClose }: RateDialogProps) {
  const setRate = useSetRate();
  const toast = useToast();
  return (
    <RateChangeDialog
      open={open}
      current={current}
      onClose={onClose}
      saving={setRate.isPending}
      onSave={async (usdToSyp) => (await setRate.mutateAsync({ usd_to_syp: usdToSyp })).message}
      onSaved={(message) => {
        toast.success(message);
      }}
    />
  );
}
