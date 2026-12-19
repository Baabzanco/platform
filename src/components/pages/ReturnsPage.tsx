import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Lock,
  MapPin,
  Package,
  PackageCheck,
  Printer,
  RotateCcw,
  Search,
  Truck,
  UserCheck,
} from 'lucide-react';
import { Order } from '../../types/order';
import { formatRial, formatWeight, getShippingWeight } from '../../utils/formatters';
import { formatJalaliDisplay, toPersianDigits } from '../../utils/jalaliCalendar';

interface ReturnsPageProps {
  orders: Order[];
  printingOrderId: string | null;
  currentUserName: string;
  currentUserDept: 'production' | 'shipping';
  onPrintAll: () => void;
  onPrintSingle: (orderId: string) => void;
  onConfirmSharedReturn: (orderId: string) => void;
  onOpenReceiveReturnModal: (order: Order) => void;
}

type ReturnFilter = 'all' | 'pending' | 'confirmed';

export function isSharedReturnConfirmed(order: Order): boolean {
  if (order.returnRecord?.sharedConfirmation) {
    return order.returnRecord.sharedConfirmation.confirmed;
  }
  return Boolean(
    order.returnRecord?.confirmations.production.confirmed &&
      order.returnRecord?.confirmations.shipping.confirmed
  );
}

function getConfirmerInfo(order: Order): {
  name: string;
  deptLabel: string;
  confirmedAt?: string;
} {
  const shared = order.returnRecord?.sharedConfirmation;
  if (shared?.confirmed) {
    return {
      name: shared.confirmedBy || 'کاربر سامانه',
      deptLabel: shared.confirmedByDept === 'production' ? 'تولید' : 'ارسال',
      confirmedAt: shared.confirmedAt,
    };
  }
  return {
    name: 'واحد تولید / ارسال',
    deptLabel: 'تاییدشده',
    confirmedAt:
      order.returnRecord?.confirmations.shipping.confirmedAt ||
      order.returnRecord?.confirmations.production.confirmedAt,
  };
}

export const ReturnsPage: React.FC<ReturnsPageProps> = ({
  orders,
  printingOrderId,
  currentUserName,
  currentUserDept,
  onPrintAll,
  onPrintSingle,
  onConfirmSharedReturn,
  onOpenReceiveReturnModal,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<ReturnFilter>('all');

  const returnOrders = useMemo(
    () => orders.filter((o) => o.status === 'returned'),
    [orders]
  );

  const counts = useMemo(() => {
    let pending = 0;
    let confirmed = 0;
    for (const order of returnOrders) {
      if (isSharedReturnConfirmed(order)) confirmed += 1;
      else pending += 1;
    }
    return { all: returnOrders.length, pending, confirmed };
  }, [returnOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = returnOrders.filter((order) => {
      const confirmed = isSharedReturnConfirmed(order);
      if (filter === 'pending' && confirmed) return false;
      if (filter === 'confirmed' && !confirmed) return false;
      if (!q) return true;
      return (
        order.code.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.district.toLowerCase().includes(q) ||
        order.driverName.toLowerCase().includes(q) ||
        (order.returnRecord?.driverName ?? '').toLowerCase().includes(q) ||
        (order.returnRecord?.sharedConfirmation?.confirmedBy ?? '')
          .toLowerCase()
          .includes(q) ||
        order.items.some((it) => it.productName.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      const aConf = isSharedReturnConfirmed(a) ? 1 : 0;
      const bConf = isSharedReturnConfirmed(b) ? 1 : 0;
      if (aConf !== bConf) return aConf - bConf;
      return b.lastActionAt - a.lastActionAt;
    });
  }, [returnOrders, filter, searchQuery]);

  const activeDeptLabel = currentUserDept === 'production' ? 'تولید' : 'ارسال';

  return (
    <div className="flex flex-col gap-3.5 sm:gap-4 w-full">
      {/* Header */}
      <header className="no-print flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 text-sm sm:text-[13px] text-slate-500">
          <span className="hidden sm:inline">داشبورد مدیریت</span>
          <ChevronLeft className="hidden sm:inline w-4 h-4 text-slate-400" />
          <h1 className="font-bold text-slate-900 text-base sm:text-[14px]">
            مرجوعی‌ها
          </h1>
          <span className="tabular-nums text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
            {toPersianDigits(counts.pending)} در انتظار تایید
          </span>
        </div>

        <button
          type="button"
          onClick={onPrintAll}
          title="پرینت تمامی مرجوعی‌ها"
          className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl sm:rounded-lg text-xs font-bold bg-white text-[#0f5864] border border-[#0f5864] hover:bg-[#0f5864] hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span className="hidden sm:inline">پرینت تمامی مرجوعی‌ها</span>
          <span className="sm:hidden">پرینت</span>
        </button>
      </header>

      {/* Shared Access Info Banner */}
      <div className="no-print bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-slate-600 leading-relaxed">
          این صفحه به‌صورت مشترک در دسترس واحدهای{' '}
          <strong className="text-slate-900">تولید</strong> و{' '}
          <strong className="text-slate-900">ارسال</strong> است. هر کدام از
          کاربران زودتر مرجوعی را تایید کند، تایید نهایی ثبت شده و نام تاییدکننده
          نمایش داده می‌شود.
        </p>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0f5864]/8 text-[#0f5864] font-bold whitespace-nowrap shrink-0">
          <UserCheck className="w-3.5 h-3.5" />
          {currentUserName} ({activeDeptLabel})
        </span>
      </div>

      {/* Search & Status Filters */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو کد سفارش، مشتری، محصول یا تاییدکننده..."
            className="w-full sm:w-72 h-11 sm:h-9 pr-9 sm:pr-8 pl-3 text-sm sm:text-xs bg-white border border-slate-200 rounded-xl sm:rounded-lg focus:outline-none focus:border-[#0f5864]"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/75 rounded-xl sm:rounded-lg self-start sm:self-auto">
          {(
            [
              { id: 'all', label: `همه (${toPersianDigits(counts.all)})` },
              {
                id: 'pending',
                label: `در انتظار تایید (${toPersianDigits(counts.pending)})`,
              },
              {
                id: 'confirmed',
                label: `تایید شده (${toPersianDigits(counts.confirmed)})`,
              },
            ] as Array<{ id: ReturnFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-semibold rounded-lg sm:rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Returns List */}
      <div className="flex flex-col gap-3.5">
        {filteredOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <RotateCcw className="w-8 h-8 text-slate-300 mx-auto mb-2.5" />
            <p className="text-sm font-medium text-slate-600 mb-3">
              {returnOrders.length === 0
                ? 'در حال حاضر هیچ سفارش مرجوعی ثبت نشده است.'
                : 'سفارش مرجوعی با این فیلتر یافت نشد.'}
            </p>
            {returnOrders.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilter('all');
                }}
                className="min-h-[40px] px-5 py-2 text-xs font-semibold text-[#0f5864] bg-white border border-[#0f5864] rounded-xl hover:bg-[#0f5864] hover:text-white transition-colors"
              >
                نمایش همه مرجوعی‌ها
              </button>
            )}
          </div>
        ) : (
          filteredOrders.map((order) => {
            const confirmed = isSharedReturnConfirmed(order);
            const confirmer = confirmed ? getConfirmerInfo(order) : null;
            const awaitingReceive =
              !confirmed &&
              order.returnRecord?.stage === 'awaiting_shipping_receive';
            const totalReturnKg = Number(
              order.items
                .reduce((sum, it) => sum + (it.returnedWeight ?? 0), 0)
                .toFixed(2)
            );
            const totalReturnRial = order.items.reduce(
              (sum, it) => sum + Math.round((it.returnedWeight ?? 0) * it.unitPrice),
              0
            );
            const isFullOrder = order.returnRecord?.scope === 'full_order';
            const initiatedByDriver =
              order.returnRecord?.initiatedBy === 'driver';
            const returnItems = order.returnRecord?.items ?? [];

            return (
              <article
                key={order.id}
                className={`order-card-printable ${
                  printingOrderId === order.id ? 'print-target' : ''
                } rounded-2xl sm:rounded-xl overflow-hidden bg-white transition-all ${
                  confirmed
                    ? 'border border-emerald-300 shadow-xs'
                    : 'border-2 border-red-400 shadow-md ring-2 ring-red-500/15'
                }`}
              >
                {/* Top Status Banner */}
                <div
                  className={`px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold ${
                    confirmed
                      ? 'bg-emerald-600 text-white'
                      : 'bg-red-600 text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {confirmed ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        تایید شده توسط: {confirmer?.name} ({confirmer?.deptLabel})
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-4 h-4 shrink-0" />
                        {awaitingReceive
                          ? 'مرجوعی از راننده — در انتظار تحویل بار، ثبت وزن و تایید (تولید یا ارسال)'
                          : 'در انتظار تایید مرجوعی — تولید یا ارسال'}
                      </>
                    )}
                  </span>

                  <span className="opacity-95 text-[11px]">
                    {confirmed && confirmer?.confirmedAt
                      ? `زمان تایید: ${confirmer.confirmedAt}`
                      : isFullOrder
                        ? 'مرجوعی کل سفارش'
                        : 'مرجوعی جزئی'}
                  </span>
                </div>

                {/* Order Meta Header */}
                <div className="p-4 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-2.5 flex-1 text-[13px]">
                    <div>
                      <span className="block text-[11px] text-slate-500 mb-0.5">
                        کد سفارش
                      </span>
                      <span className="tabular-nums text-base font-bold text-red-700">
                        {order.code}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500 mb-0.5">
                        طرف حساب / مشتری
                      </span>
                      <span className="font-bold text-slate-800 block truncate">
                        {order.customerName}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500 mb-0.5">
                        تاریخ سفارش
                      </span>
                      <span className="font-semibold text-slate-700 inline-flex items-center gap-1 tabular-nums text-xs">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {formatJalaliDisplay(order.deliveryDate)}
                      </span>
                    </div>

                    <div>
                      <span className="block text-[11px] text-slate-500 mb-0.5">
                        ثبت‌کننده مرجوعی
                      </span>
                      <span className="font-semibold text-slate-800 inline-flex items-center gap-1 text-xs">
                        <Truck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {initiatedByDriver
                          ? `راننده (${order.returnRecord?.driverName || order.driverName || 'نامشخص'})`
                          : 'بخش ارسال'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onPrintSingle(order.id)}
                    className="no-print self-start sm:self-center inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-50 text-slate-700 border border-slate-200 hover:border-[#0f5864] hover:text-[#0f5864] transition-colors shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    پرینت
                  </button>
                </div>

                {/* Address, Timestamp & Return Notes */}
                <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex flex-col gap-1.5 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-red-500 shrink-0" />
                      <strong className="text-slate-800">{order.district}:</strong>{' '}
                      {order.address}
                    </span>
                    {order.returnRecord?.timestamp && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums shrink-0">
                        <Clock className="w-3 h-3" />
                        ثبت مرجوعی: {order.returnRecord.timestamp}
                      </span>
                    )}
                  </div>

                  {order.returnRecord?.notes && (
                    <p className="text-xs text-red-900 bg-red-50/80 border border-red-200/80 rounded-lg px-3 py-1.5">
                      <strong className="font-bold">علت / توضیحات مرجوعی:</strong>{' '}
                      {order.returnRecord.notes}
                    </p>
                  )}

                  {order.returnRecord?.shippingNote && (
                    <p className="text-xs text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-1.5">
                      <strong className="font-bold">توضیح تحویل‌گیری:</strong>{' '}
                      {order.returnRecord.shippingNote}
                    </p>
                  )}
                </div>

                {/* Returned Items Table */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="text-right px-4 sm:px-5 py-2 font-semibold">
                          نام محصول
                        </th>
                        <th className="text-right px-3 py-2 font-semibold whitespace-nowrap">
                          وزن خروجی
                        </th>
                        <th className="text-right px-3 py-2 font-semibold whitespace-nowrap">
                          وزن مرجوعی
                        </th>
                        <th className="text-right px-4 sm:px-5 py-2 font-semibold whitespace-nowrap">
                          ارزش مرجوعی
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order.items
                        .filter((item) => item.returnedWeight > 0 || returnItems.some((r) => r.itemId === item.id))
                        .map((item) => {
                          const retEntry = returnItems.find(
                            (r) => r.itemId === item.id
                          );
                          const displayRetWeight =
                            item.returnedWeight > 0
                              ? item.returnedWeight
                              : retEntry?.weight ?? 0;
                          const rowValue = Math.round(
                            displayRetWeight * item.unitPrice
                          );
                          return (
                            <tr key={item.id}>
                              <td className="px-4 sm:px-5 py-2.5 font-bold text-slate-800">
                                <span className="inline-flex items-center gap-1.5">
                                  <Package className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                  {item.productName}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 tabular-nums text-slate-600 whitespace-nowrap">
                                {formatWeight(getShippingWeight(item))}
                              </td>
                              <td className="px-3 py-2.5 tabular-nums font-bold text-red-700 whitespace-nowrap">
                                {formatWeight(displayRetWeight)}
                                {retEntry?.driverWeight !== undefined &&
                                  retEntry?.shippingWeight !== undefined &&
                                  Math.abs(
                                    retEntry.driverWeight -
                                      retEntry.shippingWeight
                                  ) > 0.001 && (
                                    <span className="mr-1.5 text-[10px] font-medium text-slate-500">
                                      (اعلام راننده:{' '}
                                      {formatWeight(retEntry.driverWeight)})
                                    </span>
                                  )}
                              </td>
                              <td className="px-4 sm:px-5 py-2.5 tabular-nums font-semibold text-slate-800 whitespace-nowrap">
                                {formatRial(rowValue)}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>

                {/* Single-Confirmation Footer */}
                <div className="px-4 sm:px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                    <span className="text-slate-600">
                      مجموع وزن مرجوعی:{' '}
                      <strong className="text-red-700">
                        {formatWeight(totalReturnKg)}
                      </strong>
                    </span>
                    <span className="text-slate-600">
                      مبلغ کل مرجوعی:{' '}
                      <strong className="text-slate-900">
                        {formatRial(totalReturnRial)}
                      </strong>
                    </span>
                  </div>

                  {confirmed ? (
                    <div className="inline-flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                        <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                        تایید شده توسط {confirmer?.name} ({confirmer?.deptLabel})
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                        <Lock className="w-3.5 h-3.5" />
                        نیاز به تایید مجدد نیست
                      </span>
                    </div>
                  ) : awaitingReceive ? (
                    <button
                      type="button"
                      onClick={() => onOpenReceiveReturnModal(order)}
                      className="no-print min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      <PackageCheck className="w-4 h-4 shrink-0" />
                      تحویل بار، ثبت وزن و تایید مرجوعی
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onConfirmSharedReturn(order.id)}
                      className="no-print min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#0f5864] text-white hover:bg-[#0b434d] transition-colors whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      تایید مرجوعی ({activeDeptLabel})
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
};
