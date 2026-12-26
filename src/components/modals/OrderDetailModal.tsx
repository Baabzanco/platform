import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  Camera,
  CameraOff,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  Hourglass,
  Lock,
  MapPin,
  PackageCheck,
  Phone,
  Printer,
  RotateCcw,
  Scale,
  Stamp,
  Store,
  Truck,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_DEPARTMENT_LABELS,
  DEPARTMENT_LABELS,
  DRIVERS,
  SNAPP_DRIVER_NAME,
} from '../../data/initialOrders';
import { InventoryItem } from '../../types/inventory';
import {
  Order,
  OrderItem,
  ReturnToSalesSource,
  SnappDeliveryInput,
  UploadedDocumentPhoto,
  WorkflowDepartment,
} from '../../types/order';
import { AccessControlHelpers } from '../../types/permissions';
import {
  calculateItemTotal,
  calculateOrderTotal,
  formatRial,
  formatWeight,
  getFinanceWeight,
  getShippingWeight,
  getStatusLabel,
} from '../../utils/formatters';
import {
  getOutOfStockOrderItems,
  resolveOrderFulfillmentType,
} from '../../utils/orderFulfillment';
import { AudioRecordingPlayer } from '../AudioRecordingPlayer';
import { CreditStandingTag } from '../CreditStandingTag';
import { OrderFulfillmentBadge } from '../OrderFulfillmentBadge';
import { ReturnResolutionBox } from '../ReturnResolutionBox';

interface OrderDetailModalProps {
  order: Order | null;
  department: 'sales' | 'management' | WorkflowDepartment;
  inventoryItems?: InventoryItem[];
  access: AccessControlHelpers;
  disableEscape?: boolean;
  onClose: () => void;
  onPrintSingle: (orderId: string) => void;
  // Production actions
  onOpenWeight: (order: Order, item: OrderItem) => void;
  onCompleteProduction: (orderId: string) => void;
  // Management actions
  onApproveManagement?: (orderId: string) => void;
  // Finance actions
  onApproveFinance: (orderId: string) => void;
  onVerifyDriverDocuments: (orderId: string) => void;
  onVerifySnappDelivery?: (orderId: string) => void;
  onOpenRejectDriverDocs: (order: Order) => void;
  onCallCustomer: (order: Order) => void;
  // Shipping actions
  onSelectDriver: (orderId: string, driverName: string) => void;
  onOpenDiscrepancy: (order: Order) => void;
  onOpenDelivery: (order: Order) => void;
  onSubmitSnappDelivery?: (orderId: string, input: SnappDeliveryInput) => void;
  onOpenReturn: (order: Order) => void;
  onOpenShippingReturnReceive?: (order: Order) => void;
  onDriverMissingWarning: (orderCode: string) => void;
  // Shared actions
  onOpenReject: (order: Order, source: WorkflowDepartment) => void;
  onConfirmReturn: (orderId: string, dept: WorkflowDepartment) => void;
  onOpenReturnToSales: (order: Order, source: ReturnToSalesSource) => void;
  onEditReturnedOrder?: (order: Order) => void;
  onOpenCustomerProfile?: (order: Order) => void;
}

function getCurrentTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  department,
  inventoryItems = [],
  access,
  disableEscape = false,
  onClose,
  onPrintSingle,
  onOpenWeight,
  onCompleteProduction,
  onApproveManagement,
  onApproveFinance,
  onVerifyDriverDocuments,
  onVerifySnappDelivery,
  onOpenRejectDriverDocs,
  onCallCustomer,
  onSelectDriver,
  onOpenDiscrepancy,
  onOpenDelivery,
  onSubmitSnappDelivery,
  onOpenReturn,
  onOpenShippingReturnReceive,
  onDriverMissingWarning,
  onOpenReject,
  onConfirmReturn,
  onOpenReturnToSales,
  onEditReturnedOrder,
  onOpenCustomerProfile,
}) => {
  const [zoomedDoc, setZoomedDoc] = useState<{
    title: string;
    photo: UploadedDocumentPhoto;
  } | null>(null);
  const [snappTime, setSnappTime] = useState<string>(getCurrentTimeHHMM);
  const [snappDriverName, setSnappDriverName] = useState<string>('');
  const [snappDriverPhone, setSnappDriverPhone] = useState<string>('');
  const [snappError, setSnappError] = useState<string>('');

  useEffect(() => {
    setZoomedDoc(null);
    setSnappTime(getCurrentTimeHHMM());
    setSnappDriverName('');
    setSnappDriverPhone('');
    setSnappError('');
  }, [order?.id]);

  useEffect(() => {
    if (!order || disableEscape) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomedDoc) {
          setZoomedDoc(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [order, disableEscape, zoomedDoc, onClose]);

  if (!order) return null;

  const outOfStockItems = getOutOfStockOrderItems(order.items, inventoryItems);
  const outOfStockSet = new Set(outOfStockItems.map((it) => it.id));
  const isProductOutOfStock = (itemId: string): boolean =>
    outOfStockSet.has(itemId);
  const fulfillmentType = resolveOrderFulfillmentType(order, inventoryItems);
  const isPreOrder = fulfillmentType === 'pre_order';

  const returnedToSales = order.status === 'returned_to_sales';
  const pendingManagement = order.status === 'pending_management_approval';
  const rejected = order.status === 'rejected';
  const awaitingShippingReceive =
    order.status === 'returned' &&
    order.returnRecord?.stage === 'awaiting_shipping_receive' &&
    !(order.returnRecord?.confirmations.shipping.confirmed ?? false);

  // Until Shipping receives & confirms a driver-initiated return, Production and Finance
  // must NOT see the return (they continue seeing the order in its dispatched/completed state).
  const hideReturnForCurrentDept =
    awaitingShippingReceive &&
    (department === 'production' || department === 'finance');

  const returned = order.status === 'returned' && !hideReturnForCurrentDept;
  const inProduction = order.status === 'in_production';
  const discrepancy = order.status === 'finance_discrepancy_review';
  const readyForFinance = order.status === 'pending_finance_approval';
  const readyToShip = order.status === 'pending_shipping';
  const delivered = order.status === 'delivered' || hideReturnForCurrentDept;

  const awaitingFinanceIssue =
    readyForFinance || (delivered && Boolean(order.financeInvoicePending));
  const prodCompleted =
    readyForFinance || discrepancy || readyToShip || delivered;
  const financeApproved =
    readyToShip || (delivered && !order.financeInvoicePending);
  const financeCanAct = awaitingFinanceIssue || discrepancy;
  const shippingReadyToDispatch = readyForFinance || readyToShip;
  const shippingCanAssignDriver = inProduction || shippingReadyToDispatch;

  const weighedCount = order.items.filter((i) => i.producedWeight !== null).length;
  const allItemsWeighed = inProduction && weighedCount === order.items.length;

  const orderTotal = calculateOrderTotal(order);
  const returnDeduction = order.items.reduce(
    (sum, item) => sum + item.returnedWeight * item.unitPrice,
    0
  );
  const netAfterReturn = Math.max(0, orderTotal - returnDeduction);
  const netDeliveredTotalKg = Number(
    order.items
      .reduce(
        (sum, item) =>
          sum + Math.max(0, getShippingWeight(item) - (item.returnedWeight ?? 0)),
        0
      )
      .toFixed(2)
  );
  const totalReturnedKg = Number(
    order.items
      .reduce((sum, item) => sum + (item.returnedWeight ?? 0), 0)
      .toFixed(2)
  );
  const isPartialReturn =
    returned && Boolean(order.returnRecord) && netDeliveredTotalKg > 0.001;

  const isWorkflowDept =
    department === 'production' ||
    department === 'finance' ||
    department === 'shipping';

  const deptReturnPending =
    isWorkflowDept &&
    returned &&
    !(order.returnRecord?.confirmations[department]?.confirmed ?? false) &&
    (department === 'shipping' || !awaitingShippingReceive);

  const driverDocsRejectedPending = Boolean(
    !hideReturnForCurrentDept &&
      order.driverDelivery?.financeRejected &&
      !order.driverDelivery?.sentToFinance
  );

  const isSnappSelected = order.driverName === SNAPP_DRIVER_NAME;

  const handleDeliveryClick = () => {
    if (!order.driverName) {
      onDriverMissingWarning(order.code);
      return;
    }
    if (isSnappSelected) {
      if (!snappTime.trim()) {
        setSnappError('لطفاً ساعت ارسال را وارد کنید.');
        return;
      }
      if (!snappDriverName.trim()) {
        setSnappError('لطفاً نام راننده اسنپ را وارد کنید.');
        return;
      }
      if (!snappDriverPhone.trim()) {
        setSnappError('لطفاً شماره تلفن راننده اسنپ را وارد کنید.');
        return;
      }
      setSnappError('');
      onSubmitSnappDelivery?.(order.id, {
        dispatchTime: snappTime.trim(),
        driverName: snappDriverName.trim(),
        driverPhone: snappDriverPhone.trim(),
      });
      return;
    }
    onOpenDelivery(order);
  };

  const getFinanceStatusText = () => {
    if (returnedToSales) {
      const src = order.salesReturn
        ? ALL_DEPARTMENT_LABELS[order.salesReturn.source]
        : '';
      return {
        text: src ? `برگشت‌خورده به فروش (${src})` : 'برگشت‌خورده به فروش',
        className: 'text-amber-800',
      };
    }
    if (pendingManagement) {
      return { text: 'در انتظار تایید مدیریت', className: 'text-amber-700' };
    }
    if (rejected) {
      const src = order.rejection ? DEPARTMENT_LABELS[order.rejection.source] : '';
      return { text: `رد شده (${src})`, className: 'text-red-700' };
    }
    if (returned) {
      const returnConfirmed = Boolean(order.returnRecord?.confirmations.finance.confirmed);
      if (isPartialReturn) {
        const docsVerified = Boolean(order.driverDelivery?.financeVerified);
        const docsPending = Boolean(
          order.driverDelivery?.sentToFinance && !order.driverDelivery?.financeVerified
        );

        if (returnConfirmed && docsVerified) {
          return {
            text: 'مرجوعی و بار تحویل‌داده‌شده هر دو تایید شدند',
            className: 'text-emerald-700',
          };
        }
        if (awaitingShippingReceive) {
          if (docsPending) {
            return {
              text: 'مدارک بار تحویلی آماده تایید · مرجوعی در انتظار تحویل به ارسال',
              className: 'text-amber-700',
            };
          }
          if (docsVerified) {
            return {
              text: 'بار تحویلی تایید شد · مرجوعی در انتظار تحویل به ارسال',
              className: 'text-amber-700',
            };
          }
          return {
            text: 'مرجوعی جزئی — در انتظار تحویل به ارسال و مدارک راننده',
            className: 'text-amber-700',
          };
        }
        if (!returnConfirmed && docsPending) {
          return {
            text: 'مرجوعی و مدارک بار تحویلی — هر دو نیازمند تایید',
            className: 'text-red-700',
          };
        }
        if (!returnConfirmed && docsVerified) {
          return {
            text: 'بار تحویلی تایید شد · مرجوعی نیازمند تایید صدور فاکتور',
            className: 'text-red-700',
          };
        }
        if (!returnConfirmed) {
          return {
            text: 'مرجوعی نیازمند تایید · در انتظار مدارک بار تحویلی',
            className: 'text-red-700',
          };
        }
        if (docsPending) {
          return {
            text: 'مرجوعی تایید شد · مدارک بار تحویلی آماده بررسی',
            className: 'text-emerald-700',
          };
        }
        if (driverDocsRejectedPending) {
          return {
            text: 'مرجوعی تایید شد · مدارک بار تحویلی رد شد (عکس مجدد)',
            className: 'text-red-700',
          };
        }
        return {
          text: 'مرجوعی تایید شد · در انتظار مدارک بار تحویلی راننده',
          className: 'text-amber-700',
        };
      }

      if (awaitingShippingReceive) {
        return {
          text: 'مرجوعی از راننده — در انتظار تحویل بار در ارسال',
          className: 'text-amber-700',
        };
      }
      return returnConfirmed
        ? { text: 'مرجوعی کل تایید شده (صدور فاکتور)', className: 'text-emerald-700' }
        : { text: 'مرجوع شده — در انتظار تایید صدور فاکتور', className: 'text-red-700' };
    }
    if (driverDocsRejectedPending) {
      return {
        text: order.isInPersonSale
          ? 'مدارک فروش حضوری رد شد — در انتظار عکس مجدد'
          : 'مدارک راننده رد شد — در انتظار عکس مجدد',
        className: 'text-red-700',
      };
    }
    if (order.snappDelivery) {
      return order.snappDelivery.financeVerified
        ? {
            text: `ارسال با اسنپ تایید شد (${order.snappDelivery.driverName})`,
            className: 'text-emerald-700',
          }
        : {
            text: `ارسال با اسنپ (ساعت ${order.snappDelivery.dispatchTime}) — آماده تایید`,
            className: 'text-emerald-700',
          };
    }
    if (!hideReturnForCurrentDept && order.driverDelivery?.sentToFinance) {
      if (order.isInPersonSale) {
        return order.driverDelivery.financeVerified
          ? { text: 'فروش حضوری · مدارک تایید شد', className: 'text-emerald-700' }
          : { text: 'فروش حضوری · مدارک آماده بررسی', className: 'text-emerald-700' };
      }
      return order.driverDelivery.financeVerified
        ? { text: 'مدارک تحویل راننده تایید شد', className: 'text-emerald-700' }
        : { text: 'مدارک تحویل دریافت شد (آماده بررسی)', className: 'text-emerald-700' };
    }
    if (discrepancy) {
      return { text: 'در انتظار تایید مجدد (اصلاح وزن)', className: 'text-amber-700' };
    }
    if (awaitingFinanceIssue) {
      return { text: 'در انتظار صدور فاکتور', className: 'text-[#0f5864]' };
    }
    if (financeApproved) {
      return { text: 'تایید شده', className: 'text-emerald-700' };
    }
    return { text: 'در انتظار تولید', className: 'text-slate-500' };
  };

  const financeStatus = getFinanceStatusText();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`جزئیات سفارش ${order.code}`}
      className="no-print fixed inset-0 z-40 bg-slate-900/55 backdrop-blur-[1.5px] flex items-end sm:items-center justify-center p-0 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full max-w-[840px] rounded-t-2xl sm:rounded-xl border-t sm:border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[93dvh] sm:max-h-[90vh]">
        {/* Mobile Drag Handle */}
        <div className="sm:hidden pt-2 pb-1 flex justify-center bg-slate-50 shrink-0">
          <span className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        {/* Top Priority Banner inside Modal */}
        {returnedToSales && (
          <div className="px-4 sm:px-5 py-2.5 bg-amber-600 text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0">
            <span className="inline-flex items-center gap-2">
              <Undo2 className="w-4 h-4 shrink-0" />
              سفارش برگشت‌خورده به کارشناس فروش
              {order.salesReturn
                ? ` (از ${ALL_DEPARTMENT_LABELS[order.salesReturn.source]})`
                : ''}
            </span>
            <span className="tabular-nums opacity-95">کد {order.code}</span>
          </div>
        )}

        {pendingManagement && (
          <div
            className={`px-4 sm:px-5 py-2.5 text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0 ${
              order.customerStanding === 'red' || order.customerStanding === 'black'
                ? 'bg-red-600'
                : 'bg-amber-600'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              در انتظار تایید اعتباری مدیریت پیش از ارسال به بخش تولید
            </span>
            <span className="tabular-nums opacity-95">کد {order.code}</span>
          </div>
        )}

        {deptReturnPending && (
          <div className="px-4 sm:px-5 py-2.5 bg-red-600 text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0">
            <span className="inline-flex items-center gap-2">
              <RotateCcw className="w-4 h-4 shrink-0" />
              سفارش مرجوعی — نیازمند تایید در {DEPARTMENT_LABELS[department]}
            </span>
            <span className="tabular-nums opacity-95">کد {order.code}</span>
          </div>
        )}

        {department === 'production' && inProduction && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#0f5864] text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0">
            <span className="inline-flex items-center gap-2">
              <Zap className="w-4 h-4 shrink-0" />
              در پروسه تولید — ثبت وزن اقلام
            </span>
            <span className="tabular-nums opacity-95 font-medium">
              توزین: {weighedCount} از {order.items.length} قلم
            </span>
          </div>
        )}

        {department === 'finance' && discrepancy && (
          <div className="px-4 sm:px-5 py-2.5 bg-amber-600 text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0">
            <span className="inline-flex items-center gap-2">
              <Scale className="w-4 h-4 shrink-0" />
              اولویت فوری — مغایرت وزن از ارسال (نیازمند تایید مجدد)
            </span>
            <span className="tabular-nums opacity-95">کد {order.code}</span>
          </div>
        )}

        {department === 'finance' && awaitingFinanceIssue && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#0f5864] text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0">
            <span className="inline-flex items-center gap-2">
              <Zap className="w-4 h-4 shrink-0" />
              آماده صدور فاکتور
            </span>
            <span className="tabular-nums opacity-95 font-medium">
              مبلغ: {formatRial(orderTotal)}
            </span>
          </div>
        )}

        {department === 'shipping' && shippingReadyToDispatch && (
          <div className="px-4 sm:px-5 py-2.5 bg-[#0f5864] text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0">
            <span className="inline-flex items-center gap-2">
              <Zap className="w-4 h-4 shrink-0" />
              اولویت ارسال — تایید تولید انجام شد · آماده تایید وزن و ارسال به راننده
            </span>
            <span className="opacity-95 font-medium">بازه {order.deliverySlot}</span>
          </div>
        )}

        {department === 'shipping' && inProduction && (
          <div className="px-4 sm:px-5 py-2.5 bg-amber-600 text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0">
            <span className="inline-flex items-center gap-2">
              <Truck className="w-4 h-4 shrink-0" />
              در حال تولید — امکان تعیین راننده فعال است؛ تایید وزن و ارسال پس از تایید نهایی تولید فعال می‌شود
            </span>
            <span className="opacity-95 font-medium">
              {getStatusLabel(order.status)}
            </span>
          </div>
        )}

        {department === 'shipping' && (pendingManagement || discrepancy) && (
          <div className="px-4 sm:px-5 py-2.5 bg-slate-700 text-white flex flex-wrap items-center justify-between gap-2 text-xs font-bold shrink-0">
            <span className="inline-flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              {discrepancy
                ? 'حالت فقط مشاهده — مغایرت وزن در حال بررسی توسط واحد صدور فاکتور است'
                : 'حالت فقط مشاهده — این سفارش هنوز به بخش تولید وارد نشده است'}
            </span>
            <span className="opacity-90 font-medium">
              {getStatusLabel(order.status)}
            </span>
          </div>
        )}

        {/* Modal Header */}
        <div
          className={`px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 flex items-start justify-between gap-3 shrink-0 ${
            rejected || returned ? 'bg-red-50/70' : 'bg-slate-50'
          }`}
        >
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-x-6 gap-y-2 flex-1 min-w-0">
            {access.canView('field_order_code') && (
              <div className="text-[13px]">
                <span className="block text-[11px] text-slate-500 mb-0.5">کد سفارش</span>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`tabular-nums text-base sm:text-lg font-bold ${
                      rejected || returned ? 'text-red-700' : 'text-[#0056b3]'
                    }`}
                  >
                    {order.code}
                  </span>
                  <OrderFulfillmentBadge type={fulfillmentType} />
                </div>
              </div>
            )}

            {department !== 'finance' && access.canView('field_delivery_slot') && (
              <div className="text-[13px]">
                <span className="block text-[11px] text-slate-500 mb-0.5">بازه ارسال</span>
                <span className="font-bold text-slate-900">{order.deliverySlot}</span>
              </div>
            )}

            {(department === 'finance' ||
              department === 'sales' ||
              department === 'management') && (
              <>
                {access.canView('field_customer_name') && (
                  <div className="text-[13px] min-w-0">
                    <span className="block text-[11px] text-slate-500 mb-0.5">
                      {order.isInPersonSale
                        ? 'مشتری فروش حضوری'
                        : 'طرف حساب و وضعیت اعتباری'}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onOpenCustomerProfile && !order.isInPersonSale ? (
                        <button
                          type="button"
                          onClick={() => onOpenCustomerProfile(order)}
                          title="مشاهده پروفایل طرف حساب"
                          className="group inline-flex items-center gap-1 max-w-full font-bold text-[#0f5864] hover:text-[#083942] underline decoration-[#0f5864]/40 hover:decoration-[#083942] underline-offset-4 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0f5864] rounded"
                        >
                          <span className="truncate">{order.customerName}</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-70 group-hover:opacity-100 transition-opacity" />
                        </button>
                      ) : (
                        <span className="font-bold text-slate-900 truncate max-w-full">
                          {order.customerName}
                        </span>
                      )}
                      {!order.isInPersonSale && (
                        <CreditStandingTag
                          standing={order.customerStanding}
                          standingLabel={order.customerStandingLabel}
                          size="xs"
                        />
                      )}
                    </div>
                  </div>
                )}
                {access.canView('field_order_status') && (
                  <div className="text-[13px] col-span-2 sm:col-span-1">
                    <span className="block text-[11px] text-slate-500 mb-0.5">وضعیت</span>
                    <span className={`font-bold text-xs sm:text-[13px] ${financeStatus.className}`}>
                      {department === 'sales' || department === 'management'
                        ? getStatusLabel(order.status)
                        : financeStatus.text}
                    </span>
                  </div>
                )}
                {access.canView('field_order_total') && (
                  <div className="text-[13px]">
                    <span className="block text-[11px] text-slate-500 mb-0.5">
                      {returned ? 'مبلغ خالص' : 'مبلغ کل فاکتور'}
                    </span>
                    <span className="tabular-nums font-bold text-[#0f5864]">
                      {formatRial(returned ? netAfterReturn : orderTotal)}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {access.canView('action_print') && (
              <button
                type="button"
                disabled={!access.canEdit('action_print')}
                onClick={() => onPrintSingle(order.id)}
                title="پرینت سفارش"
                className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap"
              >
                <Printer className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">پرینت</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن جزئیات سفارش"
              className="w-10 h-10 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="overflow-y-auto flex-1 divide-y divide-slate-200">
          {/* Returned to Sales Alert */}
          {returnedToSales && order.salesReturn && (
            <div className="px-4 sm:px-5 py-3 bg-amber-50 text-amber-950 text-xs sm:text-[13px] flex items-start gap-2.5">
              <Undo2 className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
              <div className="space-y-0.5 leading-relaxed">
                <div>
                  این سفارش توسط{' '}
                  <strong>{ALL_DEPARTMENT_LABELS[order.salesReturn.source]}</strong>{' '}
                  در زمان <span className="tabular-nums">{order.salesReturn.timestamp}</span> به بخش کارشناس فروش برگشت داده شده است.
                </div>
                <div>
                  <strong>علت برگشت:</strong> {order.salesReturn.reason}
                </div>
              </div>
            </div>
          )}

          {/* Rejection Alert */}
          {rejected && order.rejection && (
            <div className="px-4 sm:px-5 py-3 bg-red-100 text-red-900 text-xs sm:text-[13px] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-700 mt-0.5" />
              <span className="leading-relaxed">
                سفارش توسط <strong>{DEPARTMENT_LABELS[order.rejection.source]}</strong> رد شد — دلیل:{' '}
                <strong>{order.rejection.reason}</strong>
              </span>
            </div>
          )}

          {/* Management Credit Approval Record Notice */}
          {order.managementApproval?.approved &&
            (department === 'finance' ||
              department === 'management' ||
              department === 'sales') && (
              <div className="px-4 sm:px-5 py-2.5 bg-emerald-50 text-emerald-900 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  تایید اعتباری مدیریت ثبت شده ({order.managementApproval.approvedBy} — {order.managementApproval.approvedAt})
                </span>
                {order.managementApproval.note && (
                  <span className="text-emerald-800">{order.managementApproval.note}</span>
                )}
              </div>
            )}

          {/* Fulfillment Allocation Guardrail Banner for Production & Shipping */}
          {(department === 'production' || department === 'shipping') && (
            isPreOrder ? (
              <div className="px-4 sm:px-5 py-3 bg-violet-50 text-violet-950 text-xs sm:text-[13px] flex items-start gap-2.5 border-b border-violet-200">
                <Hourglass className="w-4 h-4 shrink-0 text-violet-700 mt-0.5" />
                <div className="space-y-0.5 leading-relaxed">
                  <div className="font-bold text-violet-900">
                    سفارش پیش‌سفارش — احتیاط در تخصیص بار موجود
                  </div>
                  <div className="text-violet-800">
                    در زمان ثبت این سفارش حداقل یک قلم موجودی قابل فروش کافی نداشته است. لطفاً پیش از توزین، بسته‌بندی یا ارسال اطمینان حاصل کنید بار موجود مشتریان «فروش قطعی» اشتباهاً برای این سفارش مصرف نشود.
                  </div>
                </div>
              </div>
            ) : (
              <div className="px-4 sm:px-5 py-2.5 bg-emerald-50 text-emerald-950 text-xs flex items-center gap-2 border-b border-emerald-200">
                <PackageCheck className="w-4 h-4 shrink-0 text-emerald-700" />
                <span className="font-bold text-emerald-900">
                  فروش قطعی — در زمان ثبت سفارش موجودی قابل فروش مثبت بوده است (تخصیص و بسته‌بندی از موجودی تاییدشده مجاز است).
                </span>
              </div>
            )
          )}

          {/* Production Notes (also shown in Sales & Management full view) */}
          {(department === 'production' ||
            department === 'sales' ||
            department === 'management') &&
            access.canView('field_notes') && (
              <div className="px-4 sm:px-5 py-3 bg-amber-50/90 text-amber-950 text-xs sm:text-[13px] leading-relaxed">
                <strong>توضیحات تولید و سفارش:</strong> {order.notes}
              </div>
            )}

          {/* Finance / Sales / Management Contact & Audio + Discrepancy Alert */}
          {(department === 'finance' ||
            department === 'sales' ||
            department === 'management') && (
            <>
              {order.isInPersonSale && (
                <div className="px-4 sm:px-5 py-3 bg-[#eef2f9]/80 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-700">
                  <span className="inline-flex items-center gap-1.5 font-bold text-[#0f5864]">
                    <Store className="w-4 h-4 shrink-0" />
                    ثبت‌شده از بخش فروش حضوری
                  </span>
                  <span>
                    نحوه خرید (دستی):{' '}
                    <strong className="text-slate-900">
                      {order.inPersonPaymentMethod || 'ثبت‌نشده'}
                    </strong>
                  </span>
                  {order.notes && (
                    <span>
                      توضیحات: <strong className="text-slate-900">{order.notes}</strong>
                    </span>
                  )}
                </div>
              )}

              {(access.canView('field_customer_phone') ||
                access.canView('field_call_recording')) &&
                (order.customerPhone || order.callDurationSeconds > 0 || ((department === 'sales' || department === 'management') && order.driverName)) && (
                <div className="px-4 sm:px-5 py-3 bg-[#eef2f9]/60 flex flex-wrap items-center gap-3">
                  {access.canView('field_customer_phone') && order.customerPhone && (
                    <a
                      href={`tel:${order.customerPhone.replace(/[^0-9+]/g, '')}`}
                      onClick={() => onCallCustomer(order)}
                      className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-2 rounded-xl sm:rounded-md text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      تماس با مشتری
                      <span dir="ltr" className="tabular-nums opacity-90">
                        ({order.customerPhone})
                      </span>
                    </a>
                  )}
                  {access.canView('field_call_recording') &&
                    order.callDurationSeconds > 0 && (
                      <AudioRecordingPlayer
                        orderCode={order.code}
                        durationSeconds={order.callDurationSeconds}
                      />
                    )}
                  {(department === 'sales' || department === 'management') &&
                    order.driverName && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                        <Truck className="w-3.5 h-3.5 shrink-0" />
                        راننده: {order.driverName}
                      </span>
                    )}
                </div>
              )}

              {discrepancy && order.discrepancy && access.canView('field_revised_weight') && (
                <div className="px-4 sm:px-5 py-3 bg-amber-50 text-amber-950 text-xs sm:text-[13px] flex items-start gap-2.5">
                  <Scale className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
                  <div className="space-y-1">
                    <div>
                      <strong>ارجاع از واحد ارسال (مغایرت وزن):</strong> {order.discrepancy.note}
                    </div>
                    <div className="tabular-nums text-xs text-amber-800">
                      {order.discrepancy.changes
                        .map((c) => `${c.productName}: ${c.oldWeight}kg ← ${c.newWeight}kg`)
                        .join(' · ')}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Shipping, Sales & Management Delivery Address */}
          {(department === 'shipping' ||
            department === 'sales' ||
            department === 'management') &&
            access.canView('field_address') && (
              <div className="px-4 sm:px-5 py-3 bg-slate-50/70">
                <div className="flex items-start gap-2 bg-white border border-dashed border-slate-300 rounded-xl px-3.5 py-3 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                  <MapPin className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>آدرس تحویل ({order.district}):</strong> {order.address}
                  </span>
                </div>
              </div>
            )}

          {/* Department-Specific Items (Mobile Stacked Cards + Desktop Table) */}
          <div className="bg-white">
            {/* PRODUCTION ITEMS */}
            {department === 'production' && (
              <>
                {/* Mobile Card List (Easy Touch Targets) */}
                <div className={`sm:hidden divide-y divide-slate-100 ${rejected ? 'opacity-60' : ''}`}>
                  {order.items.map((item) => {
                    const weighed = item.producedWeight !== null;
                    const outOfStock = isProductOutOfStock(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`p-4 flex flex-col gap-3 transition-colors ${
                          weighed
                            ? 'bg-emerald-50/85'
                            : outOfStock
                              ? 'bg-red-50/50 border-r-4 border-r-red-500'
                              : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              {outOfStock && (
                                <span
                                  aria-label="ناموجود در انبار"
                                  title="موجودی این کالا در انبار صفر است"
                                  className="w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-red-200 shrink-0"
                                />
                              )}
                              <span
                                className={`text-sm font-bold ${
                                  weighed
                                    ? 'text-emerald-950'
                                    : outOfStock
                                      ? 'text-red-950'
                                      : 'text-slate-900'
                                }`}
                              >
                                {item.productName}
                              </span>
                              {outOfStock && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold whitespace-nowrap">
                                  ناموجود در انبار
                                </span>
                              )}
                            </div>
                            <div
                              className={`tabular-nums text-xs mt-1 ${
                                weighed ? 'text-emerald-800/80' : 'text-slate-500'
                              }`}
                            >
                              مقدار درخواستی:{' '}
                              <strong className={weighed ? 'text-emerald-950' : 'text-slate-800'}>
                                {formatWeight(item.requestedWeight)}
                              </strong>
                            </div>
                            {item.notes && (
                              <div className="mt-1 text-[11px] text-amber-800 bg-amber-50/80 border border-amber-200 rounded px-2 py-0.5 leading-snug">
                                توضیح محصول: {item.notes}
                              </div>
                            )}
                          </div>
                          {weighed && (
                            <span className="tabular-nums inline-flex items-center gap-1 bg-white/90 text-emerald-800 border border-emerald-300 px-2.5 py-1 rounded-lg text-xs font-bold shrink-0">
                              <Check className="w-3.5 h-3.5" />
                              {formatWeight(item.producedWeight!)}
                            </span>
                          )}
                        </div>

                        {returned && item.returnedWeight > 0 && (
                          <div className="tabular-nums text-xs font-bold text-red-700">
                            مقدار مرجوعی: {formatWeight(item.returnedWeight)}
                          </div>
                        )}

                        {weighed ? (
                          inProduction && (
                            <button
                              type="button"
                              onClick={() => onOpenWeight(order, item)}
                              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white/90 text-[#0f5864] border border-emerald-200 active:scale-[0.99] transition-all"
                            >
                              <Edit3 className="w-4 h-4" />
                              ویرایش وزن ثبت‌شده
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={!inProduction}
                            onClick={() => onOpenWeight(order, item)}
                            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-emerald-600 text-white active:scale-[0.99] disabled:bg-slate-100 disabled:text-slate-400 disabled:border disabled:border-slate-200 disabled:cursor-not-allowed transition-all"
                          >
                            <Scale className="w-4 h-4" />
                            ثبت وزن محصول
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className={`w-full border-collapse text-[13px] ${rejected ? 'opacity-60' : ''}`}>
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500">
                        <th className="text-right font-normal px-5 py-2.5">نام محصول</th>
                        <th className="text-right font-normal px-5 py-2.5">مقدار درخواستی</th>
                        <th className="text-right font-normal px-5 py-2.5">وضعیت / اقدام</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order.items.map((item) => {
                        const weighed = item.producedWeight !== null;
                        const outOfStock = isProductOutOfStock(item.id);
                        return (
                          <tr
                            key={item.id}
                            className={`transition-colors ${
                              weighed
                                ? 'bg-emerald-50/85 hover:bg-emerald-100/70'
                                : outOfStock
                                  ? 'bg-red-50/45 hover:bg-red-50/80'
                                  : 'hover:bg-slate-50/60'
                            }`}
                          >
                            <td
                              className={`px-5 py-3 font-medium ${
                                !weighed && outOfStock
                                  ? 'border-r-4 border-r-red-500 text-red-950 font-semibold'
                                  : weighed
                                    ? 'text-emerald-950 font-semibold'
                                    : 'text-slate-900'
                              }`}
                            >
                              <div className="inline-flex items-center gap-2 flex-wrap">
                                {outOfStock && (
                                  <span
                                    aria-label="ناموجود در انبار"
                                    title="موجودی این کالا در انبار صفر است"
                                    className="w-2.5 h-2.5 rounded-full bg-red-600 ring-2 ring-red-200 shrink-0"
                                  />
                                )}
                                <span>{item.productName}</span>
                                {outOfStock && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold whitespace-nowrap">
                                    ناموجود در انبار
                                  </span>
                                )}
                              </div>
                              {item.notes && (
                                <div className="mt-1 text-[11px] font-normal text-amber-800 bg-amber-50/80 border border-amber-200 rounded px-2 py-0.5 inline-block">
                                  توضیح: {item.notes}
                                </div>
                              )}
                            </td>
                            <td
                              className={`tabular-nums px-5 py-3 ${
                                weighed ? 'text-emerald-900 font-medium' : 'text-slate-700'
                              }`}
                            >
                              {formatWeight(item.requestedWeight)}
                            </td>
                            <td className="px-5 py-3">
                              {weighed ? (
                                <div className="inline-flex items-center gap-2 flex-wrap">
                                  <span className="tabular-nums inline-flex items-center gap-1.5 bg-white/90 text-emerald-800 border border-emerald-300 px-3 py-1 rounded text-xs font-medium">
                                    <Check className="w-3.5 h-3.5" />
                                    تحویل داده شده ({formatWeight(item.producedWeight!)})
                                  </span>
                                  {returned && item.returnedWeight > 0 && (
                                    <span className="tabular-nums text-xs font-bold text-red-700">
                                      (مرجوعی: {formatWeight(item.returnedWeight)})
                                    </span>
                                  )}
                                  {inProduction && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenWeight(order, item)}
                                      title="ویرایش وزن"
                                      className="text-emerald-700/70 hover:text-[#0f5864] p-1.5 rounded transition-colors"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!inProduction}
                                  onClick={() => onOpenWeight(order, item)}
                                  className="px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-700 hover:text-white disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed whitespace-nowrap"
                                >
                                  ثبت وزن محصول
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* FINANCE, SALES & MANAGEMENT FULL ITEMS */}
            {(department === 'finance' ||
              department === 'sales' ||
              department === 'management') && (
              <>
                {/* Mobile Card List */}
                <div className={`sm:hidden divide-y divide-slate-100 ${rejected ? 'opacity-60' : ''}`}>
                  {order.items.map((item) => {
                    const hasRevision =
                      item.revisedWeight !== null &&
                      item.previousWeightBeforeDiscrepancy !== null;
                    const weightForCalc = getFinanceWeight(item);

                    return (
                      <div key={item.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {item.productName}
                          </span>
                          <span className="tabular-nums text-xs font-bold text-[#0f5864] shrink-0">
                            {formatRial(calculateItemTotal(item))}
                          </span>
                        </div>
                        {item.notes && (
                          <div className="text-[11px] text-amber-800 bg-amber-50/80 border border-amber-200 rounded px-2 py-0.5 leading-snug">
                            توضیح: {item.notes}
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 tabular-nums">
                          <div>
                            درخواستی: <strong className="text-slate-800">{formatWeight(item.requestedWeight)}</strong>
                          </div>
                          <div>
                            فی واحد: <strong className="text-slate-800">{new Intl.NumberFormat('fa-IR').format(item.unitPrice)}</strong>
                          </div>
                          <div className="col-span-2">
                            وزن تحویلی:{' '}
                            {hasRevision ? (
                              <span className="inline-flex items-center gap-1.5 flex-wrap">
                                <span className="line-through text-red-600">
                                  {formatWeight(item.previousWeightBeforeDiscrepancy!)}
                                </span>
                                <span className="bg-amber-50 text-amber-800 border border-amber-200 font-bold px-1.5 py-0.5 rounded">
                                  {formatWeight(item.revisedWeight!)} (اصلاحی)
                                </span>
                              </span>
                            ) : item.producedWeight !== null ? (
                              <strong className="text-slate-900">
                                {formatWeight(item.producedWeight)}
                              </strong>
                            ) : (
                              <span className="text-slate-400">
                                در انتظار توزین ({formatWeight(weightForCalc)} تخمینی)
                              </span>
                            )}
                          </div>
                          {isPartialReturn && (
                            <div className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                              {item.returnedWeight > 0 && (
                                <span className="font-bold text-red-700">
                                  مرجوعی: {formatWeight(item.returnedWeight)}
                                </span>
                              )}
                              <span className="font-bold text-emerald-700">
                                تحویل خالص به مشتری:{' '}
                                {formatWeight(
                                  Math.max(0, getShippingWeight(item) - item.returnedWeight)
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className={`w-full border-collapse text-[13px] ${rejected ? 'opacity-60' : ''}`}>
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500">
                        <th className="text-right font-normal px-5 py-2.5">نام محصول</th>
                        <th className="text-right font-normal px-5 py-2.5">مقدار درخواستی</th>
                        <th className="text-right font-normal px-5 py-2.5">مقدار تحویل شده (تولید / اصلاحی)</th>
                        <th className="text-right font-normal px-5 py-2.5">قیمت واحد (ریال)</th>
                        <th className="text-right font-normal px-5 py-2.5">مبلغ کل ردیف</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order.items.map((item) => {
                        const hasRevision =
                          item.revisedWeight !== null &&
                          item.previousWeightBeforeDiscrepancy !== null;
                        const weightForCalc = getFinanceWeight(item);

                        return (
                          <tr key={item.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-3 font-medium text-slate-900">
                              <div>{item.productName}</div>
                              {item.notes && (
                                <div className="mt-1 text-[11px] font-normal text-amber-800 bg-amber-50/80 border border-amber-200 rounded px-2 py-0.5 inline-block">
                                  توضیح: {item.notes}
                                </div>
                              )}
                            </td>
                            <td className="tabular-nums px-5 py-3 text-slate-600">
                              {formatWeight(item.requestedWeight)}
                            </td>
                            <td className="tabular-nums px-5 py-3">
                              {hasRevision ? (
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="line-through text-red-600 text-xs">
                                    {formatWeight(item.previousWeightBeforeDiscrepancy!)}
                                  </span>
                                  <span className="bg-amber-50 text-amber-800 border border-amber-200 font-bold px-2 py-0.5 rounded text-xs">
                                    {formatWeight(item.revisedWeight!)} (اصلاحی ارسال)
                                  </span>
                                </div>
                              ) : item.producedWeight !== null ? (
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                  <span className="font-semibold text-slate-900">
                                    {formatWeight(item.producedWeight)}
                                  </span>
                                  {returned && item.returnedWeight > 0 && (
                                    <span className="text-xs font-bold text-red-700">
                                      (مرجوعی: {formatWeight(item.returnedWeight)})
                                    </span>
                                  )}
                                  {isPartialReturn && (
                                    <span className="text-xs font-bold text-emerald-700">
                                      (تحویل خالص:{' '}
                                      {formatWeight(
                                        Math.max(
                                          0,
                                          getShippingWeight(item) - item.returnedWeight
                                        )
                                      )}
                                      )
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400 text-xs">
                                  در انتظار توزین تولید ({formatWeight(weightForCalc)} تخمینی)
                                </span>
                              )}
                            </td>
                            <td className="tabular-nums px-5 py-3 text-slate-700">
                              {new Intl.NumberFormat('fa-IR').format(item.unitPrice)}
                            </td>
                            <td className="tabular-nums px-5 py-3 font-semibold text-slate-900">
                              {formatRial(calculateItemTotal(item))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* SHIPPING ITEMS */}
            {department === 'shipping' && (
              <>
                {/* Mobile Card List */}
                <div className={`sm:hidden divide-y divide-slate-100 ${rejected ? 'opacity-60' : ''}`}>
                  {order.items.map((item) => {
                    const effectiveWeight = getShippingWeight(item);
                    const hasProducedWeight =
                      item.deliveredWeight !== null ||
                      item.revisedWeight !== null ||
                      item.producedWeight !== null;
                    const showRevisionDiff =
                      item.deliveredWeight === null &&
                      item.revisedWeight !== null &&
                      item.previousWeightBeforeDiscrepancy !== null;

                    return (
                      <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900">
                            {item.productName}
                          </div>
                          <div className="tabular-nums text-xs text-slate-500 mt-0.5">
                            درخواستی: {formatWeight(item.requestedWeight)}
                          </div>
                          {item.notes && (
                            <div className="mt-1 text-[11px] text-amber-800 bg-amber-50/80 border border-amber-200 rounded px-2 py-0.5">
                              توضیح: {item.notes}
                            </div>
                          )}
                        </div>

                        <div className="tabular-nums text-left shrink-0">
                          <span className="block text-[10px] text-slate-500">تحویلی / واقعی</span>
                          {showRevisionDiff ? (
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="line-through text-red-600 text-xs">
                                {formatWeight(item.previousWeightBeforeDiscrepancy!)}
                              </span>
                              <span className="bg-amber-50 text-amber-800 border border-amber-200 font-bold px-2 py-0.5 rounded text-xs">
                                {formatWeight(item.revisedWeight!)}
                              </span>
                            </div>
                          ) : hasProducedWeight ? (
                            <span className="text-sm font-bold text-slate-900">
                              {formatWeight(effectiveWeight)}
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-slate-400">
                              در انتظار توزین تولید
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className={`w-full border-collapse text-[13px] ${rejected ? 'opacity-60' : ''}`}>
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500">
                        <th className="text-right font-normal px-5 py-2.5">نام محصول</th>
                        <th className="text-right font-normal px-5 py-2.5">مقدار درخواستی</th>
                        <th className="text-right font-normal px-5 py-2.5">مقدار تحویل شده (تولید / واقعی)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order.items.map((item) => {
                        const effectiveWeight = getShippingWeight(item);
                        const hasProducedWeight =
                          item.deliveredWeight !== null ||
                          item.revisedWeight !== null ||
                          item.producedWeight !== null;
                        const showRevisionDiff =
                          item.deliveredWeight === null &&
                          item.revisedWeight !== null &&
                          item.previousWeightBeforeDiscrepancy !== null;

                        return (
                          <tr key={item.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-3 font-medium text-slate-900">
                              <div>{item.productName}</div>
                              {item.notes && (
                                <div className="mt-1 text-[11px] font-normal text-amber-800 bg-amber-50/80 border border-amber-200 rounded px-2 py-0.5 inline-block">
                                  توضیح: {item.notes}
                                </div>
                              )}
                            </td>
                            <td className="tabular-nums px-5 py-3 text-slate-600">
                              {formatWeight(item.requestedWeight)}
                            </td>
                            <td className="tabular-nums px-5 py-3">
                              {showRevisionDiff ? (
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="line-through text-red-600 text-xs">
                                    {formatWeight(item.previousWeightBeforeDiscrepancy!)}
                                  </span>
                                  <span className="bg-amber-50 text-amber-800 border border-amber-200 font-bold px-2 py-0.5 rounded text-xs">
                                    {formatWeight(item.revisedWeight!)}
                                  </span>
                                </div>
                              ) : hasProducedWeight ? (
                                <span className="font-semibold text-slate-900">
                                  {formatWeight(effectiveWeight)}
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  در انتظار توزین تولید
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Dual Confirmation Summary for Partial Returns in Finance */}
          {department === 'finance' && isPartialReturn && (
            <div className="px-4 sm:px-5 py-4 bg-slate-50/90 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-[13px] font-bold text-slate-900">
                  وضعیت تایید دوگانه سفارش (مرجوعی جزئی + بار تحویل‌داده‌شده)
                </h4>
                <span className="text-[11px] font-semibold text-slate-500">
                  در مرجوعی جزئی، هر دو بخش باید مستقل توسط صدور فاکتور تایید شوند
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Returned portion status */}
                <div
                  className={`rounded-xl border p-3 space-y-1.5 ${
                    order.returnRecord?.confirmations.finance.confirmed
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : awaitingShippingReceive
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-red-50/70 border-red-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                      <RotateCcw className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      ۱. بخش مرجوعی
                    </span>
                    <span className="tabular-nums font-bold text-red-700">
                      {formatWeight(totalReturnedKg)}
                    </span>
                  </div>
                  <div className="tabular-nums text-xs text-slate-600">
                    کسر از فاکتور: <strong className="text-red-700">{formatRial(returnDeduction)}</strong>
                  </div>
                  <div className="text-[11px] font-bold pt-0.5">
                    {order.returnRecord?.confirmations.finance.confirmed ? (
                      <span className="text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        تایید شده توسط صدور فاکتور
                        {order.returnRecord.confirmations.finance.confirmedAt
                          ? ` (${order.returnRecord.confirmations.finance.confirmedAt})`
                          : ''}
                      </span>
                    ) : awaitingShippingReceive ? (
                      <span className="text-amber-800 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        در انتظار تحویل گرفتن و توزین بار مرجوعی در واحد ارسال
                      </span>
                    ) : (
                      <span className="text-red-700 inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        نیازمند تایید مرجوعی در کادر مرجوعی پایین
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. Delivered portion status */}
                <div
                  className={`rounded-xl border p-3 space-y-1.5 ${
                    order.driverDelivery?.financeVerified
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : order.driverDelivery?.sentToFinance
                        ? 'bg-emerald-50/40 border-emerald-300'
                        : driverDocsRejectedPending
                          ? 'bg-red-50/70 border-red-200'
                          : 'bg-amber-50/70 border-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                      <PackageCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      ۲. بار تحویل‌داده‌شده به مشتری
                    </span>
                    <span className="tabular-nums font-bold text-emerald-700">
                      {formatWeight(netDeliveredTotalKg)}
                    </span>
                  </div>
                  <div className="tabular-nums text-xs text-slate-600">
                    مبلغ خالص قابل پرداخت:{' '}
                    <strong className="text-[#0f5864]">{formatRial(netAfterReturn)}</strong>
                  </div>
                  <div className="text-[11px] font-bold pt-0.5">
                    {order.driverDelivery?.financeVerified ? (
                      <span className="text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        مدارک فاکتور و رسید تایید شد ({order.driverDelivery.financeVerifiedAt})
                      </span>
                    ) : order.driverDelivery?.sentToFinance ? (
                      <span className="text-emerald-800 inline-flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5 shrink-0" />
                        مدارک ارسال شده — آماده بررسی و تایید در کادر زیر
                      </span>
                    ) : driverDocsRejectedPending ? (
                      <span className="text-red-700 inline-flex items-center gap-1">
                        <CameraOff className="w-3.5 h-3.5 shrink-0" />
                        مدارک رد شد — در انتظار عکاسی مجدد راننده
                      </span>
                    ) : (
                      <span className="text-amber-800 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        در انتظار ارسال عکس فاکتور و رسید توسط راننده
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Snapp Dispatch Details (Direct from Shipping -> Finance, no photos/location needed) */}
          {(department === 'finance' ||
            department === 'shipping' ||
            department === 'sales') &&
            order.snappDelivery && (
              <div className="px-4 sm:px-5 py-4 bg-emerald-50/55 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <h4 className="text-[13px] font-bold text-emerald-950 inline-flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
                      ارسال از طریق اسنپ (بدون نیاز به عکس فاکتور، فیش واریزی و لوکیشن)
                    </h4>
                    <p className="text-xs text-emerald-800/85 tabular-nums">
                      زمان ثبت توسط ارسال: {order.snappDelivery.submittedAt}
                    </p>
                  </div>

                  {order.snappDelivery.financeVerified ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl sm:rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      تایید شده توسط صدور فاکتور ({order.snappDelivery.financeVerifiedAt})
                    </span>
                  ) : department === 'finance' && onVerifySnappDelivery ? (
                    <button
                      type="button"
                      onClick={() => onVerifySnappDelivery(order.id)}
                      className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl sm:rounded-md text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                    >
                      <CheckCheck className="w-4 h-4 shrink-0" />
                      تایید ارسال با اسنپ
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                      ارسال شده به بخش صدور فاکتور
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5">
                    <span className="block text-[11px] text-slate-500 mb-0.5">
                      ساعت ارسال
                    </span>
                    <span
                      dir="ltr"
                      className="tabular-nums font-bold text-slate-900 inline-block"
                    >
                      {order.snappDelivery.dispatchTime}
                    </span>
                  </div>
                  <div className="bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5">
                    <span className="block text-[11px] text-slate-500 mb-0.5">
                      نام راننده اسنپ
                    </span>
                    <span className="font-bold text-slate-900">
                      {order.snappDelivery.driverName}
                    </span>
                  </div>
                  <div className="bg-white border border-emerald-200 rounded-xl px-3.5 py-2.5">
                    <span className="block text-[11px] text-slate-500 mb-0.5">
                      شماره تلفن راننده
                    </span>
                    <a
                      href={`tel:${order.snappDelivery.driverPhone.replace(/[^0-9+]/g, '')}`}
                      dir="ltr"
                      className="tabular-nums font-bold text-[#0f5864] hover:underline inline-flex items-center gap-1"
                    >
                      {order.snappDelivery.driverPhone}
                      <Phone className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                </div>
              </div>
            )}

          {/* Driver-Submitted Delivery Photos in Invoice Issuance & Sales */}
          {(department === 'finance' || department === 'sales') &&
            !hideReturnForCurrentDept &&
            order.driverDelivery?.sentToFinance && (
            <div className="px-4 sm:px-5 py-4 bg-emerald-50/50 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-[13px] font-bold text-emerald-950 inline-flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-emerald-700 shrink-0" />
                    {order.isInPersonSale
                      ? 'مدارک فروش حضوری (عکس فاکتور و رسید پرداخت)'
                      : isPartialReturn
                        ? 'مدارک بار تحویل‌داده‌شده توسط راننده (باقی‌مانده پس از مرجوعی جزئی)'
                        : 'مدارک تحویل ارسال‌شده توسط راننده'}
                  </h4>
                  <p className="text-xs text-emerald-800/85 mt-0.5 tabular-nums">
                    زمان ارسال: {order.driverDelivery.completedAt}
                    {order.isInPersonSale && order.inPersonPaymentMethod
                      ? ` · نحوه خرید: ${order.inPersonPaymentMethod}`
                      : order.driverName
                        ? ` · راننده: ${order.driverName}`
                        : ''}
                    {isPartialReturn
                      ? ` · وزن تحویلی خالص: ${formatWeight(netDeliveredTotalKg)} · مبلغ خالص: ${formatRial(netAfterReturn)}`
                      : ''}
                  </p>
                </div>

                {order.driverDelivery.financeVerified ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl sm:rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {isPartialReturn
                      ? `بار تحویل‌داده‌شده تایید شد (${order.driverDelivery.financeVerifiedAt})`
                      : `تایید شده توسط صدور فاکتور (${order.driverDelivery.financeVerifiedAt})`}
                  </span>
                ) : department === 'finance' ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRejectDriverDocs(order)}
                      className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl sm:rounded-md text-xs font-bold bg-red-50 text-red-700 border border-red-300 hover:bg-red-600 hover:text-white transition-colors whitespace-nowrap"
                    >
                      <CameraOff className="w-4 h-4 shrink-0" />
                      رد مدارک و درخواست عکس مجدد
                    </button>
                    <button
                      type="button"
                      onClick={() => onVerifyDriverDocuments(order.id)}
                      className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl sm:rounded-md text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                    >
                      <CheckCheck className="w-4 h-4 shrink-0" />
                      {order.isInPersonSale
                        ? 'تایید مدارک فروش حضوری'
                        : isPartialReturn
                          ? 'تایید مدارک بار تحویل‌داده‌شده'
                          : 'تایید مدارک تحویل'}
                    </button>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                    در انتظار بررسی بخش صدور فاکتور
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {order.driverDelivery.invoicePhoto && (
                  <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <strong className="text-slate-800">عکس فاکتور</strong>
                      <span className="tabular-nums text-[11px] text-slate-500">
                        {order.driverDelivery.invoicePhoto.uploadedAt}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedDoc({
                          title: `عکس فاکتور سفارش ${order.code}`,
                          photo: order.driverDelivery!.invoicePhoto!,
                        })
                      }
                      className="group relative block w-full h-40 rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={order.driverDelivery.invoicePhoto.dataUrl}
                        alt={`عکس فاکتور سفارش ${order.code}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 transition-colors flex items-center justify-center">
                        <span className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/95 text-slate-900 text-xs font-semibold shadow-sm">
                          <Eye className="w-3.5 h-3.5" />
                          بزرگ‌نمایی
                        </span>
                      </span>
                    </button>
                  </div>
                )}

                {order.driverDelivery.paymentReceiptPhoto && (
                  <div className="bg-white border border-emerald-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <strong className="text-slate-800">عکس رسید پرداخت</strong>
                      <span className="tabular-nums text-[11px] text-slate-500">
                        {order.driverDelivery.paymentReceiptPhoto.uploadedAt}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setZoomedDoc({
                          title: `عکس رسید پرداخت سفارش ${order.code}`,
                          photo: order.driverDelivery!.paymentReceiptPhoto!,
                        })
                      }
                      className="group relative block w-full h-40 rounded-lg overflow-hidden border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={order.driverDelivery.paymentReceiptPhoto.dataUrl}
                        alt={`عکس رسید پرداخت سفارش ${order.code}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 transition-colors flex items-center justify-center">
                        <span className="sm:opacity-0 sm:group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/95 text-slate-900 text-xs font-semibold shadow-sm">
                          <Eye className="w-3.5 h-3.5" />
                          بزرگ‌نمایی
                        </span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Awaiting Driver Delivery Docs for Remaining Items on Partial Return */}
          {(department === 'finance' || department === 'sales') &&
            isPartialReturn &&
            !order.driverDelivery?.sentToFinance &&
            !driverDocsRejectedPending && (
              <div className="px-4 sm:px-5 py-4 bg-amber-50/75 space-y-1.5">
                <div className="flex items-start gap-2.5 text-amber-950">
                  <Camera className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-xs leading-relaxed">
                    <div className="font-bold text-amber-900">
                      در انتظار ارسال عکس فاکتور و رسید بخش تحویل‌داده‌شده توسط راننده
                    </div>
                    <p className="text-amber-900/90 tabular-nums">
                      از این سفارش مقدار <strong>{formatWeight(netDeliveredTotalKg)}</strong> به مبلغ خالص{' '}
                      <strong>{formatRial(netAfterReturn)}</strong> به مشتری تحویل داده می‌شود. پس از ثبت عکس فاکتور و رسید توسط راننده، امکان تایید بار تحویل‌داده‌شده در همین بخش فعال می‌شود.
                    </p>
                  </div>
                </div>
              </div>
            )}

          {/* Rejected Docs Awaiting Re-capture Notice in Finance */}
          {department === 'finance' && driverDocsRejectedPending && (
            <div className="px-4 sm:px-5 py-4 bg-red-50/90 space-y-2">
              <div className="flex items-start gap-2.5 text-red-900">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <div className="font-bold text-red-800">
                    {order.isInPersonSale
                      ? 'مدارک فروش حضوری رد شده و در صفحه فروش حضوری جهت ثبت عکس مجدد مشخص شده است'
                      : 'مدارک تحویل رد شده و در اولویت قرمز راننده جهت عکاسی مجدد قرار دارد'}
                  </div>
                  <div>
                    <strong>دلیل رد ثبت‌شده:</strong>{' '}
                    {order.driverDelivery?.financeRejectionReason}
                  </div>
                  <div className="text-red-700/90">
                    زمان رد: {order.driverDelivery?.financeRejectedAt}
                    {' · '}
                    {order.isInPersonSale
                      ? 'در انتظار بارگذاری عکس جدید و ارسال مجدد از بخش فروش حضوری'
                      : 'در انتظار ثبت عکس جدید و ارسال مجدد توسط راننده'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Return Resolution Box */}
          {returned && order.returnRecord && isWorkflowDept && (
            <ReturnResolutionBox
              returnRecord={order.returnRecord}
              currentDept={department}
              canEditConfirm={true}
              onConfirmReturn={() => onConfirmReturn(order.id, department)}
              onOpenShippingReceive={
                department === 'shipping' && onOpenShippingReturnReceive
                  ? () => onOpenShippingReturnReceive(order)
                  : undefined
              }
              extraSummary={
                department === 'finance' ? (
                  <div className="tabular-nums pt-1 text-xs text-red-900 flex flex-wrap gap-x-4 gap-y-1">
                    <span>
                      مبلغ اولیه فاکتور: <strong>{formatRial(orderTotal)}</strong>
                    </span>
                    <span>
                      کسر بابت مرجوعی:{' '}
                      <strong className="text-red-700">{formatRial(returnDeduction)}</strong>
                    </span>
                    <span>
                      مانده قابل پرداخت:{' '}
                      <strong className="text-[#0f5864]">{formatRial(netAfterReturn)}</strong>
                    </span>
                  </div>
                ) : undefined
              }
            />
          )}

          {returned &&
            order.returnRecord &&
            (department === 'sales' || department === 'management') && (
              <div className="px-4 sm:px-5 py-4 bg-red-50/70 space-y-2 text-xs text-red-900">
                <div className="font-bold inline-flex items-center gap-1.5 text-red-800">
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  گزارش مرجوعی ثبت‌شده ({order.returnRecord.timestamp})
                </div>
                <p className="leading-relaxed">
                  <strong>توضیحات مرجوعی:</strong> {order.returnRecord.notes}
                </p>
                <div className="tabular-nums flex flex-wrap gap-x-4 gap-y-1 pt-1">
                  <span>
                    مبلغ اولیه فاکتور: <strong>{formatRial(orderTotal)}</strong>
                  </span>
                  <span>
                    کسر بابت مرجوعی:{' '}
                    <strong className="text-red-700">{formatRial(returnDeduction)}</strong>
                  </span>
                  <span>
                    مانده خالص:{' '}
                    <strong className="text-[#0f5864]">{formatRial(netAfterReturn)}</strong>
                  </span>
                </div>
              </div>
            )}
        </div>

        {/* Sticky Modal Action Footer */}
        {/* SALES FOOTER */}
        {department === 'sales' && (
          <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-modal-safe shrink-0">
            <div className="text-xs text-slate-600">
              وضعیت فعلی:{' '}
              <strong className="text-slate-900">{getStatusLabel(order.status)}</strong>
              {' · '}
              جمع فاکتور:{' '}
              <strong className="tabular-nums text-[#0f5864]">
                {formatRial(returned ? netAfterReturn : orderTotal)}
              </strong>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                بستن
              </button>
              {returnedToSales && onEditReturnedOrder && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditReturnedOrder(order);
                  }}
                  className="min-h-[46px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-4 h-4 shrink-0" />
                  اصلاح فاکتور و ارسال مجدد
                </button>
              )}
            </div>
          </div>
        )}

        {/* MANAGEMENT FOOTER */}
        {department === 'management' && (
          <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-modal-safe shrink-0">
            <div className="text-xs text-slate-600">
              {pendingManagement
                ? 'این سفارش به‌دلیل وضعیت اعتباری مشتری منتظر تایید مدیریت پیش از ارسال به تولید است.'
                : `وضعیت فعلی: ${getStatusLabel(order.status)}`}
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                بستن
              </button>
              {pendingManagement && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenReturnToSales(order, 'management')}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl sm:rounded-md text-xs font-bold bg-amber-50 text-amber-900 border border-amber-400 hover:bg-amber-600 hover:text-white transition-colors whitespace-nowrap"
                  >
                    <Undo2 className="w-3.5 h-3.5 shrink-0" />
                    برگشت سفارش به فروش
                  </button>
                  {onApproveManagement && (
                    <button
                      type="button"
                      onClick={() => {
                        onApproveManagement(order.id);
                        onClose();
                      }}
                      className="min-h-[46px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      تایید مدیریت و ارسال به تولید
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* PRODUCTION FOOTER */}
        {department === 'production' && (
          <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-modal-safe shrink-0">
            <span className="text-xs text-slate-600 leading-snug">
              {returnedToSales
                ? 'این سفارش به بخش کارشناس فروش برگشت داده شده است و در انتظار اصلاح و ارسال مجدد می‌باشد.'
                : inProduction && !allItemsWeighed
                  ? `لطفاً وزن تمام اقلام را ثبت کنید (${weighedCount} از ${order.items.length}).`
                  : allItemsWeighed
                    ? 'تمامی اقلام توزین شده‌اند؛ آماده ارسال به صدور فاکتور.'
                    : ''}
            </span>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 flex-wrap justify-end">
              {!returnedToSales && (
                <button
                  type="button"
                  onClick={() => onOpenReturnToSales(order, 'production')}
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-sm sm:text-xs font-bold bg-amber-50 text-amber-800 border border-amber-400 rounded-xl sm:rounded-md hover:bg-amber-600 hover:text-white transition-colors whitespace-nowrap"
                >
                  <Undo2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                  برگشت سفارش به فروش
                </button>
              )}

              {inProduction && !allItemsWeighed && (
                <button
                  type="button"
                  onClick={() => onOpenReject(order, 'production')}
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-sm sm:text-xs font-semibold bg-red-50 text-red-700 border border-red-200 rounded-xl sm:rounded-md hover:bg-red-600 hover:text-white transition-colors whitespace-nowrap"
                >
                  <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  رد سفارش
                </button>
              )}

              {allItemsWeighed && (
                <button
                  type="button"
                  onClick={() => onCompleteProduction(order.id)}
                  className="min-h-[48px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-2 text-sm sm:text-xs font-bold bg-emerald-600 text-white rounded-xl sm:rounded-md hover:bg-emerald-700 transition-colors whitespace-nowrap"
                >
                  <CheckCheck className="w-4 h-4" />
                  تایید نهایی و ارسال به صدور فاکتور
                </button>
              )}

              {prodCompleted && (
                <span className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 text-xs font-semibold bg-slate-600 text-white rounded-xl sm:rounded-md whitespace-nowrap">
                  <CheckCheck className="w-4 h-4" />
                  تولید تکمیل و به صدور فاکتور ارسال شد
                </span>
              )}

              {rejected && (
                <span className="inline-flex items-center justify-center gap-1.5 bg-red-50 text-red-700 border border-red-200 px-3.5 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-xs font-bold">
                  <Ban className="w-4 h-4" />
                  سفارش رد شده است
                </span>
              )}
            </div>
          </div>
        )}

        {/* FINANCE FOOTER */}
        {department === 'finance' && (
          <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-modal-safe shrink-0">
            <div className="text-xs text-slate-600">
              جمع قابل پرداخت:{' '}
              <strong className="tabular-nums text-sm text-slate-900">
                {formatRial(returned ? netAfterReturn : orderTotal)}
              </strong>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 flex-wrap justify-end">
              {returnedToSales && (
                <span className="inline-flex items-center justify-center gap-1.5 bg-amber-50 text-amber-900 border border-amber-300 px-3.5 py-2 rounded-xl sm:rounded-md text-xs font-bold">
                  <Undo2 className="w-4 h-4 shrink-0" />
                  در انتظار اصلاح در بخش فروش
                </span>
              )}

              {financeApproved && (
                <span className="inline-flex items-center justify-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 px-3.5 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  {order.isInPersonSale
                    ? 'سفارش فروش حضوری (ثبت مستقیم)'
                    : 'تایید شده - ارسال به بخش ارسال'}
                </span>
              )}

              {rejected && (
                <span className="inline-flex items-center justify-center gap-1.5 bg-red-50 text-red-700 border border-red-200 px-3.5 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-xs font-bold">
                  <Ban className="w-4 h-4" />
                  رد شده توسط{' '}
                  {order.rejection ? DEPARTMENT_LABELS[order.rejection.source] : ''}
                </span>
              )}

              {!financeApproved && !rejected && !returned && !returnedToSales && (
                <>
                  <button
                    type="button"
                    disabled={!financeCanAct}
                    onClick={() => onOpenReject(order, 'finance')}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-sm sm:text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-600 hover:text-white disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    رد سفارش
                  </button>
                  <button
                    type="button"
                    disabled={!financeCanAct}
                    onClick={() => onApproveFinance(order.id)}
                    className="min-h-[48px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-sm sm:text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] disabled:bg-slate-300 disabled:text-slate-600 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    {financeCanAct ? (
                      <>
                        <Stamp className="w-4 h-4" />
                        {discrepancy ? 'تایید مجدد فاکتور اصلاحی' : 'تایید و صدور فاکتور'}
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        در انتظار اتمام تولید...
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* SHIPPING FOOTER */}
        {department === 'shipping' && (
          <>
            {returnedToSales && (
              <div className="px-4 sm:px-5 py-3.5 bg-amber-50 text-amber-900 border-t border-amber-200 text-xs sm:text-[13px] font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-modal-safe shrink-0">
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  فقط مشاهده — این سفارش به بخش کارشناس فروش برگشت داده شده و تا زمان اصلاح و تایید واحد صدور فاکتور امکان اقدام وجود ندارد.
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] sm:min-h-0 px-4 py-2 sm:py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  بستن
                </button>
              </div>
            )}

            {rejected && (
              <div className="px-4 sm:px-5 py-3.5 bg-red-50 text-red-800 border-t border-red-200 text-xs sm:text-[13px] font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-modal-safe shrink-0">
                <span className="inline-flex items-center gap-2">
                  <Ban className="w-4 h-4 shrink-0" />
                  این سفارش توسط{' '}
                  {order.rejection ? DEPARTMENT_LABELS[order.rejection.source] : 'واحد مربوطه'}{' '}
                  رد شده و ارسال آن لغو گردید (فقط مشاهده).
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] sm:min-h-0 px-4 py-2 sm:py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  بستن
                </button>
              </div>
            )}

            {discrepancy && (
              <div className="px-4 sm:px-5 py-3.5 bg-amber-50 text-amber-900 border-t border-amber-200 text-xs sm:text-[13px] font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-modal-safe shrink-0">
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  فقط مشاهده — مغایرت وزن ثبت شده و تا زمان تایید مجدد توسط واحد صدور فاکتور امکان اقدام در بخش ارسال وجود ندارد.
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] sm:min-h-0 px-4 py-2 sm:py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  بستن
                </button>
              </div>
            )}

            {order.status === 'pending_management_approval' && (
              <div className="px-4 sm:px-5 py-3.5 bg-slate-100 text-slate-800 border-t border-slate-200 text-xs sm:text-[13px] font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-modal-safe shrink-0">
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                  فقط مشاهده — این سفارش در انتظار تایید مدیریت است. پس از ورود به بخش تولید می‌توانید راننده را مشخص کنید.
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] sm:min-h-0 px-4 py-2 sm:py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-200/70 transition-colors whitespace-nowrap shrink-0"
                >
                  بستن
                </button>
              </div>
            )}

            {shippingCanAssignDriver && (
              <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col gap-3 pb-modal-safe shrink-0">
                <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5">
                  <label
                    htmlFor={`modal-driver-${order.id}`}
                    className="text-xs font-bold text-slate-700 whitespace-nowrap"
                  >
                    انتخاب راننده:
                  </label>
                  <select
                    id={`modal-driver-${order.id}`}
                    value={order.driverName}
                    onChange={(e) => {
                      onSelectDriver(order.id, e.target.value);
                      setSnappError('');
                    }}
                    className="w-full sm:flex-1 h-11 sm:h-9 px-3 text-sm sm:text-xs font-medium bg-white border border-slate-300 rounded-xl sm:rounded-md focus:outline-none focus:border-[#0f5864]"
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

                {inProduction && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-900 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      در حال حاضر فقط امکان تعیین راننده وجود دارد. سایر اقدامات (مغایرت وزن، تایید وزن و ارسال به راننده) پس از تایید نهایی تولید فعال می‌شوند.
                    </span>
                  </div>
                )}

                {shippingReadyToDispatch && isSnappSelected && (
                  <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-emerald-900">
                      <span>
                        اطلاعات ارسال با اسنپ (فیش واریزی، عکس فاکتور و لوکیشن نیاز نیست):
                      </span>
                      <span className="text-emerald-700">
                        ارسال مستقیم به بخش صدور فاکتور
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label
                          htmlFor={`snapp-time-${order.id}`}
                          className="block text-[11px] font-bold text-slate-700 mb-1"
                        >
                          ساعت ارسال <span className="text-red-600">*</span>
                        </label>
                        <input
                          id={`snapp-time-${order.id}`}
                          type="time"
                          dir="ltr"
                          value={snappTime}
                          onChange={(e) => {
                            setSnappTime(e.target.value);
                            setSnappError('');
                          }}
                          className="w-full h-10 sm:h-9 px-3 text-xs tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`snapp-driver-name-${order.id}`}
                          className="block text-[11px] font-bold text-slate-700 mb-1"
                        >
                          نام راننده اسنپ <span className="text-red-600">*</span>
                        </label>
                        <input
                          id={`snapp-driver-name-${order.id}`}
                          type="text"
                          value={snappDriverName}
                          onChange={(e) => {
                            setSnappDriverName(e.target.value);
                            setSnappError('');
                          }}
                          placeholder="مثلاً: علی رضایی"
                          className="w-full h-10 sm:h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`snapp-driver-phone-${order.id}`}
                          className="block text-[11px] font-bold text-slate-700 mb-1"
                        >
                          شماره تلفن راننده <span className="text-red-600">*</span>
                        </label>
                        <input
                          id={`snapp-driver-phone-${order.id}`}
                          type="tel"
                          dir="ltr"
                          value={snappDriverPhone}
                          onChange={(e) => {
                            setSnappDriverPhone(e.target.value);
                            setSnappError('');
                          }}
                          placeholder="0912-000-0000"
                          className="w-full h-10 sm:h-9 px-3 text-xs text-left tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#0f5864]"
                        />
                      </div>
                    </div>

                    {snappError && (
                      <div className="text-xs font-bold text-red-700 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{snappError}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 flex-wrap">
                  <button
                    type="button"
                    disabled={inProduction}
                    onClick={() => onOpenDiscrepancy(order)}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-400 hover:bg-amber-500 hover:text-white disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    <Scale className="w-4 h-4" />
                    مغایرت وزن / ارجاع
                  </button>

                  <button
                    type="button"
                    disabled={inProduction}
                    onClick={handleDeliveryClick}
                    className="min-h-[48px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-sm sm:text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                  >
                    {inProduction ? (
                      <>
                        <Lock className="w-4 h-4" />
                        در انتظار تایید نهایی تولید...
                      </>
                    ) : (
                      <>
                        <Truck className="w-4 h-4" />
                        {isSnappSelected
                          ? 'ثبت ارسال با اسنپ و ارسال به صدور فاکتور'
                          : 'تایید وزن و ارسال به راننده'}
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {(delivered || returned) && (
              awaitingShippingReceive && onOpenShippingReturnReceive ? (
                <div className="px-4 sm:px-5 py-3.5 bg-red-50 border-t border-red-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-modal-safe shrink-0">
                  <span className="inline-flex items-center gap-2 text-red-900 font-bold text-xs sm:text-[13px]">
                    <RotateCcw className="w-4 h-4 text-red-600 shrink-0" />
                    مرجوعی توسط راننده ({order.returnRecord?.driverName || order.driverName}) ثبت شده — در انتظار تحویل مجدد بار و ثبت وزن
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenShippingReturnReceive(order)}
                    className="min-h-[46px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl sm:rounded-md text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <PackageCheck className="w-4 h-4 shrink-0" />
                    تحویل گرفتن بار، ثبت وزن و تایید مرجوعی
                  </button>
                </div>
              ) : (
                <div className="px-4 sm:px-5 py-3.5 bg-emerald-50 border-t border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-modal-safe shrink-0">
                  <span className="inline-flex items-center gap-2 text-emerald-800 font-bold text-xs sm:text-[13px]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {returned
                      ? 'بار مرجوعی تحویل گرفته شد و به تولید و صدور فاکتور ارسال گردید'
                      : order.snappDelivery
                        ? `ارسال با اسنپ ثبت و به صدور فاکتور ارسال شد (ساعت ${order.snappDelivery.dispatchTime} · ${order.snappDelivery.driverName} · ${order.snappDelivery.driverPhone})`
                        : `با موفقیت تحویل داده شد${order.driverName ? ` (راننده: ${order.driverName})` : ''}`}
                  </span>

                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
                    <button
                      type="button"
                      disabled={returned}
                      onClick={() => onOpenReturn(order)}
                      className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:py-1.5 rounded-xl sm:rounded-md text-xs font-bold bg-white text-red-600 border border-red-500 hover:bg-red-600 hover:text-white disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                    >
                      {returned ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          مرجوعی ثبت شد
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          مرجوع کردن سفارش
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )
            )}
          </>
        )}
      </div>

      {/* Fullscreen Zoom Viewer for Driver Photos in Finance */}
      {zoomedDoc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={zoomedDoc.title}
          className="no-print fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setZoomedDoc(null)}
        >
          <div
            className="bg-white rounded-2xl sm:rounded-xl max-w-3xl w-full max-h-[90dvh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-900">
                {zoomedDoc.title}
              </span>
              <button
                type="button"
                onClick={() => setZoomedDoc(null)}
                aria-label="بستن پیش‌نمایش"
                className="w-9 h-9 flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 sm:p-4 bg-slate-900 flex items-center justify-center overflow-auto">
              <img
                src={zoomedDoc.photo.dataUrl}
                alt={zoomedDoc.title}
                referrerPolicy="no-referrer"
                className="max-h-[75dvh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
