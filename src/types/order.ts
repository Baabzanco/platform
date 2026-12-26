import { CustomerStandingTier } from './customer';

export type Department =
  | 'sales'
  | 'in_person_sales'
  | 'management'
  | 'production'
  | 'inventory'
  | 'supply_management'
  | 'finance'
  | 'shipping'
  | 'returns'
  | 'driver'
  | 'access'
  | 'users'
  | 'customers'
  | 'product_photos'
  | 'display_price_list';

export type WorkflowDepartment = 'production' | 'finance' | 'shipping';

export type NotificationDepartment = 'sales' | 'management' | WorkflowDepartment;

export type ReturnToSalesSource =
  | 'management'
  | 'production'
  | 'finance'
  | 'shipping'
  | 'driver';

export type OrderStatus =
  | 'returned_to_sales'
  | 'pending_management_approval'
  | 'in_production'
  | 'pending_finance_approval'
  | 'finance_discrepancy_review'
  | 'pending_shipping'
  | 'delivered'
  | 'returned'
  | 'rejected';

export type OrderFulfillmentType = 'confirmed_sale' | 'pre_order';

export interface OrderItem {
  id: string;
  productName: string;
  requestedWeight: number;
  producedWeight: number | null;
  revisedWeight: number | null;
  previousWeightBeforeDiscrepancy: number | null;
  deliveredWeight: number | null;
  returnedWeight: number;
  unitPrice: number; // Rials per kg
  notes?: string;
}

export interface RejectionRecord {
  source: WorkflowDepartment;
  reason: string;
  timestamp: string;
}

export interface SalesReturnRecord {
  source: ReturnToSalesSource;
  reason: string;
  timestamp: string;
}

export interface ManagementApprovalRecord {
  approved: boolean;
  approvedBy: string;
  approvedAt: string;
  note?: string;
}

export interface DiscrepancyRecord {
  note: string;
  changes: Array<{
    productName: string;
    oldWeight: number;
    newWeight: number;
  }>;
  timestamp: string;
}

export interface ReturnDepartmentConfirmation {
  confirmed: boolean;
  confirmedAt?: string;
}

export type ReturnScope = 'full_order' | 'partial';

export type ReturnWorkflowStage =
  | 'awaiting_shipping_receive'
  | 'awaiting_prod_and_finance'
  | 'completed';

export interface ReturnItemEntry {
  itemId: string;
  productName: string;
  weight: number;
  driverWeight?: number;
  shippingWeight?: number;
  unitPrice?: number;
  totalRial?: number;
}

export interface SharedReturnConfirmation {
  confirmed: boolean;
  confirmedBy?: string;
  confirmedByDept?: 'production' | 'shipping';
  confirmedAt?: string;
}

export interface ReturnRecord {
  initiatedBy?: 'driver' | 'shipping';
  driverName?: string;
  scope?: ReturnScope;
  stage?: ReturnWorkflowStage;
  items: ReturnItemEntry[];
  notes: string;
  timestamp: string;
  shippingReceivedAt?: string;
  shippingNote?: string;
  confirmations: Record<WorkflowDepartment, ReturnDepartmentConfirmation>;
  sharedConfirmation?: SharedReturnConfirmation;
}

export interface UploadedDocumentPhoto {
  dataUrl: string;
  fileName: string;
  uploadedAt: string;
}

export interface DriverDeliveryRecord {
  invoicePhoto?: UploadedDocumentPhoto;
  paymentReceiptPhoto?: UploadedDocumentPhoto;
  completedAt?: string;
  sentToFinance: boolean;
  financeVerified?: boolean;
  financeVerifiedAt?: string;
  financeRejected?: boolean;
  financeRejectionReason?: string;
  financeRejectedAt?: string;
  rejectedDocs?: {
    invoice?: boolean;
    paymentReceipt?: boolean;
  };
}

export interface CustomerLocation {
  lat: number;
  lng: number;
  savedAt: string;
  note?: string;
}

export interface SnappDeliveryRecord {
  dispatchTime: string;
  driverName: string;
  driverPhone: string;
  submittedAt: string;
  financeVerified?: boolean;
  financeVerifiedAt?: string;
}

export interface SnappDeliveryInput {
  dispatchTime: string;
  driverName: string;
  driverPhone: string;
}

export interface Order {
  id: string;
  code: string;
  deliverySlot: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerStanding?: CustomerStandingTier;
  customerStandingLabel?: string;
  district: string;
  address: string;
  notes: string;
  callDurationSeconds: number;
  status: OrderStatus;
  items: OrderItem[];
  driverName: string;
  routeOrder: number;
  customerLocation?: CustomerLocation;
  driverDelivery?: DriverDeliveryRecord;
  snappDelivery?: SnappDeliveryRecord;
  rejection?: RejectionRecord;
  salesReturn?: SalesReturnRecord;
  managementApproval?: ManagementApprovalRecord;
  discrepancy?: DiscrepancyRecord;
  returnRecord?: ReturnRecord;
  deliveryDate: string; // e.g. "1405-09-01"
  seenByDept: Record<WorkflowDepartment, boolean>;
  createdAt: string;
  createdAtTimestamp?: number;
  lastActionAt: number;
  fulfillmentType?: OrderFulfillmentType;
  isInPersonSale?: boolean;
  isRetailSale?: boolean;
  inPersonPaymentMethod?: string;
  financeInvoicePending?: boolean;
}

export interface CreateOrderItemInput {
  productName: string;
  requestedWeight: number;
  unitPrice: number;
  notes?: string;
}

export interface CreateOrderInput {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerStanding?: CustomerStandingTier;
  customerStandingLabel?: string;
  salesRepName?: string;
  district: string;
  address: string;
  deliveryDate: string;
  deliverySlot: string;
  notes: string;
  fulfillmentType?: OrderFulfillmentType;
  items: CreateOrderItemInput[];
}

export interface CreateInPersonSaleInput {
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  paymentMethod: string;
  deliveryDate: string;
  notes?: string;
  isRetailSale?: boolean;
  invoicePhoto?: UploadedDocumentPhoto;
  paymentReceiptPhoto?: UploadedDocumentPhoto;
  items: Array<{
    productName: string;
    weight: number;
    unitPrice: number;
  }>;
}

export interface Driver {
  id: string;
  name: string;
  vehicle: string;
}

export interface ProductCatalogItem {
  name: string;
  defaultUnitPrice: number;
}

export type ToastType = 'danger' | 'warning' | 'success' | 'info';

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  tag: string;
  type: ToastType;
}

export interface UnreadNotification {
  id: string;
  title: string;
  message: string;
  deptLabel: string;
  type: ToastType;
}

export interface PrepAllocation {
  orderId: string;
  itemId: string;
  orderCode: string;
  deliverySlot: string;
  createdAt: string;
  fulfillmentType?: OrderFulfillmentType;
  requestedWeight: number;
  producedWeight: number | null;
}

export interface PrepProductRow {
  productName: string;
  allocations: PrepAllocation[];
  totalRequestedWeight: number;
  totalProducedWeight: number;
}
