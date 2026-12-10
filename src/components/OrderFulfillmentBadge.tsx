import React from 'react';
import { Hourglass, PackageCheck } from 'lucide-react';
import { OrderFulfillmentType } from '../types/order';

interface OrderFulfillmentBadgeProps {
  type: OrderFulfillmentType;
  size?: 'sm' | 'xs';
  title?: string;
}

export const OrderFulfillmentBadge: React.FC<OrderFulfillmentBadgeProps> = ({
  type,
  size = 'sm',
  title,
}) => {
  const isConfirmed = type === 'confirmed_sale';
  const defaultTitle = isConfirmed
    ? 'هنگام ثبت این سفارش، موجودی قابل فروش مثبت بوده است (فروش قطعی — مجاز به بسته‌بندی از موجودی انبار)'
    : 'حداقل یک قلم هنگام ثبت موجودی قابل فروش مثبت نداشته است (پیش‌سفارش — از بسته‌بندی سهمیه مشتریان فروش قطعی خودداری شود)';

  const sizeClasses =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[10px] gap-1 rounded'
      : 'px-2.5 py-0.5 text-[11px] gap-1.5 rounded-md';

  const iconClasses = size === 'xs' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';

  return (
    <span
      title={title ?? defaultTitle}
      className={`inline-flex items-center font-bold whitespace-nowrap shrink-0 border shadow-2xs ${sizeClasses} ${
        isConfirmed
          ? 'bg-emerald-600 text-white border-emerald-700'
          : 'bg-violet-600 text-white border-violet-700'
      }`}
    >
      {isConfirmed ? (
        <PackageCheck className={iconClasses} />
      ) : (
        <Hourglass className={iconClasses} />
      )}
      <span>{isConfirmed ? 'فروش قطعی' : 'پیش‌سفارش'}</span>
    </span>
  );
};
