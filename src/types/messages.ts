export interface DirectMessageCustomerRef {
  customerId: string;
  customerName: string;
  accountCode?: string;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  text: string;
  createdAt: string;
  timestamp: number;
  readByRecipient: boolean;
  customerRef?: DirectMessageCustomerRef;
}
