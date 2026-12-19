import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCheck,
  CheckCircle2,
  Lock,
  PackageCheck,
  Phone,
  Printer,
  RotateCcw,
  Scale,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import {
  ALL_DEPARTMENT_LABELS,
  DEPARTMENT_LABELS,
  DRIVERS,
  SNAPP_DRIVER_NAME,
} from '../data/initialOrders';
import { Order, SnappDeliveryInput } from '../types/order';
import { AccessControlHelpers } from '../types/permissions';
import {
  formatWeight,
  getFinanceWeight,
  getShippingWeight,
} from '../utils/formatters';
import { toPersianDigits } from '../utils/jalaliCalendar';

export type ItemReviewDecision = 'pending' | 'approved' | 'rejected';

interface ShippingOrderAccordionProps {
  order: Order;
  access: AccessControlHelpers;
  onSelectDriver: (orderId: string, driverName: string) => void;
  onSubmitDelivery: (orderId: string, weights: Record<string, number>) => void;
  onSubmitSnappDelivery: (orderId: string, input: SnappDeliveryInput) => void;
  onSubmitDiscrepancy: (
    orderId: string,
    updatedWeights: Record<string, number>,
    note: string
  ) => void;
  onOpenReturn: (order: Order) => void;
  onOpenShippingReturnReceive: (order: Order) => void;
  onConfirmReturn: (orderId: string, dept: 'shipping') => void;
  onDriverMissingWarning: (orderCode: string) => void;
  onPrintSingle: (orderId: string) => void;
  onCallCustomer: (order: Order) => void;
}

export const ShippingOrderAccordion: React.FC<ShippingOrderAccordionProps> = ({
  order,
  access,
  onSelectDriver,
  onSubmitDelivery,
  onSubmitSnappDelivery,
  onSubmitDiscrepancy,
  onOpenReturn,
  onOpenShippingReturnReceive,
  onConfirmReturn,
  onDriverMissingWarning,
  onPrintSingle,
  onCallCustomer,
}) => {
  const inProduction = order.status === 'in_production';
  const pendingManagement = order.status === 'pending_management_approval';
  const returnedToSales = order.status === 'returned_to_sales';
  const rejected = order.status === 'rejected';
  const returned = order.status === 'returned';
  const delivered = order.status === 'delivered';
  const discrepancy = order.status === 'finance_discrepancy_review';
  const readyToShip =
    order.status === 'pending_shipping' ||
    order.status === 'pending_finance_approval';
  const canAssignDriver = inProduction || readyToShip;
  const isSnappSelected = order.driverName === SNAPP_DRIVER_NAME;

  const awaitingShippingReceive =
    returned &&
    order.returnRecord?.stage === 'awaiting_shipping_receive' &&
    !(order.returnRecord?.confirmations.shipping.confirmed ?? false);
  const pendingReturnConfirm =
    returned && !(order.returnRecord?.confirmations.shipping.confirmed ?? false);

  const [decisions, setDecisions] = useState<
    Record<string, ItemReviewDecision>
  >({});
  const [weights, setWeights] = useState<Record<string, string>>({});
  const [rejectNote, setRejectNote] = useState('');
  const [snappTime, setSnappTime] = useState('');
  const [snappDriverName, setSnappDriverName] = useState('');
  const [snappDriverPhone, setSnappDriverPhone] = useState('');
  const [error, setError] = useState('');

  // Re-initialize item inputs when order items/status change
  useEffect(() => {
    const initialDecisions: Record<string, ItemReviewDecision> = {};
    const initialWeights: Record<string, string> = {};
    for (const item of order.items) {
      initialDecisions[item.id] = 'pending';
      initialWeights[item.id] = String(getShippingWeight(item));
    }
    setDecisions(initialDecisions);
    setWeights(initialWeights);
    setRejectNote('');
    setError('');
    setSnappTime(order.snappDelivery?.dispatchTime ?? '');
    setSnappDriverName(order.snappDelivery?.driverName ?? '');
    setSnappDriverPhone(order.snappDelivery?.driverPhone ?? '');
  }, [order.id, order.status, order.items, order.snappDelivery]);

  const counts = useMemo(() => {
    let approved = 0;
    let rejectedCount = 0;
    let pending = 0;
    for (const item of order.items) {
      const d = decisions[item.id] ?? 'pending';
      if (d === 'approved') approved += 1;
      else if (d === 'rejected') rejectedCount += 1;
      else pending += 1;
    }
    return { approved, rejected: rejectedCount, pending };
  }, [order.items, decisions]);

  const totalFinalWeight = useMemo(() => {
    return order.items.reduce((sum, item) => {
      const raw = parseFloat(weights[item.id] ?? '');
      if (Number.isFinite(raw) && raw > 0) return sum + raw;
      return sum + getShippingWeight(item);
    }, 0);
  }, [order.items, weights]);

  const setItemDecision = (itemId: string, next: ItemReviewDecision) => {
    setDecisions((prev) => ({ ...prev, [itemId]: next }));
    setError('');
  };

  const handleApproveAll = () => {
    const next: Record<string, ItemReviewDecision> = {};
    for (const item of order.items) {
      next[item.id] = 'approved';
    }
    setDecisions(next);
    setError('');
  };

  const handleSubmitRejectedOrDiscrepancy = () => {
    const numericMap: Record<string, number> = {};
    const rejectedNames: string[] = [];

    for (const item of order.items) {
      const val = parseFloat(weights[item.id] ?? '');
      if (!Number.isFinite(val) || val <= 0) {
        setError(
          `لطفاً وزن معتبر (بزرگتر از صفر) برای «${item.productName}» وارد کنید.`
        );
        return;
      }
      numericMap[item.id] = val;
      if ((decisions[item.id] ?? 'pending') === 'rejected') {
        rejectedNames.push(item.productName);
      }
    }

    if (!rejectNote.trim()) {
      setError(
        'لطفاً علت رد یا مغایرت وزن اقلام را برای واحد صدور فاکتور بنویسید.'
      );
      return;
    }

    const prefix =
      rejectedNames.length > 0
        ? `اقلام ردشده: ${rejectedNames.join('، ')} — `
        : '';
    onSubmitDiscrepancy(order.id, numericMap, `${prefix}${rejectNote.trim()}`);
  };

  const handleConfirmAndDispatch = () => {
    if (counts.pending > 0) {
      setError(
        `لطفاً ابتدا وضعیت همه اقلام (${toPersianDigits(counts.pending)} قلم باقی‌مانده) را تایید یا رد کنید.`
      );
      return;
    }

    if (counts.rejected > 0) {
      handleSubmitRejectedOrDiscrepancy();
      return;
    }

    const numericMap: Record<string, number> = {};
    for (const item of order.items) {
      const val = parseFloat(weights[item.id] ?? '');
      if (!Number.isFinite(val) || val <= 0) {
        setError(
          `لطفاً وزن نهایی معتبر (بزرگتر از صفر) برای «${item.productName}» وارد کنید.`
        );
        return;
      }
      numericMap[item.id] = val;
    }

    if (!order.driverName) {
      onDriverMissingWarning(order.code);
      setError('لطفاً ابتدا راننده را انتخاب کنید.');
      return;
    }

    if (isSnappSelected) {
      if (!snappTime.trim()) {
        setError('لطفاً ساعت ارسال با اسنپ را وارد کنید.');
        return;
      }
      if (!snappDriverName.trim()) {
        setError('لطفاً نام راننده اسنپ را وارد کنید.');
        return;
      }
      if (!snappDriverPhone.trim()) {
        setError('لطفاً شماره تلفن راننده اسنپ را وارد کنید.');
        return;
      }
      onSubmitSnappDelivery(order.id, {
        dispatchTime: snappTime.trim(),
        driverName: snappDriverName.trim(),
        driverPhone: snappDriverPhone.trim(),
      });
      return;
    }

    onSubmitDelivery(order.id, numericMap);
  };

  return (
    <div className="no-print border-t border-slate-200 bg-white">
      {/* Top Info & Print Bar */}
      <div className="px-4 sm:px-5 py-2.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-600 min-w-0">
          {access.canView('field_customer_name') && order.customerName && (
            <span className="font-bold text-slate-800 truncate">
              مشتری: {order.customerName}
            </span>
          )}
          {access.canView('field_customer_phone') && order.customerPhone && (
            <button
              type="button"
              onClick={() => onCallCustomer(order)}
              className="inline-flex items-center gap-1 font-semibold text-[#0f5864] hover:underline tabular-nums"
            >
              <Phone className="w-3.5 h-3.5 shrink-0" />
              {order.customerPhone}
            </button>
          )}
          {access.canView('field_notes') && order.notes && (
            <span className="text-slate-600">
              <strong className="text-slate-700">توضیحات:</strong> {order.notes}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onPrintSingle(order.id)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white text-slate-700 border border-slate-200 hover:border-[#0f5864] hover:text-[#0f5864] transition-colors shrink-0"
        >
          <Printer className="w-3.5 h-3.5" />
          پرینت این سفارش
        </button>
      </div>

      {/* Inline Status / History Notices */}
      {returnedToSales && order.salesReturn && (
        <div className="mx-4 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
          برگشت‌خورده به فروش توسط{' '}
          {ALL_DEPARTMENT_LABELS[order.salesReturn.source]}:{' '}
          {order.salesReturn.reason}
        </div>
      )}

      {rejected && order.rejection && (
        <div className="mx-4 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800 flex items-center gap-2">
          <Ban className="w-4 h-4 shrink-0" />
          <span>
            رد شده توسط {DEPARTMENT_LABELS[order.rejection.source]}:{' '}
            {order.rejection.reason}
          </span>
        </div>
      )}

      {discrepancy && order.discrepancy && (
        <div className="mx-4 sm:mx-5 mt-3 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-xs font-semibold text-amber-950 space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-amber-900">
            <Scale className="w-4 h-4 shrink-0" />
            مغایرت وزن ثبت‌شده — در انتظار بررسی مجدد واحد صدور فاکتور
          </div>
          <p className="text-amber-800">{order.discrepancy.note}</p>
        </div>
      )}

      {/* Items Section Header */}
      <div className="px-4 sm:px-5 pt-3.5 pb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xs sm:text-[13px] font-bold text-slate-900">
            بررسی اقلام سفارش ({toPersianDigits(order.items.length)} قلم)
          </h3>
          {readyToShip && (
            <div className="flex items-center gap-1.5 text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                تایید: {toPersianDigits(counts.approved)}
              </span>
              {counts.rejected > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200">
                  رد: {toPersianDigits(counts.rejected)}
                </span>
              )}
              {counts.pending > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                  باقی‌مانده: {toPersianDigits(counts.pending)}
                </span>
              )}
            </div>
          )}
        </div>

        {readyToShip && order.items.length > 0 && (
          <button
            type="button"
            onClick={handleApproveAll}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-600 hover:text-white transition-colors"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            تایید همه اقلام
          </button>
        )}
      </div>

      {/* Inline Item-by-Item Review Rows */}
      <div className="px-4 sm:px-5 pb-3.5 space-y-2">
        {order.items.map((item) => {
          const decision: ItemReviewDecision = decisions[item.id] ?? 'pending';
          const baseWeight = getFinanceWeight(item);
          const effectiveWeight = getShippingWeight(item);
          const rawEntered = parseFloat(weights[item.id] ?? '');
          const hasValidEntered =
            Number.isFinite(rawEntered) && rawEntered > 0;
          const weightDiff = hasValidEntered
            ? Number((rawEntered - baseWeight).toFixed(2))
            : 0;
          const showRevisionDiff =
            item.deliveredWeight === null &&
            item.revisedWeight !== null &&
            item.previousWeightBeforeDiscrepancy !== null;

          const rowBorder = !readyToShip
            ? 'border-slate-200 bg-slate-50/50'
            : decision === 'approved'
              ? 'border-emerald-300 bg-emerald-50/35'
              : decision === 'rejected'
                ? 'border-red-300 bg-red-50/35'
                : 'border-slate-200 bg-white hover:border-slate-300';

          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3 transition-colors ${rowBorder}`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                {/* Product Info & Base Weights */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-[13px] font-bold text-slate-900">
                      {item.productName}
                    </span>
                    {readyToShip && decision === 'approved' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        <Check className="w-3 h-3" />
                        تایید شده
                      </span>
                    )}
                    {readyToShip && decision === 'rejected' && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-800 text-[10px] font-bold">
                        <X className="w-3 h-3" />
                        رد / مغایرت
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600 tabular-nums">
                    <span>
                      درخواستی:{' '}
                      <strong className="text-slate-800">
                        {formatWeight(item.requestedWeight)}
                      </strong>
                    </span>
                    <span>
                      وزن تولید:{' '}
                      <strong className="text-slate-800">
                        {item.producedWeight !== null
                          ? formatWeight(item.producedWeight)
                          : 'ثبت نشده'}
                      </strong>
                    </span>
                    {showRevisionDiff && (
                      <span className="inline-flex items-center gap-1">
                        اصلاحی:
                        <span className="line-through text-red-600">
                          {formatWeight(item.previousWeightBeforeDiscrepancy!)}
                        </span>
                        <span className="font-bold text-amber-800">
                          {formatWeight(item.revisedWeight!)}
                        </span>
                      </span>
                    )}
                    {item.deliveredWeight !== null && (
                      <span className="text-emerald-700 font-bold">
                        تحویلی: {formatWeight(item.deliveredWeight)}
                      </span>
                    )}
                    {item.returnedWeight > 0 && (
                      <span className="text-red-700 font-bold">
                        مرجوعی: {formatWeight(item.returnedWeight)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Controls (Active after Production finalizes) */}
                {readyToShip ? (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                    {/* Final Weight Input */}
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor={`ship-weight-${order.id}-${item.id}`}
                        className="text-[11px] font-bold text-slate-700 whitespace-nowrap"
                      >
                        وزن نهایی (kg):
                      </label>
                      <input
                        id={`ship-weight-${order.id}-${item.id}`}
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0.01"
                        value={weights[item.id] ?? ''}
                        onChange={(e) => {
                          setWeights((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }));
                          setError('');
                        }}
                        className={`tabular-nums w-24 h-9 px-2.5 text-xs font-bold bg-white border rounded-lg focus:outline-none focus:ring-2 ${
                          decision === 'rejected'
                            ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                            : decision === 'approved'
                              ? 'border-emerald-400 focus:border-emerald-600 focus:ring-emerald-500/20'
                              : 'border-slate-300 focus:border-[#0f5864] focus:ring-[#0f5864]/20'
                        }`}
                      />
                      {weightDiff !== 0 && (
                        <span
                          className={`tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap ${
                            weightDiff > 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {weightDiff > 0 ? '+' : ''}
                          {toPersianDigits(weightDiff)}
                        </span>
                      )}
                    </div>

                    {/* Approve / Reject Buttons */}
                    <div className="grid grid-cols-2 sm:flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setItemDecision(item.id, 'approved')}
                        aria-pressed={decision === 'approved'}
                        className={`min-h-[36px] sm:min-h-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                          decision === 'approved'
                            ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                            : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        تایید
                      </button>

                      <button
                        type="button"
                        onClick={() => setItemDecision(item.id, 'rejected')}
                        aria-pressed={decision === 'rejected'}
                        className={`min-h-[36px] sm:min-h-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                          decision === 'rejected'
                            ? 'bg-red-600 text-white border-red-700 shadow-2xs'
                            : 'bg-white text-red-700 border-red-300 hover:bg-red-50'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                        رد
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="tabular-nums text-left shrink-0 flex items-center gap-2">
                    {inProduction && item.producedWeight === null ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
                        <Lock className="w-3 h-3 shrink-0" />
                        در انتظار توزین تولید
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-slate-800 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
                        {formatWeight(effectiveWeight)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Actions by Order Status */}
      {pendingManagement && (
        <div className="px-4 sm:px-5 py-3 bg-slate-100 border-t border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-2">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" />
          این سفارش در انتظار تایید مدیریت است. پس از ورود به بخش تولید می‌توانید راننده را مشخص کنید.
        </div>
      )}

      {inProduction && (
        <div className="px-4 sm:px-5 py-3 bg-amber-50/70 border-t border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {access.canEdit('field_driver_assignment') ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
              <label
                htmlFor={`acc-driver-prod-${order.id}`}
                className="text-xs font-bold text-slate-800 whitespace-nowrap inline-flex items-center gap-1.5 shrink-0"
              >
                <Truck className="w-3.5 h-3.5 text-[#0f5864]" />
                تعیین راننده:
              </label>
              <select
                id={`acc-driver-prod-${order.id}`}
                value={order.driverName}
                onChange={(e) => onSelectDriver(order.id, e.target.value)}
                className="w-full sm:max-w-xs h-10 sm:h-9 px-2.5 text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
              >
                <option value="">-- انتخاب راننده --</option>
                {DRIVERS.map((driver) => (
                  <option key={driver.id} value={driver.name}>
                    {driver.name} ({driver.vehicle})
                  </option>
                ))}
                <option value={SNAPP_DRIVER_NAME}>
                  اسنپ (ارسال مستقیم به صدور فاکتور)
                </option>
              </select>
            </div>
          ) : (
            <div />
          )}

          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-900 bg-white border border-amber-200 px-3 py-1.5 rounded-lg whitespace-nowrap shrink-0">
            <Lock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            تایید/رد اقلام و وزن نهایی پس از تایید نهایی تولید فعال می‌شود
          </span>
        </div>
      )}

      {readyToShip && (
        <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 space-y-3">
          {/* Rejection / Discrepancy Note when any item is rejected */}
          {counts.rejected > 0 && (
            <div className="rounded-xl bg-red-50/80 border border-red-200 p-3 space-y-1.5">
              <label
                htmlFor={`acc-reject-note-${order.id}`}
                className="block text-xs font-bold text-red-900"
              >
                علت رد / مغایرت وزن اقلام (ارسال به واحد صدور فاکتور){' '}
                <span className="text-red-600">*</span>
              </label>
              <textarea
                id={`acc-reject-note-${order.id}`}
                rows={2}
                value={rejectNote}
                onChange={(e) => {
                  setRejectNote(e.target.value);
                  setError('');
                }}
                placeholder="مثلاً: وزن باسکول ارسال با وزن تولید مغایرت دارد یا بسته آسیب دیده است..."
                className="w-full px-3 py-2 text-xs bg-white border border-red-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
              />
            </div>
          )}

          {/* Driver Selector (when no items rejected) */}
          {counts.rejected === 0 && canAssignDriver && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5">
              <label
                htmlFor={`acc-driver-ready-${order.id}`}
                className="text-xs font-bold text-slate-700 whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <Truck className="w-3.5 h-3.5 text-[#0f5864]" />
                راننده:
              </label>
              <select
                id={`acc-driver-ready-${order.id}`}
                value={order.driverName}
                onChange={(e) => {
                  onSelectDriver(order.id, e.target.value);
                  setError('');
                }}
                className="w-full sm:flex-1 sm:max-w-md h-10 sm:h-9 px-3 text-xs font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
              >
                <option value="">-- انتخاب راننده --</option>
                {DRIVERS.map((driver) => (
                  <option key={driver.id} value={driver.name}>
                    {driver.name} ({driver.vehicle})
                  </option>
                ))}
                <option value={SNAPP_DRIVER_NAME}>
                  اسنپ (ارسال مستقیم به صدور فاکتور بدون نیاز به عکس و لوکیشن)
                </option>
              </select>
            </div>
          )}

          {/* Snapp Fields when Snapp selected & no rejected items */}
          {counts.rejected === 0 && isSnappSelected && (
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor={`acc-snapp-time-${order.id}`}
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  ساعت ارسال <span className="text-red-600">*</span>
                </label>
                <input
                  id={`acc-snapp-time-${order.id}`}
                  type="time"
                  dir="ltr"
                  value={snappTime}
                  onChange={(e) => {
                    setSnappTime(e.target.value);
                    setError('');
                  }}
                  className="w-full h-9 px-3 text-xs tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div>
                <label
                  htmlFor={`acc-snapp-name-${order.id}`}
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  نام راننده اسنپ <span className="text-red-600">*</span>
                </label>
                <input
                  id={`acc-snapp-name-${order.id}`}
                  type="text"
                  value={snappDriverName}
                  onChange={(e) => {
                    setSnappDriverName(e.target.value);
                    setError('');
                  }}
                  placeholder="مثلاً: علی رضایی"
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>

              <div>
                <label
                  htmlFor={`acc-snapp-phone-${order.id}`}
                  className="block text-[11px] font-bold text-slate-700 mb-1"
                >
                  شماره تلفن راننده <span className="text-red-600">*</span>
                </label>
                <input
                  id={`acc-snapp-phone-${order.id}`}
                  type="tel"
                  dir="ltr"
                  value={snappDriverPhone}
                  onChange={(e) => {
                    setSnappDriverPhone(e.target.value);
                    setError('');
                  }}
                  placeholder="0912-000-0000"
                  className="w-full h-9 px-3 text-xs text-left tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-1.5 text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Summary & Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <span className="tabular-nums text-xs font-semibold text-slate-600">
              جمع وزن نهایی:{' '}
              <strong className="text-slate-900">
                {formatWeight(totalFinalWeight)}
              </strong>
            </span>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
              {counts.rejected > 0 ? (
                <button
                  type="button"
                  onClick={handleSubmitRejectedOrDiscrepancy}
                  className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-amber-600 text-white hover:bg-amber-700 transition-colors whitespace-nowrap"
                >
                  <Scale className="w-4 h-4 shrink-0" />
                  ارسال رد / مغایرت وزن ({toPersianDigits(counts.rejected)} قلم) به صدور فاکتور
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmAndDispatch}
                  className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors whitespace-nowrap"
                >
                  <Truck className="w-4 h-4 shrink-0" />
                  {isSnappSelected
                    ? 'تایید وزن نهایی و ثبت ارسال با اسنپ'
                    : 'تایید وزن نهایی و ارسال به راننده'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {(delivered || returned) && (
        awaitingShippingReceive ? (
          <div className="px-4 sm:px-5 py-3 bg-red-50 border-t border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="inline-flex items-center gap-2 text-red-900 font-bold text-xs">
              <RotateCcw className="w-4 h-4 text-red-600 shrink-0" />
              مرجوعی توسط راننده ({order.returnRecord?.driverName || order.driverName}) ثبت شده — در انتظار تحویل مجدد بار و ثبت وزن
            </span>
            <button
              type="button"
              onClick={() => onOpenShippingReturnReceive(order)}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
            >
              <PackageCheck className="w-4 h-4 shrink-0" />
              تحویل گرفتن بار، ثبت وزن و تایید مرجوعی
            </button>
          </div>
        ) : pendingReturnConfirm ? (
          <div className="px-4 sm:px-5 py-3 bg-red-50 border-t border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="inline-flex items-center gap-2 text-red-900 font-bold text-xs">
              <RotateCcw className="w-4 h-4 text-red-600 shrink-0" />
              سفارش مرجوعی — در انتظار تایید بخش ارسال
            </span>
            <button
              type="button"
              onClick={() => onConfirmReturn(order.id, 'shipping')}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              تایید مرجوعی
            </button>
          </div>
        ) : (
          <div className="px-4 sm:px-5 py-3 bg-emerald-50 border-t border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="inline-flex items-center gap-2 text-emerald-800 font-bold text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {returned
                ? 'بار مرجوعی تحویل گرفته شد و به تولید و صدور فاکتور ارسال گردید'
                : order.snappDelivery
                  ? `ارسال با اسنپ ثبت و به صدور فاکتور ارسال شد (ساعت ${order.snappDelivery.dispatchTime} · ${order.snappDelivery.driverName} · ${order.snappDelivery.driverPhone})`
                  : `با موفقیت تحویل داده شد${order.driverName ? ` (راننده: ${order.driverName})` : ''}`}
            </span>

            {!returned && (
              <button
                type="button"
                onClick={() => onOpenReturn(order)}
                className="min-h-[38px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-red-600 border border-red-400 hover:bg-red-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                مرجوع کردن سفارش
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
};
