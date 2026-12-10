/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { DailyCalendarBar, DayBadgeMetrics } from './components/DailyCalendarBar';
import { EmergencySalesBanner } from './components/EmergencySalesBanner';
import { OnlineBoardSidebar } from './components/OnlineBoardSidebar';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { DriverOrderModal } from './components/modals/DriverOrderModal';
import { InPersonOrderDetailModal } from './components/modals/InPersonOrderDetailModal';
import {
  LocationMapModal,
  LocationModalMode,
} from './components/modals/LocationMapModal';
import { NewInPersonSaleModal } from './components/modals/NewInPersonSaleModal';
import { NewInvoiceModal } from './components/modals/NewInvoiceModal';
import { OrderDetailModal } from './components/modals/OrderDetailModal';
import {
  DeliveryModal,
  DiscrepancyModal,
  DriverDocsRejectModal,
  DriverReturnModal,
  RejectModal,
  ResetConfirmModal,
  ReturnModal,
  ReturnToSalesModal,
  ShippingReturnReceiveModal,
  WeightModal,
} from './components/modals/OrderModals';
import { AccessControlPage } from './components/pages/AccessControlPage';
import { CustomerProfilePage } from './components/pages/CustomerProfilePage';
import { CustomersListPage } from './components/pages/CustomersListPage';
import { DriverPage } from './components/pages/DriverPage';
import { FinancePage } from './components/pages/FinancePage';
import { InPersonSalesPage } from './components/pages/InPersonSalesPage';
import { InventoryPage } from './components/pages/InventoryPage';
import { ManagementPage } from './components/pages/ManagementPage';
import { ProductionPage } from './components/pages/ProductionPage';
import { ProductPhotosPage } from './components/pages/ProductPhotosPage';
import { SalesPage } from './components/pages/SalesPage';
import { ShippingPage } from './components/pages/ShippingPage';
import { SupplyManagementPage } from './components/pages/SupplyManagementPage';
import { useAccessControl } from './hooks/useAccessControl';
import { useCustomerStore } from './hooks/useCustomerStore';
import { useInventoryStore } from './hooks/useInventoryStore';
import { useMessagesStore } from './hooks/useMessagesStore';
import { useOrderStore } from './hooks/useOrderStore';
import { useProductPhotosStore } from './hooks/useProductPhotosStore';
import { useTrainingVideosStore } from './hooks/useTrainingVideosStore';
import { CustomerRecord } from './types/customer';
import {
  Department,
  Order,
  OrderItem,
  ReturnToSalesSource,
  WorkflowDepartment,
} from './types/order';
import { AccessControlHelpers } from './types/permissions';
import {
  DEFAULT_SELECTED_DATE_KEY,
  getWeekDays,
} from './utils/jalaliCalendar';
import { determineOrderFulfillmentType } from './utils/orderFulfillment';
import { calculateSupplyDeficits } from './utils/supplyDeficit';

// Access control is in view/configuration mode only right now (not enforced on pages)
const FULL_ACCESS: AccessControlHelpers = {
  canView: () => true,
  canEdit: () => true,
};

export default function App() {
  const {
    orders,
    toasts,
    dismissToast,
    pushToast,
    flushDeptNotifications,
    markDateSeenByDept,
    recordItemWeight,
    completeProduction,
    approveFinance,
    setOrderDriver,
    submitDiscrepancy,
    submitDelivery,
    submitSnappDelivery,
    verifySnappDeliveryInFinance,
    submitReturn,
    submitDriverReturn,
    receiveReturnInShipping,
    confirmReturnByDepartment,
    rejectOrder,
    saveCustomerLocation,
    uploadDriverDocument,
    removeDriverDocument,
    completeDriverDelivery,
    verifyDriverDocumentsInFinance,
    rejectDriverDocumentsInFinance,
    createOrder,
    createInPersonSale,
    resubmitInPersonSaleDocs,
    resubmitOrderToProduction,
    approveManagementOrder,
    returnOrderToSales,
    seedSampleSupplyOrders,
    resetDemoData,
  } = useOrderStore();

  const {
    groups,
    users,
    currentUser,
    currentUserGroup,
    switchCurrentUser,
    toggleGroupPermission,
    setGroupSubgroupPermissions,
    setGroupCategoryPermissions,
    applyPresetToGroup,
    createGroup,
    deleteGroup,
    createUser,
    assignUserToGroup,
    deleteUser,
    resetAccessControl,
  } = useAccessControl();

  const {
    customers,
    createCustomer,
    updateCustomerBasic,
    toggleCustomerActive,
    assignRepsBulk,
    sendSmsBulk,
    addContact,
    updateContact,
    deleteContact,
    addChatMessage,
    referToCrm,
    addEvent,
    addCallLog,
    resetCustomers,
  } = useCustomerStore();

  const {
    photos: productPhotos,
    addPhotos: addProductPhotos,
    updatePhotoTitle: updateProductPhotoTitle,
    deletePhoto: deleteProductPhoto,
    resetProductPhotos,
  } = useProductPhotosStore();

  const {
    videos: trainingVideos,
    addVideo: addTrainingVideo,
    updateVideo: updateTrainingVideo,
    deleteVideo: deleteTrainingVideo,
    resetTrainingVideos,
  } = useTrainingVideosStore();

  const {
    items: inventoryItems,
    announcements: inventoryAnnouncements,
    updateItemInline: updateInventoryItemInline,
    chargeItemStock: chargeInventoryStock,
    calibrateItemStock: calibrateInventoryStock,
    toggleItemFrozen: toggleInventoryItemFrozen,
    convertFreshToFrozen,
    updateItemSalesPriority: updateInventorySalesPriority,
    updateItemEmergencySale: updateInventoryEmergencySale,
    recordEmergencyProductSales,
    zeroAllWarehouseStock,
    addAnnouncement: addInventoryAnnouncement,
    dismissAnnouncement: dismissInventoryAnnouncement,
    resetInventoryDemoData,
  } = useInventoryStore();

  const {
    messages: directMessages,
    sendDirectMessage,
    sendMentionNotifications,
    markThreadRead,
    resetMessages,
  } = useMessagesStore();

  const mentionableUsers = useMemo(() => {
    const allowedGroupIds = new Set(
      groups
        .filter((g) => Boolean(g.permissions.action_customer_chat_mention?.view))
        .map((g) => g.id)
    );
    return users.filter((u) => allowedGroupIds.has(u.groupId));
  }, [users, groups]);

  const canViewProductPhotos = Boolean(
    currentUserGroup?.permissions.section_product_photos?.view
  );
  const canUploadProductPhotos = Boolean(
    currentUserGroup?.permissions.action_product_photos_upload?.view &&
      currentUserGroup?.permissions.action_product_photos_upload?.edit
  );
  const canManageProductPhotos = Boolean(
    currentUserGroup?.permissions.action_product_photos_manage?.view &&
      currentUserGroup?.permissions.action_product_photos_manage?.edit
  );
  const canViewTrainingVideos = Boolean(
    currentUserGroup?.permissions.section_training_videos?.view
  );
  const canUploadTrainingVideos = Boolean(
    currentUserGroup?.permissions.action_training_videos_upload?.view &&
      currentUserGroup?.permissions.action_training_videos_upload?.edit
  );
  const canManageTrainingVideos = Boolean(
    currentUserGroup?.permissions.action_training_videos_manage?.view &&
      currentUserGroup?.permissions.action_training_videos_manage?.edit
  );

  const [activePage, setActivePage] = useState<Department>('sales');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null
  );
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(
    DEFAULT_SELECTED_DATE_KEY
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);

  // Action Sub-Modal states
  const [invoiceModalState, setInvoiceModalState] = useState<{
    open: boolean;
    editingOrder: Order | null;
    preselectedCustomer?: CustomerRecord | null;
  }>({ open: false, editingOrder: null, preselectedCustomer: null });
  const [inPersonSaleModalOpen, setInPersonSaleModalOpen] = useState(false);
  const [returnToSalesTarget, setReturnToSalesTarget] = useState<{
    order: Order;
    source: ReturnToSalesSource;
  } | null>(null);
  const [weightTarget, setWeightTarget] = useState<{
    order: Order;
    item: OrderItem;
  } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{
    order: Order;
    source: WorkflowDepartment;
  } | null>(null);
  const [rejectDriverDocsOrder, setRejectDriverDocsOrder] =
    useState<Order | null>(null);
  const [discrepancyOrder, setDiscrepancyOrder] = useState<Order | null>(null);
  const [deliveryOrder, setDeliveryOrder] = useState<Order | null>(null);
  const [returnOrder, setReturnOrder] = useState<Order | null>(null);
  const [driverReturnOrder, setDriverReturnOrder] = useState<Order | null>(null);
  const [shippingReturnReceiveOrder, setShippingReturnReceiveOrder] =
    useState<Order | null>(null);
  const [locationModal, setLocationModal] = useState<{
    orderId: string;
    mode: LocationModalMode;
  } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset]);

  const activeWorkflowDept: WorkflowDepartment | null =
    activePage === 'production' ||
    activePage === 'finance' ||
    activePage === 'shipping'
      ? activePage
      : null;

  // Mark selected day as seen when switching departments onto a day with unseen orders
  useEffect(() => {
    if (activeWorkflowDept) {
      markDateSeenByDept(selectedDateKey, activeWorkflowDept);
    }
  }, [activeWorkflowDept, selectedDateKey, markDateSeenByDept]);

  // Compute daily order counts & unseen counts for the calendar bar
  const metricsByDate = useMemo<Record<string, DayBadgeMetrics>>(() => {
    const map: Record<string, DayBadgeMetrics> = {};
    const deptForSeen: WorkflowDepartment = activeWorkflowDept ?? 'production';

    for (const order of orders) {
      // Strict visibility isolation:
      // In-person sales appear ONLY in 'in_person_sales' and 'finance'
      if (activePage === 'in_person_sales') {
        if (!order.isInPersonSale) continue;
      } else if (activePage !== 'finance') {
        if (order.isInPersonSale) continue;
      }

      if (activePage === 'driver') {
        if (order.snappDelivery) continue;
        const isPartialRet =
          order.status === 'returned' &&
          Boolean(order.returnRecord) &&
          order.items.some(
            (it) =>
              (it.deliveredWeight ??
                it.revisedWeight ??
                it.producedWeight ??
                it.requestedWeight) -
                it.returnedWeight >
              0.001
          );
        const isDriverRet =
          order.status === 'returned' &&
          order.returnRecord?.initiatedBy === 'driver';
        if (order.status !== 'delivered' && !isDriverRet && !isPartialRet) {
          continue;
        }
      }
      if (
        activePage === 'production' &&
        order.status === 'pending_management_approval'
      ) {
        continue;
      }
      if (activePage === 'management') {
        const standing = order.customerStanding ?? 'green';
        const isMgmtOrder =
          order.status === 'pending_management_approval' ||
          Boolean(order.managementApproval?.approved) ||
          standing === 'yellow' ||
          standing === 'red' ||
          standing === 'black';
        if (!isMgmtOrder) continue;
      }
      const key = order.deliveryDate;
      if (!map[key]) {
        map[key] = { totalCount: 0, unseenCount: 0 };
      }
      map[key].totalCount += 1;
      if (
        activePage === 'in_person_sales' &&
        order.driverDelivery?.financeRejected &&
        !order.driverDelivery?.sentToFinance
      ) {
        map[key].unseenCount += 1;
      } else if (
        activePage === 'management' &&
        order.status === 'pending_management_approval'
      ) {
        map[key].unseenCount += 1;
      } else if (activeWorkflowDept && !order.seenByDept[deptForSeen]) {
        map[key].unseenCount += 1;
      }
    }
    return map;
  }, [orders, activePage, activeWorkflowDept]);

  // Orders belonging to the selected calendar date
  const dayOrders = useMemo(
    () => orders.filter((order) => order.deliveryDate === selectedDateKey),
    [orders, selectedDateKey]
  );

  // Strict isolation: standard orders exclude in-person sales; in-person orders include only in-person sales
  const standardDayOrders = useMemo(
    () => dayOrders.filter((order) => !order.isInPersonSale),
    [dayOrders]
  );

  const inPersonDayOrders = useMemo(
    () => dayOrders.filter((order) => Boolean(order.isInPersonSale)),
    [dayOrders]
  );

  // Persistent unresolved (تعیین تکلیف نشده) order counts per department across all dates.
  // Counts stay visible next to each department's icon until the order is actually resolved.
  const pendingCountsByDept = useMemo<Partial<Record<Department, number>>>(() => {
    let sales = 0;
    let in_person_sales = 0;
    let management = 0;
    let production = 0;
    let finance = 0;
    let shipping = 0;
    let driver = 0;

    for (const order of orders) {
      const isAwaitingShippingReturn =
        order.status === 'returned' &&
        order.returnRecord?.stage === 'awaiting_shipping_receive' &&
        !(order.returnRecord?.confirmations.shipping.confirmed ?? false);

      const isReturnVisibleToProdAndFinance =
        order.status === 'returned' && !isAwaitingShippingReturn;

      const netDeliveredWeight = order.items.reduce(
        (sum, it) =>
          sum +
          Math.max(
            0,
            (it.deliveredWeight ??
              it.revisedWeight ??
              it.producedWeight ??
              it.requestedWeight) - (it.returnedWeight ?? 0)
          ),
        0
      );
      const isPartialReturn =
        order.status === 'returned' &&
        Boolean(order.returnRecord) &&
        netDeliveredWeight > 0.001;

      if (order.isInPersonSale) {
        // In-person sales needing photo retake
        if (
          order.driverDelivery?.financeRejected &&
          !order.driverDelivery?.sentToFinance
        ) {
          in_person_sales += 1;
        }
        // In-person sales awaiting Finance verification
        if (
          order.driverDelivery?.sentToFinance &&
          !order.driverDelivery?.financeVerified
        ) {
          finance += 1;
        }
        continue;
      }

      // 1. Sales Specialist: orders returned to sales awaiting edit & resubmission
      if (order.status === 'returned_to_sales') {
        sales += 1;
      }

      // 2. Management: orders awaiting credit approval
      if (order.status === 'pending_management_approval') {
        management += 1;
      }

      // 3. Production: orders in production OR returns awaiting Production confirmation
      if (
        order.status === 'in_production' ||
        (isReturnVisibleToProdAndFinance &&
          !(order.returnRecord?.confirmations.production.confirmed ?? false))
      ) {
        production += 1;
      }

      // 4. Finance: pending invoice approval, weight discrepancy, unconfirmed return,
      //    pending driver delivery photos, or pending Snapp dispatch verification
      const hasPendingDriverDocs =
        !isAwaitingShippingReturn &&
        Boolean(
          order.driverDelivery?.sentToFinance &&
            !order.driverDelivery?.financeVerified
        );
      const hasPendingSnapp =
        !isAwaitingShippingReturn &&
        Boolean(order.snappDelivery && !order.snappDelivery.financeVerified);
      const hasUnconfirmedReturnInFinance =
        isReturnVisibleToProdAndFinance &&
        !(order.returnRecord?.confirmations.finance.confirmed ?? false);

      if (
        order.status === 'pending_finance_approval' ||
        order.status === 'finance_discrepancy_review' ||
        hasPendingDriverDocs ||
        hasPendingSnapp ||
        hasUnconfirmedReturnInFinance
      ) {
        finance += 1;
      }

      // 5. Shipping: orders ready for driver/Snapp assignment OR returns awaiting Shipping receipt/confirm
      if (
        order.status === 'pending_shipping' ||
        (order.status === 'returned' &&
          !(order.returnRecord?.confirmations.shipping.confirmed ?? false))
      ) {
        shipping += 1;
      }

      // 6. Company Drivers: handed-off orders (excluding Snapp) or partial returns
      //    whose delivery documents haven't been sent to Finance yet (including Finance-rejected retakes)
      if (
        !order.snappDelivery &&
        (order.status === 'delivered' || isPartialReturn) &&
        !order.driverDelivery?.sentToFinance
      ) {
        driver += 1;
      }
    }

    const supply_management = calculateSupplyDeficits(
      orders,
      inventoryItems,
      DEFAULT_SELECTED_DATE_KEY,
      7
    ).totalDeficitProducts;

    return {
      sales,
      in_person_sales,
      management,
      production,
      supply_management,
      finance,
      shipping,
      driver,
    };
  }, [orders, inventoryItems]);

  const selectedOrder =
    selectedOrderId !== null
      ? orders.find((o) => o.id === selectedOrderId) ?? null
      : null;

  const locationTargetOrder =
    locationModal !== null
      ? orders.find((o) => o.id === locationModal.orderId) ?? null
      : null;

  const hasSubModalOpen =
    invoiceModalState.open ||
    inPersonSaleModalOpen ||
    returnToSalesTarget !== null ||
    weightTarget !== null ||
    rejectTarget !== null ||
    rejectDriverDocsOrder !== null ||
    discrepancyOrder !== null ||
    deliveryOrder !== null ||
    returnOrder !== null ||
    driverReturnOrder !== null ||
    shippingReturnReceiveOrder !== null ||
    locationModal !== null ||
    resetOpen;

  const selectedCustomer =
    selectedCustomerId !== null
      ? customers.find((c) => c.id === selectedCustomerId) ?? null
      : null;

  const handleSelectPage = (page: Department) => {
    setSelectedOrderId(null);
    setSelectedCustomerId(null);
    setActivePage(page);
    if (
      page === 'sales' ||
      page === 'management' ||
      page === 'production' ||
      page === 'finance' ||
      page === 'shipping'
    ) {
      flushDeptNotifications(page);
    }
  };

  const handleSelectDate = (dateKey: string) => {
    setSelectedOrderId(null);
    setSelectedDateKey(dateKey);
    if (activeWorkflowDept) {
      markDateSeenByDept(dateKey, activeWorkflowDept);
    }
  };

  const handlePrintAll = () => {
    setPrintingOrderId(null);
    document.body.classList.remove('printing-single');
    window.setTimeout(() => window.print(), 50);
  };

  const handlePrintSingle = (orderId: string) => {
    setPrintingOrderId(orderId);
    document.body.classList.add('printing-single');
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.body.classList.remove('printing-single');
        setPrintingOrderId(null);
      }, 300);
    }, 60);
  };

  const handleCallCustomer = (order: Order) => {
    if (navigator.clipboard && order.customerPhone) {
      navigator.clipboard.writeText(order.customerPhone).catch(() => {});
    }
    pushToast(
      `تماس با مشتری — سفارش ${order.code}`,
      `شماره تماس مشتری (${order.customerPhone}) کپی شد و آماده شماره‌گیری است.`,
      order.district,
      'info'
    );
  };

  const handleDriverMissingWarning = (orderCode: string) => {
    pushToast(
      'انتخاب راننده الزامی است',
      `برای ثبت تحویل سفارش ${orderCode}، لطفاً ابتدا راننده را از فهرست انتخاب کنید.`,
      'بخش ارسال',
      'warning'
    );
  };

  const handleOpenCustomerProfileFromOrder = (order: Order) => {
    const normalizedName = order.customerName.trim();
    const baseName = normalizedName.split('/')[0]?.trim() ?? normalizedName;

    let target =
      (order.customerId
        ? customers.find((c) => c.id === order.customerId)
        : undefined) ??
      customers.find(
        (c) =>
          c.name.trim() === normalizedName ||
          c.name.split('/')[0]?.trim() === baseName
      );

    if (!target) {
      const parts = normalizedName.split('/');
      const managerName = parts[1]?.trim() || 'مسئول خرید';
      const standing = order.customerStanding ?? 'green';
      const isCredit = standing !== 'green';
      const creditLimit =
        standing === 'yellow'
          ? 500_000_000
          : standing === 'red' || standing === 'black'
            ? 350_000_000
            : 0;
      const usedCredit =
        standing === 'yellow'
          ? 440_000_000
          : standing === 'red' || standing === 'black'
            ? 350_000_000
            : 0;

      target = createCustomer({
        name: normalizedName,
        managerName,
        businessType: 'رستوران و کترینگ',
        relationshipType: 'customer',
        province: 'تهران',
        city: 'تهران',
        address: order.address,
        phone: order.customerPhone,
        salesRep: 'امیر مرادصالح',
        crmRep: 'سوگند واشقانی فراهانی',
        standing,
        credit: {
          paymentMode: isCredit ? 'credit' : 'cash',
          creditLimitRial: creditLimit,
          usedCreditRial: usedCredit,
          creditTermDays: isCredit ? 20 : 0,
          daysRemaining:
            standing === 'yellow'
              ? 4
              : standing === 'red'
                ? 0
                : standing === 'black'
                  ? -15
                  : null,
          dueDateJalali: isCredit ? '۶ آذر ۱۴۰۵' : undefined,
          warningReason:
            standing === 'yellow' || standing === 'red'
              ? order.customerStandingLabel
              : undefined,
          blacklistReason:
            standing === 'black' ? order.customerStandingLabel : undefined,
        },
        notes: order.notes || '',
      });
    }

    setSelectedOrderId(null);
    setSelectedCustomerId(target.id);
    setActivePage('customers');
  };

  const handleOpenCustomerProfileById = (customerId: string) => {
    const exists = customers.some((c) => c.id === customerId);
    if (!exists) {
      pushToast(
        'پرونده طرف حساب یافت نشد',
        'این طرف حساب در فهرست فعلی موجود نیست.',
        'گفتگوی داخلی',
        'warning'
      );
      return;
    }
    setSelectedOrderId(null);
    setSelectedCustomerId(customerId);
    setActivePage('customers');
  };

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-[#f2f4f7] text-slate-900">
      <EmergencySalesBanner items={inventoryItems} />

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <Sidebar
          activePage={activePage}
          onSelectPage={handleSelectPage}
          pendingCounts={pendingCountsByDept}
          onRequestReset={() => setResetOpen(true)}
        />

      <main className="print-container flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-3 py-3.5 pb-24 md:p-5 lg:p-6 md:pb-6">
        <div className="max-w-[1380px] mx-auto w-full min-w-0 flex flex-col gap-3.5 sm:gap-4">
          {/* Top Weekly Daily Calendar Bar */}
          {activePage !== 'access' &&
            activePage !== 'customers' &&
            activePage !== 'product_photos' &&
            activePage !== 'inventory' &&
            activePage !== 'supply_management' && (
            <DailyCalendarBar
              days={weekDays}
              selectedDateKey={selectedDateKey}
              metricsByDate={metricsByDate}
              onSelectDate={handleSelectDate}
              onPrevWeek={() => setWeekOffset((w) => w - 1)}
              onNextWeek={() => setWeekOffset((w) => w + 1)}
            />
          )}

          {activePage === 'sales' && (
            <SalesPage
              orders={standardDayOrders}
              printingOrderId={printingOrderId}
              access={FULL_ACCESS}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenNewInvoice={() =>
                setInvoiceModalState({ open: true, editingOrder: null })
              }
              onEditReturnedOrder={(order) =>
                setInvoiceModalState({ open: true, editingOrder: order })
              }
              onCallCustomer={handleCallCustomer}
              onOpenCustomerProfile={handleOpenCustomerProfileFromOrder}
            />
          )}

          {activePage === 'in_person_sales' && (
            <InPersonSalesPage
              orders={inPersonDayOrders}
              printingOrderId={printingOrderId}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenNewSale={() => setInPersonSaleModalOpen(true)}
            />
          )}

          {activePage === 'management' && (
            <ManagementPage
              orders={standardDayOrders}
              customers={customers}
              printingOrderId={printingOrderId}
              access={FULL_ACCESS}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onApproveOrder={approveManagementOrder}
              onOpenReturnToSales={(order) =>
                setReturnToSalesTarget({ order, source: 'management' })
              }
              onCallCustomer={handleCallCustomer}
              onOpenCustomerProfile={handleOpenCustomerProfileFromOrder}
            />
          )}

          {activePage === 'production' && (
            <ProductionPage
              orders={standardDayOrders}
              inventoryItems={inventoryItems}
              printingOrderId={printingOrderId}
              access={FULL_ACCESS}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenWeight={(order, item) => setWeightTarget({ order, item })}
            />
          )}

          {activePage === 'inventory' && (
            <InventoryPage
              items={inventoryItems}
              announcements={inventoryAnnouncements}
              onUpdateItemInline={updateInventoryItemInline}
              onChargeStock={chargeInventoryStock}
              onCalibrateStock={calibrateInventoryStock}
              onToggleFrozen={toggleInventoryItemFrozen}
              onConvertToFrozen={convertFreshToFrozen}
              onUpdateSalesPriority={updateInventorySalesPriority}
              onUpdateEmergencySale={updateInventoryEmergencySale}
              onZeroAllWarehouse={zeroAllWarehouseStock}
              onResetInventoryDemo={resetInventoryDemoData}
              onAddAnnouncement={addInventoryAnnouncement}
              onDismissAnnouncement={dismissInventoryAnnouncement}
              onNotify={pushToast}
            />
          )}

          {activePage === 'supply_management' && (
            <SupplyManagementPage
              orders={orders}
              inventoryItems={inventoryItems}
              startDateKey={DEFAULT_SELECTED_DATE_KEY}
              onOpenOrder={(orderId, deliveryDate) => {
                setSelectedDateKey(deliveryDate);
                setActivePage('sales');
                setSelectedOrderId(orderId);
              }}
              onNavigateToInventory={() => setActivePage('inventory')}
              onGenerateSampleData={seedSampleSupplyOrders}
              onPrint={handlePrintAll}
            />
          )}

          {activePage === 'finance' && (
            <FinancePage
              orders={dayOrders}
              printingOrderId={printingOrderId}
              access={FULL_ACCESS}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenCustomerProfile={handleOpenCustomerProfileFromOrder}
            />
          )}

          {activePage === 'shipping' && (
            <ShippingPage
              orders={standardDayOrders}
              inventoryItems={inventoryItems}
              printingOrderId={printingOrderId}
              access={FULL_ACCESS}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
            />
          )}

          {activePage === 'driver' && (
            <DriverPage
              orders={standardDayOrders}
              printingOrderId={printingOrderId}
              access={FULL_ACCESS}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenLocationModal={(order, mode) =>
                setLocationModal({ orderId: order.id, mode })
              }
              onCallCustomer={handleCallCustomer}
              onOpenReturnToSales={(order) =>
                setReturnToSalesTarget({ order, source: 'driver' })
              }
              onOpenDriverReturn={(order) => setDriverReturnOrder(order)}
            />
          )}

          {activePage === 'access' && (
            <AccessControlPage
              groups={groups}
              users={users}
              onToggleGroupPermission={toggleGroupPermission}
              onSetGroupSubgroupPermissions={setGroupSubgroupPermissions}
              onSetGroupCategoryPermissions={setGroupCategoryPermissions}
              onApplyPresetToGroup={(groupId, preset) => {
                applyPresetToGroup(groupId, preset);
                pushToast(
                  'الگوی دسترسی گروه اعمال شد',
                  'مجوزهای مشاهده و ویرایش گروه کاربری مطابق الگوی انتخابی به‌روزرسانی شدند.',
                  'گروه‌های کاربری',
                  'success'
                );
              }}
              onCreateGroup={(name, description, preset) => {
                const created = createGroup(name, description, preset);
                pushToast(
                  'گروه کاربری جدید ایجاد شد',
                  `گروه «${created.name}» ایجاد شد و آماده اتصال کاربران است.`,
                  'گروه‌های کاربری',
                  'success'
                );
                return created;
              }}
              onDeleteGroup={(groupId) => {
                const target = groups.find((g) => g.id === groupId);
                deleteGroup(groupId);
                if (target) {
                  pushToast(
                    'گروه کاربری حذف شد',
                    `گروه «${target.name}» حذف شد و اعضای آن به گروه پیش‌فرض منتقل گردیدند.`,
                    'گروه‌های کاربری',
                    'warning'
                  );
                }
              }}
              onCreateUser={(fullName, roleTitle, phone, groupId) => {
                const created = createUser(fullName, roleTitle, phone, groupId);
                const groupName =
                  groups.find((g) => g.id === groupId)?.name ?? '';
                pushToast(
                  'کاربر جدید اضافه شد',
                  `کاربر «${created.fullName}» به گروه «${groupName}» متصل گردید.`,
                  'گروه‌های کاربری',
                  'success'
                );
                return created;
              }}
              onAssignUserToGroup={(userId, groupId) => {
                const user = users.find((u) => u.id === userId);
                const group = groups.find((g) => g.id === groupId);
                assignUserToGroup(userId, groupId);
                if (user && group) {
                  pushToast(
                    'اتصال کاربر به گروه به‌روزرسانی شد',
                    `کاربر «${user.fullName}» به گروه «${group.name}» متصل گردید.`,
                    'گروه‌های کاربری',
                    'info'
                  );
                }
              }}
              onDeleteUser={(userId) => {
                const target = users.find((u) => u.id === userId);
                deleteUser(userId);
                if (target) {
                  pushToast(
                    'کاربر حذف شد',
                    `کاربر «${target.fullName}» از فهرست کاربران حذف گردید.`,
                    'گروه‌های کاربری',
                    'warning'
                  );
                }
              }}
            />
          )}

          {activePage === 'customers' &&
            (selectedCustomer ? (
              <CustomerProfilePage
                customer={selectedCustomer}
                allCustomers={customers}
                orders={orders.filter((o) => !o.isInPersonSale)}
                currentUser={currentUser}
                mentionableUsers={mentionableUsers}
                userGroups={groups}
                onBackToList={() => setSelectedCustomerId(null)}
                onSwitchCustomer={(id) => setSelectedCustomerId(id)}
                onUpdateCustomer={updateCustomerBasic}
                onToggleActive={toggleCustomerActive}
                onAddContact={addContact}
                onUpdateContact={updateContact}
                onDeleteContact={deleteContact}
                onAddChatMessage={addChatMessage}
                onNotifyMentions={(mentionedUsers, text, cust) => {
                  if (!currentUser) return;
                  sendMentionNotifications(currentUser, mentionedUsers, text, {
                    customerId: cust.id,
                    customerName: cust.name,
                    accountCode: cust.accountCode,
                  });
                }}
                onReferToCrm={referToCrm}
                onAddEvent={addEvent}
                onAddCallLog={addCallLog}
                onSendSms={sendSmsBulk}
                onOpenNewInvoice={(cust) =>
                  setInvoiceModalState({
                    open: true,
                    editingOrder: null,
                    preselectedCustomer: cust,
                  })
                }
                onNotify={pushToast}
              />
            ) : (
              <CustomersListPage
                customers={customers}
                onSelectCustomer={(id) => setSelectedCustomerId(id)}
                onCreateCustomer={createCustomer}
                onAssignRepsBulk={assignRepsBulk}
                onSendSmsBulk={sendSmsBulk}
                onNotify={pushToast}
              />
            ))}

          {activePage === 'product_photos' && (
            <ProductPhotosPage
              photos={productPhotos}
              videos={trainingVideos}
              currentUserName={currentUser?.fullName ?? 'امیر مرادصالح'}
              canViewPhotos={canViewProductPhotos}
              canUploadPhotos={canUploadProductPhotos}
              canManagePhotos={canManageProductPhotos}
              canViewVideos={canViewTrainingVideos}
              canUploadVideos={canUploadTrainingVideos}
              canManageVideos={canManageTrainingVideos}
              onAddPhotos={addProductPhotos}
              onUpdatePhotoTitle={updateProductPhotoTitle}
              onDeletePhoto={deleteProductPhoto}
              onAddVideo={addTrainingVideo}
              onUpdateVideo={updateTrainingVideo}
              onDeleteVideo={deleteTrainingVideo}
              onNotify={pushToast}
            />
          )}
        </div>
      </main>

      {/* Left-Side Collapsible Online Board Sidebar */}
      {currentUser && (
        <OnlineBoardSidebar
          items={inventoryItems}
          announcements={inventoryAnnouncements}
          onDismissAnnouncement={dismissInventoryAnnouncement}
          users={users}
          groups={groups}
          currentUser={currentUser}
          messages={directMessages}
          onSwitchCurrentUser={switchCurrentUser}
          onSendDirectMessage={(recipient, text) =>
            sendDirectMessage(currentUser, recipient, text)
          }
          onMarkThreadRead={(peerUserId) =>
            markThreadRead(currentUser.id, peerUserId)
          }
          onOpenCustomerProfileById={handleOpenCustomerProfileById}
        />
      )}
      </div>

      {/* Toasts */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Main Order Detail & Action Popup Modal (Sales / Management / Production / Finance / Shipping) */}
      {(activePage === 'sales' ||
        activePage === 'management' ||
        activeWorkflowDept !== null) && (
        <OrderDetailModal
          order={selectedOrder}
          department={
            activePage === 'sales'
              ? 'sales'
              : activePage === 'management'
                ? 'management'
                : activeWorkflowDept!
          }
          inventoryItems={inventoryItems}
          access={FULL_ACCESS}
          disableEscape={hasSubModalOpen}
          onClose={() => setSelectedOrderId(null)}
          onPrintSingle={handlePrintSingle}
          onOpenWeight={(order, item) => setWeightTarget({ order, item })}
          onCompleteProduction={completeProduction}
          onApproveManagement={approveManagementOrder}
          onApproveFinance={approveFinance}
          onVerifyDriverDocuments={verifyDriverDocumentsInFinance}
          onVerifySnappDelivery={verifySnappDeliveryInFinance}
          onOpenRejectDriverDocs={(order) => setRejectDriverDocsOrder(order)}
          onCallCustomer={handleCallCustomer}
          onSelectDriver={setOrderDriver}
          onOpenDiscrepancy={(order) => setDiscrepancyOrder(order)}
          onOpenDelivery={(order) => setDeliveryOrder(order)}
          onSubmitSnappDelivery={submitSnappDelivery}
          onOpenReturn={(order) => setReturnOrder(order)}
          onOpenShippingReturnReceive={(order) =>
            setShippingReturnReceiveOrder(order)
          }
          onDriverMissingWarning={handleDriverMissingWarning}
          onOpenReject={(order, source) => setRejectTarget({ order, source })}
          onOpenReturnToSales={(order, source) =>
            setReturnToSalesTarget({ order, source })
          }
          onEditReturnedOrder={(order) =>
            setInvoiceModalState({ open: true, editingOrder: order })
          }
          onConfirmReturn={confirmReturnByDepartment}
          onOpenCustomerProfile={handleOpenCustomerProfileFromOrder}
        />
      )}

      {/* In-Person Sales Order Detail & Photo Retake Modal */}
      {activePage === 'in_person_sales' && (
        <InPersonOrderDetailModal
          order={
            selectedOrder && selectedOrder.isInPersonSale ? selectedOrder : null
          }
          onClose={() => setSelectedOrderId(null)}
          onPrintSingle={handlePrintSingle}
          onUploadDocument={uploadDriverDocument}
          onRemoveDocument={removeDriverDocument}
          onResubmitDocs={resubmitInPersonSaleDocs}
        />
      )}

      {/* Driver Panel Order Action Popup Modal */}
      {activePage === 'driver' && (
        <DriverOrderModal
          order={
            selectedOrder &&
            !selectedOrder.isInPersonSale &&
            !selectedOrder.snappDelivery &&
            (selectedOrder.status === 'delivered' ||
              (selectedOrder.status === 'returned' &&
                Boolean(selectedOrder.returnRecord) &&
                (selectedOrder.returnRecord?.initiatedBy === 'driver' ||
                  selectedOrder.items.some(
                    (it) =>
                      (it.deliveredWeight ??
                        it.revisedWeight ??
                        it.producedWeight ??
                        it.requestedWeight) -
                        it.returnedWeight >
                      0.001
                  ))))
              ? selectedOrder
              : null
          }
          access={FULL_ACCESS}
          disableEscape={
            locationModal !== null ||
            returnToSalesTarget !== null ||
            driverReturnOrder !== null
          }
          onClose={() => setSelectedOrderId(null)}
          onCallCustomer={handleCallCustomer}
          onOpenLocationModal={(order, mode) =>
            setLocationModal({ orderId: order.id, mode })
          }
          onUploadDocument={uploadDriverDocument}
          onRemoveDocument={removeDriverDocument}
          onCompleteDelivery={completeDriverDelivery}
          onOpenReturnToSales={(order) =>
            setReturnToSalesTarget({ order, source: 'driver' })
          }
          onOpenDriverReturn={(order) => setDriverReturnOrder(order)}
        />
      )}

      {/* Interactive Map Modal (Register Customer Location / Driver Navigation) */}
      <LocationMapModal
        open={locationModal !== null && locationTargetOrder !== null}
        order={locationTargetOrder}
        mode={locationModal?.mode ?? 'pick'}
        onChangeMode={(nextMode) =>
          setLocationModal((prev) => (prev ? { ...prev, mode: nextMode } : null))
        }
        onClose={() => setLocationModal(null)}
        onSaveLocation={saveCustomerLocation}
      />

      {/* Action Sub-Modals */}
      <WeightModal
        open={weightTarget !== null}
        item={weightTarget?.item ?? null}
        orderCode={weightTarget?.order.code ?? ''}
        onClose={() => setWeightTarget(null)}
        onSubmit={(weight) => {
          if (weightTarget) {
            recordItemWeight(weightTarget.order.id, weightTarget.item.id, weight);
          }
        }}
      />

      <RejectModal
        open={rejectTarget !== null}
        source={rejectTarget?.source ?? 'production'}
        orderCode={rejectTarget?.order.code ?? ''}
        onClose={() => setRejectTarget(null)}
        onSubmit={(reason) => {
          if (rejectTarget) {
            rejectOrder(rejectTarget.order.id, rejectTarget.source, reason);
          }
        }}
      />

      <DriverDocsRejectModal
        open={rejectDriverDocsOrder !== null}
        order={rejectDriverDocsOrder}
        onClose={() => setRejectDriverDocsOrder(null)}
        onSubmit={(reason, rejectedDocs) => {
          if (rejectDriverDocsOrder) {
            rejectDriverDocumentsInFinance(
              rejectDriverDocsOrder.id,
              reason,
              rejectedDocs
            );
          }
        }}
      />

      <DiscrepancyModal
        open={discrepancyOrder !== null}
        order={discrepancyOrder}
        onClose={() => setDiscrepancyOrder(null)}
        onSubmit={(weights, note) => {
          if (discrepancyOrder) {
            submitDiscrepancy(discrepancyOrder.id, weights, note);
          }
        }}
      />

      <DeliveryModal
        open={deliveryOrder !== null}
        order={deliveryOrder}
        onClose={() => setDeliveryOrder(null)}
        onSubmit={(weights) => {
          if (deliveryOrder) {
            submitDelivery(deliveryOrder.id, weights);
          }
        }}
      />

      <ReturnModal
        open={returnOrder !== null}
        order={returnOrder}
        onClose={() => setReturnOrder(null)}
        onSubmit={(returnedWeights, notes) => {
          if (returnOrder) {
            submitReturn(returnOrder.id, returnedWeights, notes);
          }
        }}
      />

      <DriverReturnModal
        open={driverReturnOrder !== null}
        order={driverReturnOrder}
        onClose={() => setDriverReturnOrder(null)}
        onSubmit={(scope, returnedWeights, notes) => {
          if (driverReturnOrder) {
            submitDriverReturn(driverReturnOrder.id, scope, returnedWeights, notes);
          }
        }}
      />

      <ShippingReturnReceiveModal
        open={shippingReturnReceiveOrder !== null}
        order={shippingReturnReceiveOrder}
        onClose={() => setShippingReturnReceiveOrder(null)}
        onSubmit={(shippingWeights, shippingNote) => {
          if (shippingReturnReceiveOrder) {
            receiveReturnInShipping(
              shippingReturnReceiveOrder.id,
              shippingWeights,
              shippingNote
            );
          }
        }}
      />

      {/* Sales Specialist: New Invoice / Edit Returned Order Modal */}
      <NewInvoiceModal
        open={invoiceModalState.open}
        editingOrder={invoiceModalState.editingOrder}
        preselectedCustomer={invoiceModalState.preselectedCustomer ?? null}
        defaultSalesRepName={currentUser?.fullName ?? 'امیر مرادصالح'}
        defaultDateKey={selectedDateKey}
        weekDays={weekDays}
        customers={customers}
        inventoryItems={inventoryItems}
        onNotify={pushToast}
        onClose={() =>
          setInvoiceModalState({
            open: false,
            editingOrder: null,
            preselectedCustomer: null,
          })
        }
        onCreateOrder={(input) => {
          const fulfillmentType = determineOrderFulfillmentType(
            input.items,
            inventoryItems
          );
          createOrder({ ...input, fulfillmentType });
          const matchedCust = input.customerId
            ? customers.find((c) => c.id === input.customerId)
            : undefined;
          const resolvedRep =
            input.salesRepName?.trim() ||
            matchedCust?.salesRep ||
            currentUser?.fullName ||
            'امیر مرادصالح';
          const exhaustedEmergencyItems = recordEmergencyProductSales(
            input.items.map((it) => ({
              productName: it.productName,
              weightKg: it.requestedWeight,
            })),
            resolvedRep
          );
          if (exhaustedEmergencyItems.length > 0) {
            pushToast(
              'سهمیه فروش اورژانسی تکمیل شد',
              `مقدار فروش اورژانسی ${exhaustedEmergencyItems.join('، ')} به پایان رسید و از نوار فروش اورژانسی حذف شد.`,
              'فروش اورژانسی',
              'info'
            );
          }
          if (input.customerId) {
            const totalWeight = input.items.reduce(
              (sum, it) => sum + it.requestedWeight,
              0
            );
            addEvent(input.customerId, {
              title: `ثبت پیش‌فاکتور / سفارش جدید (${input.items.length} قلم · ${totalWeight} کیلو)`,
              description:
                input.notes.trim() ||
                'سفارش جدید از طریق پروفایل طرف حساب ثبت و وارد فرآیند فروش شد.',
              type: 'financial',
            });
          }
          if (input.deliveryDate !== selectedDateKey) {
            setSelectedDateKey(input.deliveryDate);
          }
        }}
        onResubmitOrder={(orderId, input) => {
          const fulfillmentType = determineOrderFulfillmentType(
            input.items,
            inventoryItems
          );
          resubmitOrderToProduction(orderId, { ...input, fulfillmentType });
          if (input.deliveryDate !== selectedDateKey) {
            setSelectedDateKey(input.deliveryDate);
          }
        }}
      />

      {/* In-Person Sales: Create New Walk-In Sale Modal */}
      <NewInPersonSaleModal
        open={inPersonSaleModalOpen}
        defaultDateKey={selectedDateKey}
        weekDays={weekDays}
        inventoryItems={inventoryItems}
        onClose={() => setInPersonSaleModalOpen(false)}
        onCreateSale={(input) => {
          createInPersonSale(input);
          const exhaustedEmergencyItems = recordEmergencyProductSales(
            input.items.map((it) => ({
              productName: it.productName,
              weightKg: it.weight,
            })),
            currentUser?.fullName ?? 'امیر مرادصالح'
          );
          if (exhaustedEmergencyItems.length > 0) {
            pushToast(
              'سهمیه فروش اورژانسی تکمیل شد',
              `مقدار فروش اورژانسی ${exhaustedEmergencyItems.join('، ')} به پایان رسید و از نوار فروش اورژانسی حذف شد.`,
              'فروش اورژانسی',
              'info'
            );
          }
          if (input.deliveryDate !== selectedDateKey) {
            setSelectedDateKey(input.deliveryDate);
          }
        }}
      />

      {/* Return Order to Sales Modal (Available across Production, Finance, Shipping, Driver) */}
      <ReturnToSalesModal
        open={returnToSalesTarget !== null}
        order={returnToSalesTarget?.order ?? null}
        source={returnToSalesTarget?.source ?? 'production'}
        onClose={() => setReturnToSalesTarget(null)}
        onSubmit={(reason) => {
          if (returnToSalesTarget) {
            returnOrderToSales(
              returnToSalesTarget.order.id,
              returnToSalesTarget.source,
              reason
            );
            setSelectedOrderId(null);
          }
        }}
      />

      <ResetConfirmModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          setSelectedOrderId(null);
          setSelectedCustomerId(null);
          setInvoiceModalState({
            open: false,
            editingOrder: null,
            preselectedCustomer: null,
          });
          setInPersonSaleModalOpen(false);
          setReturnToSalesTarget(null);
          setDriverReturnOrder(null);
          setShippingReturnReceiveOrder(null);
          setWeekOffset(0);
          setSelectedDateKey(DEFAULT_SELECTED_DATE_KEY);
          resetDemoData();
          resetAccessControl();
          resetCustomers();
          resetProductPhotos();
          resetTrainingVideos();
          resetInventoryDemoData();
          resetMessages();
        }}
      />
    </div>
  );
}
