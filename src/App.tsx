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
import {
  CustomerOrderDetailsModal,
  CustomerOrderDraftDetails,
} from './components/modals/CustomerOrderDetailsModal';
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
  CatalogPickerAddPayload,
  ProductCatalogPickerModal,
} from './components/modals/ProductCatalogPickerModal';
import { playWarningBeep } from './utils/audioSynth';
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
import { DisplayPriceListPage } from './components/pages/DisplayPriceListPage';
import { DriverPage } from './components/pages/DriverPage';
import { FinancePage } from './components/pages/FinancePage';
import { InPersonSalesPage } from './components/pages/InPersonSalesPage';
import { InventoryPage } from './components/pages/InventoryPage';
import { LoginPage } from './components/pages/LoginPage';
import { ManagementPage } from './components/pages/ManagementPage';
import { ProductionPage } from './components/pages/ProductionPage';
import { ProductPhotosPage } from './components/pages/ProductPhotosPage';
import { ReturnsPage, isSharedReturnConfirmed } from './components/pages/ReturnsPage';
import { SalesPage } from './components/pages/SalesPage';
import { ShippingPage } from './components/pages/ShippingPage';
import { SupplyManagementPage } from './components/pages/SupplyManagementPage';
import { UsersPage } from './components/pages/UsersPage';
import { useAccessControl } from './hooks/useAccessControl';
import { useCustomerStore } from './hooks/useCustomerStore';
import { useInventoryStore } from './hooks/useInventoryStore';
import { useMessagesStore } from './hooks/useMessagesStore';
import { useOrderStore } from './hooks/useOrderStore';
import { useProductPhotosStore } from './hooks/useProductPhotosStore';
import { useTrainingVideosStore } from './hooks/useTrainingVideosStore';
import { CustomerRecord } from './types/customer';
import {
  CreateOrderInput,
  Department,
  Order,
  OrderItem,
  ReturnToSalesSource,
  WorkflowDepartment,
} from './types/order';
import {
  canUserAccessDepartment,
  resolveAllowedPageForUser,
} from './utils/accessHelpers';
import {
  DEFAULT_SELECTED_DATE_KEY,
  getWeekDays,
} from './utils/jalaliCalendar';
import { determineOrderFulfillmentType } from './utils/orderFulfillment';
import { calculateSupplyDeficits } from './utils/supplyDeficit';

function getDefaultPageForRole(groupId: string): Department {
  switch (groupId) {
    case 'group-admins':
      return 'sales';
    case 'group-sales':
      return 'sales';
    case 'group-management':
      return 'management';
    case 'group-production':
      return 'production';
    case 'group-finance':
      return 'finance';
    case 'group-shipping':
      return 'shipping';
    case 'group-drivers':
      return 'driver';
    case 'group-viewers':
      return 'sales';
    default:
      return 'sales';
  }
}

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
    confirmSharedReturn,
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
    deleteRetailSale,
    resubmitInPersonSaleDocs,
    resubmitOrderToProduction,
    approveManagementOrder,
    returnOrderToSales,
    resetDemoData,
  } = useOrderStore();

  const {
    groups,
    users,
    currentUser,
    currentUserGroup,
    userAccessHelpers,
    isAuthenticated,
    login,
    quickLogin,
    logout,
    switchCurrentUser,
    toggleGroupPermission,
    setGroupSubgroupPermissions,
    setGroupCategoryPermissions,
    applyPresetToGroup,
    createGroup,
    deleteGroup,
    createUser,
    updateUser,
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
  const [proformaCustomerTarget, setProformaCustomerTarget] =
    useState<CustomerRecord | null>(null);
  const [proformaCatalogState, setProformaCatalogState] = useState<{
    open: boolean;
    details: CustomerOrderDraftDetails | null;
    rows: Array<{
      rowId: string;
      productName: string;
      requestedWeight: string;
      unitPrice: string;
      notes?: string;
    }>;
    orderNotes: string;
    zeroStockAcknowledged: boolean;
    error: string;
  }>({
    open: false,
    details: null,
    rows: [],
    orderNotes: '',
    zeroStockAcknowledged: false,
    error: '',
  });
  const [inPersonSaleModalOpen, setInPersonSaleModalOpen] = useState(false);
  const [inPersonPreselectedCustomer, setInPersonPreselectedCustomer] =
    useState<CustomerRecord | null>(null);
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

  // Ensure activePage is always permitted for the signed-in user
  useEffect(() => {
    if (!isAuthenticated) return;
    if (
      !canUserAccessDepartment(
        activePage,
        userAccessHelpers,
        currentUser,
        currentUserGroup
      )
    ) {
      const preferred = getDefaultPageForRole(
        currentUserGroup?.id ?? currentUser?.groupId ?? ''
      );
      const nextAllowed = resolveAllowedPageForUser(
        preferred,
        userAccessHelpers,
        currentUser,
        currentUserGroup
      );
      setSelectedOrderId(null);
      setSelectedCustomerId(null);
      setActivePage(nextAllowed);
    }
  }, [
    isAuthenticated,
    activePage,
    userAccessHelpers,
    currentUser,
    currentUserGroup,
  ]);

  // Compute daily order counts & unseen counts for the calendar bar
  const metricsByDate = useMemo<Record<string, DayBadgeMetrics>>(() => {
    const map: Record<string, DayBadgeMetrics> = {};
    const deptForSeen: WorkflowDepartment = activeWorkflowDept ?? 'production';

    for (const order of orders) {
      // Strict visibility isolation:
      // In-person sales appear ONLY in 'in_person_sales' and (non-retail only) in 'finance'
      if (activePage === 'in_person_sales') {
        if (!order.isInPersonSale) continue;
      } else if (activePage === 'finance') {
        if (order.isRetailSale) continue;
      } else {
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
        (activePage === 'production' || activePage === 'shipping') &&
        order.status === 'returned'
      ) {
        continue;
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

  const financeDayOrders = useMemo(
    () => dayOrders.filter((order) => !order.isRetailSale),
    [dayOrders]
  );

  const allRetailOrders = useMemo(
    () =>
      orders.filter((order) => Boolean(order.isInPersonSale && order.isRetailSale)),
    [orders]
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
    let returns = 0;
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
        if (order.isRetailSale) continue;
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

      // 3. Production: orders in production only (returns live in the dedicated Returns page)
      if (order.status === 'in_production') {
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
        (order.status === 'delivered' && Boolean(order.financeInvoicePending)) ||
        order.status === 'finance_discrepancy_review' ||
        hasPendingDriverDocs ||
        hasPendingSnapp ||
        hasUnconfirmedReturnInFinance
      ) {
        finance += 1;
      }

      // 5. Shipping: orders ready after Production (returns live in the dedicated Returns page)
      if (
        order.status === 'pending_shipping' ||
        order.status === 'pending_finance_approval'
      ) {
        shipping += 1;
      }

      // 5b. Shared Returns page (Production or Shipping): pending unconfirmed returns
      if (order.status === 'returned' && !isSharedReturnConfirmed(order)) {
        returns += 1;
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
      returns,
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
    proformaCustomerTarget !== null ||
    proformaCatalogState.open ||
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
    if (
      !canUserAccessDepartment(
        page,
        userAccessHelpers,
        currentUser,
        currentUserGroup
      )
    ) {
      pushToast(
        'عدم دسترسی به این بخش',
        'حساب کاربری شما مجوز مشاهده این بخش را ندارد.',
        'کنترل دسترسی',
        'warning'
      );
      return;
    }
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

    if (
      !canUserAccessDepartment(
        'customers',
        userAccessHelpers,
        currentUser,
        currentUserGroup
      )
    ) {
      pushToast(
        'عدم دسترسی به پرونده طرف حساب',
        'نقش کاربری شما مجوز مشاهده فهرست طرف حساب‌ها را ندارد.',
        'کنترل دسترسی',
        'warning'
      );
      return;
    }

    setSelectedOrderId(null);
    setSelectedCustomerId(target.id);
    setActivePage('customers');
  };

  const handleOpenCustomerProfileById = (customerId: string) => {
    if (
      !canUserAccessDepartment(
        'customers',
        userAccessHelpers,
        currentUser,
        currentUserGroup
      )
    ) {
      pushToast(
        'عدم دسترسی به پرونده طرف حساب',
        'نقش کاربری شما مجوز مشاهده فهرست طرف حساب‌ها را ندارد.',
        'کنترل دسترسی',
        'warning'
      );
      return;
    }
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

  const handleLogout = () => {
    logout();
    pushToast(
      'خروج از حساب کاربری',
      'شما با موفقیت خارج شدید. اکنون می‌توانید با نقش دیگری وارد شوید.',
      'احراز هویت',
      'info'
    );
  };

  if (!isAuthenticated) {
    return (
      <>
        <LoginPage
          users={users}
          groups={groups}
          onLogin={(identifier, password) => {
            const res = login(identifier, password);
            if (res.success && res.user) {
              const defaultPage = getDefaultPageForRole(res.user.groupId);
              setActivePage(defaultPage);
              pushToast(
                'ورود موفق به سامانه',
                `خوش آمدید، ${res.user.fullName} (${res.user.roleTitle})`,
                'احراز هویت',
                'success'
              );
            }
            return res;
          }}
          onQuickLogin={(userId) => {
            const res = quickLogin(userId);
            if (res.success && res.user) {
              const defaultPage = getDefaultPageForRole(res.user.groupId);
              setActivePage(defaultPage);
              pushToast(
                'ورود سریع موفق',
                `خوش آمدید، ${res.user.fullName} (${res.user.roleTitle})`,
                'احراز هویت',
                'success'
              );
            }
            return res;
          }}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const canAccessActivePage = canUserAccessDepartment(
    activePage,
    userAccessHelpers,
    currentUser,
    currentUserGroup
  );
  const canViewSalesBanner = canUserAccessDepartment(
    'sales',
    userAccessHelpers,
    currentUser,
    currentUserGroup
  );
  const canViewCalendarBar =
    Boolean(currentUser?.isSystemAdmin || currentUserGroup?.id === 'group-admins') ||
    userAccessHelpers.canView('section_calendar');

  return (
    <div className="flex flex-col h-[100dvh] overflow-hidden bg-[#f2f4f7] text-slate-900">
      {canViewSalesBanner && <EmergencySalesBanner items={inventoryItems} />}

      <div className="flex-1 min-h-0 flex overflow-hidden">
        <Sidebar
          activePage={activePage}
          onSelectPage={handleSelectPage}
          pendingCounts={pendingCountsByDept}
          onRequestReset={() => setResetOpen(true)}
          access={userAccessHelpers}
          currentUser={currentUser}
          currentUserGroup={currentUserGroup}
          onLogout={handleLogout}
          onSwitchUser={(userId) => {
            const target = users.find((u) => u.id === userId);
            switchCurrentUser(userId);
            if (target) {
              setActivePage(getDefaultPageForRole(target.groupId));
              pushToast(
                'تغییر کاربر به ' + target.fullName,
                `نقش جاری: ${target.roleTitle}`,
                'مدیریت کاربران',
                'success'
              );
            }
          }}
          users={users}
        />

      <main className="print-container flex-1 min-w-0 overflow-y-auto overflow-x-hidden px-3 py-3.5 pb-24 md:p-5 lg:p-6 md:pb-6">
        <div className="max-w-[1380px] mx-auto w-full min-w-0 flex flex-col gap-3.5 sm:gap-4">
          {/* Top Weekly Daily Calendar Bar */}
          {canAccessActivePage &&
            canViewCalendarBar &&
            activePage !== 'access' &&
            activePage !== 'users' &&
            activePage !== 'customers' &&
            activePage !== 'product_photos' &&
            activePage !== 'inventory' &&
            activePage !== 'returns' &&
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

          {!canAccessActivePage && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs">
              <h2 className="text-base font-bold text-slate-800 mb-2">
                عدم دسترسی به این بخش
              </h2>
              <p className="text-sm text-slate-500">
                نقش کاربری شما مجوز مشاهده این بخش را ندارد.
              </p>
            </div>
          )}

          {canAccessActivePage && activePage === 'sales' && (
            <SalesPage
              orders={standardDayOrders}
              printingOrderId={printingOrderId}
              access={userAccessHelpers}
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

          {canAccessActivePage && activePage === 'in_person_sales' && (
            <InPersonSalesPage
              orders={inPersonDayOrders}
              allRetailOrders={allRetailOrders}
              customers={customers}
              inventoryItems={inventoryItems}
              selectedDateKey={selectedDateKey}
              printingOrderId={printingOrderId}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenNewSale={() => {
                setInPersonPreselectedCustomer(null);
                setInPersonSaleModalOpen(true);
              }}
              onOpenNewSaleForCustomer={(cust) => {
                setInPersonPreselectedCustomer(cust);
                setInPersonSaleModalOpen(true);
              }}
              onCreateRetailSale={(input) => {
                createInPersonSale({ ...input, isRetailSale: true });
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
              }}
              onDeleteRetailSale={deleteRetailSale}
            />
          )}

          {canAccessActivePage && activePage === 'management' && (
            <ManagementPage
              orders={standardDayOrders}
              customers={customers}
              printingOrderId={printingOrderId}
              access={userAccessHelpers}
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

          {canAccessActivePage && activePage === 'production' && (
            <ProductionPage
              orders={standardDayOrders}
              inventoryItems={inventoryItems}
              printingOrderId={printingOrderId}
              access={userAccessHelpers}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenWeight={(order, item) => setWeightTarget({ order, item })}
            />
          )}

          {canAccessActivePage && activePage === 'inventory' && (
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

          {canAccessActivePage && activePage === 'display_price_list' && (
            <DisplayPriceListPage inventoryItems={inventoryItems} />
          )}

          {canAccessActivePage && activePage === 'supply_management' && (
            <SupplyManagementPage
              orders={orders}
              inventoryItems={inventoryItems}
              startDateKey={selectedDateKey}
              onOpenOrder={(orderId, deliveryDate) => {
                setSelectedDateKey(deliveryDate);
                if (
                  canUserAccessDepartment(
                    'sales',
                    userAccessHelpers,
                    currentUser,
                    currentUserGroup
                  )
                ) {
                  setActivePage('sales');
                  setSelectedOrderId(orderId);
                } else if (
                  canUserAccessDepartment(
                    'production',
                    userAccessHelpers,
                    currentUser,
                    currentUserGroup
                  )
                ) {
                  setActivePage('production');
                  setSelectedOrderId(orderId);
                }
              }}
              onNavigateToInventory={() => {
                if (
                  canUserAccessDepartment(
                    'inventory',
                    userAccessHelpers,
                    currentUser,
                    currentUserGroup
                  )
                ) {
                  setActivePage('inventory');
                }
              }}
              onPrint={handlePrintAll}
            />
          )}

          {canAccessActivePage && activePage === 'finance' && (
            <FinancePage
              orders={financeDayOrders}
              printingOrderId={printingOrderId}
              access={userAccessHelpers}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenCustomerProfile={handleOpenCustomerProfileFromOrder}
            />
          )}

          {canAccessActivePage && activePage === 'shipping' && (
            <ShippingPage
              orders={standardDayOrders}
              inventoryItems={inventoryItems}
              printingOrderId={printingOrderId}
              access={userAccessHelpers}
              onPrintAll={handlePrintAll}
              onPrintSingle={handlePrintSingle}
              onSelectDriver={setOrderDriver}
              onSubmitDelivery={submitDelivery}
              onSubmitSnappDelivery={submitSnappDelivery}
              onSubmitDiscrepancy={submitDiscrepancy}
              onOpenReturn={(order) => setReturnOrder(order)}
              onOpenShippingReturnReceive={(order) =>
                setShippingReturnReceiveOrder(order)
              }
              onConfirmReturn={confirmReturnByDepartment}
              onDriverMissingWarning={handleDriverMissingWarning}
              onCallCustomer={handleCallCustomer}
            />
          )}

          {canAccessActivePage && activePage === 'returns' && (
            <ReturnsPage
              orders={orders.filter((o) => !o.isInPersonSale)}
              printingOrderId={printingOrderId}
              currentUserName={currentUser?.fullName ?? 'کاربر سامانه'}
              currentUserDept={
                currentUserGroup?.id === 'group-production' ||
                (userAccessHelpers.canView('section_production') &&
                  !userAccessHelpers.canView('section_shipping'))
                  ? 'production'
                  : 'shipping'
              }
              onPrintAll={handlePrintAll}
              onPrintSingle={handlePrintSingle}
              onConfirmSharedReturn={(orderId) =>
                confirmSharedReturn(
                  orderId,
                  currentUser?.fullName ?? 'کاربر سامانه',
                  currentUserGroup?.id === 'group-production' ||
                    (userAccessHelpers.canView('section_production') &&
                      !userAccessHelpers.canView('section_shipping'))
                    ? 'production'
                    : 'shipping'
                )
              }
              onOpenReceiveReturnModal={(order) =>
                setShippingReturnReceiveOrder(order)
              }
            />
          )}

          {canAccessActivePage && activePage === 'driver' && (
            <DriverPage
              orders={standardDayOrders}
              printingOrderId={printingOrderId}
              access={userAccessHelpers}
              onPrintAll={handlePrintAll}
              onSelectOrder={(orderId) => setSelectedOrderId(orderId)}
              onOpenLocationModal={(order, mode) =>
                setLocationModal({ orderId: order.id, mode })
              }
              onCallCustomer={handleCallCustomer}
              onOpenDriverReturn={(order) => setDriverReturnOrder(order)}
            />
          )}

          {canAccessActivePage && activePage === 'access' && (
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

          {canAccessActivePage && activePage === 'users' && (
            <UsersPage
              users={users}
              groups={groups}
              currentUser={currentUser}
              onSwitchUser={(userId) => {
                const target = users.find((u) => u.id === userId);
                switchCurrentUser(userId);
                if (target) {
                  const targetPage = getDefaultPageForRole(target.groupId);
                  setActivePage(targetPage);
                  pushToast(
                    'تغییر هویت به ' + target.fullName,
                    `شما اکنون با هویت «${target.fullName}» (${target.roleTitle}) فعالیت می‌کنید.`,
                    'مدیریت کاربران',
                    'success'
                  );
                }
              }}
              onCreateUser={(fullName, roleTitle, phone, groupId, username, password) => {
                const created = createUser(
                  fullName,
                  roleTitle,
                  phone,
                  groupId,
                  username,
                  password
                );
                pushToast(
                  'کاربر جدید با موفقیت اضافه شد',
                  `کاربر «${created.fullName}» با سمت «${created.roleTitle}» تعریف گردید.`,
                  'مدیریت کاربران',
                  'success'
                );
                return created;
              }}
              onUpdateUser={(userId, updates) => {
                updateUser(userId, updates);
                pushToast(
                  'مشخصات کاربر ذخیره شد',
                  'اطلاعات کاربر با موفقیت به‌روزرسانی شدند.',
                  'مدیریت کاربران',
                  'success'
                );
              }}
              onAssignUserToGroup={(userId, groupId) => {
                const user = users.find((u) => u.id === userId);
                const group = groups.find((g) => g.id === groupId);
                assignUserToGroup(userId, groupId);
                if (user && group) {
                  pushToast(
                    'تغییر نقش و دسترسی کاربر',
                    `کاربر «${user.fullName}» به گروه «${group.name}» متصل شد.`,
                    'مدیریت کاربران',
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
                    'مدیریت کاربران',
                    'warning'
                  );
                }
              }}
              onNavigateToAccess={() => setActivePage('access')}
            />
          )}

          {canAccessActivePage &&
            activePage === 'customers' &&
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
                onOpenNewInvoice={(cust) => {
                  setProformaCustomerTarget(cust);
                }}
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

          {canAccessActivePage && activePage === 'product_photos' && (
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
          onSwitchCurrentUser={
            currentUser.isSystemAdmin || currentUserGroup?.id === 'group-admins'
              ? switchCurrentUser
              : undefined
          }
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

      {/* Main Order Detail & Action Popup Modal (Sales / Management / Production / Finance; Shipping uses inline accordion) */}
      {(activePage === 'sales' ||
        activePage === 'management' ||
        activePage === 'production' ||
        activePage === 'finance') && (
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
          access={userAccessHelpers}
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
          access={userAccessHelpers}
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
            const dept: 'production' | 'shipping' =
              currentUserGroup?.id === 'group-production' ||
              (userAccessHelpers.canView('section_production') &&
                !userAccessHelpers.canView('section_shipping'))
                ? 'production'
                : 'shipping';
            receiveReturnInShipping(
              shippingReturnReceiveOrder.id,
              shippingWeights,
              shippingNote,
              currentUser?.fullName ?? 'کاربر سامانه',
              dept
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

      {/* Counterparty Profile Step 1: Order Details Modal (جزییات سفارش) */}
      <CustomerOrderDetailsModal
        open={proformaCustomerTarget !== null}
        customer={proformaCustomerTarget}
        defaultDateKey={selectedDateKey}
        defaultSalesRepName={currentUser?.fullName ?? 'امیر مرادصالح'}
        onClose={() => setProformaCustomerTarget(null)}
        onStartOrder={(details) => {
          setProformaCustomerTarget(null);
          setProformaCatalogState((prev) => ({
            open: true,
            details,
            rows: prev.details?.customerId === details.customerId ? prev.rows : [],
            orderNotes:
              prev.details?.customerId === details.customerId ? prev.orderNotes : '',
            zeroStockAcknowledged: false,
            error: '',
          }));
        }}
      />

      {/* Counterparty Profile Step 2: Product Catalog Picker + Direct Proforma Submission */}
      <ProductCatalogPickerModal
        open={proformaCatalogState.open}
        inventoryItems={inventoryItems}
        existingRows={proformaCatalogState.rows}
        proformaOrderContext={proformaCatalogState.details}
        orderNotes={proformaCatalogState.orderNotes}
        onOrderNotesChange={(orderNotes) =>
          setProformaCatalogState((prev) => ({ ...prev, orderNotes }))
        }
        proformaError={proformaCatalogState.error}
        zeroStockAcknowledged={proformaCatalogState.zeroStockAcknowledged}
        onZeroStockAcknowledgeChange={(checked) =>
          setProformaCatalogState((prev) => ({
            ...prev,
            zeroStockAcknowledged: checked,
            error: checked ? '' : prev.error,
          }))
        }
        onBackToDetails={() => {
          const custId = proformaCatalogState.details?.customerId;
          const matched = custId
            ? customers.find((c) => c.id === custId) ?? null
            : null;
          setProformaCatalogState((prev) => ({ ...prev, open: false }));
          if (matched) {
            setProformaCustomerTarget(matched);
          }
        }}
        onAddProduct={(payload: CatalogPickerAddPayload) => {
          setProformaCatalogState((prev) => {
            const norm = (t: string) =>
              t.trim().toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').replace(/\s+/g, ' ');
            const matchIdx = prev.rows.findIndex(
              (r) =>
                norm(r.productName) === norm(payload.productName) &&
                Math.round(parseFloat(r.unitPrice)) === payload.unitPrice &&
                (r.notes ?? '').trim() === (payload.notes ?? '').trim()
            );
            const nextRows =
              matchIdx >= 0
                ? prev.rows.map((r, i) =>
                    i === matchIdx
                      ? {
                          ...r,
                          requestedWeight: String(
                            Number(
                              (
                                (parseFloat(r.requestedWeight) || 0) +
                                payload.requestedWeight
                              ).toFixed(2)
                            )
                          ),
                        }
                      : r
                  )
                : [
                    ...prev.rows,
                    {
                      rowId: `pf-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      productName: payload.productName,
                      requestedWeight: String(payload.requestedWeight),
                      unitPrice: String(payload.unitPrice),
                      notes: payload.notes ?? '',
                    },
                  ];
            return {
              ...prev,
              rows: nextRows,
              error: '',
              zeroStockAcknowledged: false,
            };
          });

          const inv = payload.inventoryItem;
          if (inv && inv.totalWeight <= 0) {
            playWarningBeep();
            pushToast(
              `هشدار عدم موجودی: ${inv.name}`,
              'موجودی این کالا صفر است. لطفاً به مشتری اعلام شود که تامین این کالا تضمینی نیست و ممکن است سفارش به دلیل عدم موجودی کنسل شود.',
              'آلارم موجودی انبار',
              'danger'
            );
          }
        }}
        onRemoveRow={(rowId) => {
          setProformaCatalogState((prev) => ({
            ...prev,
            rows: prev.rows.filter((r) => r.rowId !== rowId),
            error: '',
          }));
        }}
        onUpdateRowNote={(rowId, notesVal) => {
          setProformaCatalogState((prev) => ({
            ...prev,
            rows: prev.rows.map((r) =>
              r.rowId === rowId ? { ...r, notes: notesVal } : r
            ),
          }));
        }}
        onSubmitProforma={() => {
          const { details, rows, orderNotes, zeroStockAcknowledged } =
            proformaCatalogState;
          if (!details) return;

          if (rows.length === 0) {
            setProformaCatalogState((prev) => ({
              ...prev,
              error: 'لطفاً حداقل یک محصول به سبد سفارش اضافه کنید.',
            }));
            return;
          }

          const norm = (t: string) =>
            t.trim().toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').replace(/\s+/g, ' ');
          const hasZeroStock = rows.some((r) => {
            const inv = inventoryItems.find(
              (i) => norm(i.name) === norm(r.productName)
            );
            return Boolean(inv && inv.totalWeight <= 0);
          });

          if (hasZeroStock && !zeroStockAcknowledged) {
            playWarningBeep();
            setProformaCatalogState((prev) => ({
              ...prev,
              error:
                'پیش از ثبت نهایی، لطفاً تاییدیه اطلاع‌رسانی کالای ناموجود به مشتری را تیک بزنید.',
            }));
            return;
          }

          const parsedItems = rows.map((r) => ({
            productName: r.productName.trim(),
            requestedWeight: Number(
              (parseFloat(r.requestedWeight) || 0).toFixed(2)
            ),
            unitPrice: Math.round(parseFloat(r.unitPrice) || 0),
            notes: r.notes?.trim() || undefined,
          }));

          const input: CreateOrderInput = {
            customerId: details.customerId,
            customerName: details.customerName,
            customerPhone: details.customerPhone,
            customerStanding: details.customerStanding,
            customerStandingLabel: details.customerStandingLabel,
            salesRepName: details.salesRepName,
            district: details.district,
            address: details.address,
            deliveryDate: details.deliveryDate,
            deliverySlot: details.deliverySlot,
            notes: orderNotes.trim(),
            items: parsedItems,
          };

          const fulfillmentType = determineOrderFulfillmentType(
            input.items,
            inventoryItems
          );
          createOrder({ ...input, fulfillmentType });

          const exhaustedEmergencyItems = recordEmergencyProductSales(
            input.items.map((it) => ({
              productName: it.productName,
              weightKg: it.requestedWeight,
            })),
            details.salesRepName || currentUser?.fullName || 'امیر مرادصالح'
          );
          if (exhaustedEmergencyItems.length > 0) {
            pushToast(
              'سهمیه فروش اورژانسی تکمیل شد',
              `مقدار فروش اورژانسی ${exhaustedEmergencyItems.join('، ')} به پایان رسید و از نوار فروش اورژانسی حذف شد.`,
              'فروش اورژانسی',
              'info'
            );
          }

          const totalWeight = Number(
            input.items
              .reduce((sum, it) => sum + it.requestedWeight, 0)
              .toFixed(2)
          );
          addEvent(details.customerId, {
            title: `ثبت پیش‌فاکتور / سفارش جدید (${input.items.length} قلم · ${totalWeight} کیلو)`,
            description:
              input.notes.trim() ||
              'پیش‌فاکتور جدید از طریق پروفایل طرف حساب ثبت و وارد فرآیند فروش شد.',
            type: 'financial',
          });

          if (input.deliveryDate !== selectedDateKey) {
            setSelectedDateKey(input.deliveryDate);
          }

          setProformaCatalogState({
            open: false,
            details: null,
            rows: [],
            orderNotes: '',
            zeroStockAcknowledged: false,
            error: '',
          });
        }}
        onClose={() =>
          setProformaCatalogState({
            open: false,
            details: null,
            rows: [],
            orderNotes: '',
            zeroStockAcknowledged: false,
            error: '',
          })
        }
      />

      {/* In-Person Sales: Create New Walk-In Sale Modal */}
      <NewInPersonSaleModal
        open={inPersonSaleModalOpen}
        defaultDateKey={selectedDateKey}
        weekDays={weekDays}
        inventoryItems={inventoryItems}
        customers={customers}
        preselectedCustomer={inPersonPreselectedCustomer}
        onClose={() => {
          setInPersonSaleModalOpen(false);
          setInPersonPreselectedCustomer(null);
        }}
        onCreateSale={(input) => {
          let linkedCustomerId = input.customerId;
          let addedNewCustomerName: string | null = null;

          if (!input.isRetailSale) {
            const normText = (s: string) =>
              s
                .trim()
                .toLowerCase()
                .replace(/ي/g, 'ی')
                .replace(/ك/g, 'ک')
                .replace(/\u200c/g, ' ')
                .replace(/\s+/g, ' ');
            const normDigits = (s: string) =>
              s
                .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
                .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
                .replace(/\D/g, '');

            const targetName = normText(input.customerName);
            const targetPhone = normDigits(input.customerPhone ?? '');

            const existingCustomer =
              (linkedCustomerId
                ? customers.find((c) => c.id === linkedCustomerId)
                : undefined) ??
              customers.find((c) => {
                if (targetName && normText(c.name) === targetName) return true;
                if (
                  targetPhone.length >= 7 &&
                  c.contacts.some(
                    (cnt) => normDigits(cnt.phone) === targetPhone
                  )
                ) {
                  return true;
                }
                return false;
              });

            if (existingCustomer) {
              linkedCustomerId = existingCustomer.id;
            } else {
              const createdCustomer = createCustomer({
                name: input.customerName.trim(),
                managerName: input.customerName.trim(),
                businessType: 'مشتری حضوری',
                relationshipType: 'customer',
                province: 'تهران',
                city: 'تهران',
                address: 'خرید حضوری',
                phone: input.customerPhone?.trim() || '',
                salesRep: currentUser?.fullName || 'امیر مرادصالح',
                crmRep: '—',
                standing: 'green',
                credit: {
                  paymentMode: 'cash',
                  creditLimitRial: 0,
                  usedCreditRial: 0,
                  creditTermDays: 0,
                  daysRemaining: null,
                },
                notes: 'ثبت‌شده به‌صورت خودکار از بخش فروش حضوری',
              });
              linkedCustomerId = createdCustomer.id;
              addedNewCustomerName = createdCustomer.name;
            }
          }

          createInPersonSale({
            ...input,
            customerId: linkedCustomerId,
          });

          if (addedNewCustomerName) {
            pushToast(
              'طرف حساب جدید ذخیره شد',
              `«${addedNewCustomerName}» به لیست طرف حساب‌ها اضافه شد تا در سفارش‌های بعدی قابل جستجو و انتخاب باشد.`,
              'لیست طرف حساب‌ها',
              'info'
            );
          }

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
