import { useCallback, useEffect, useState } from 'react';
import {
  DirectMessage,
  DirectMessageCustomerRef,
} from '../types/messages';
import { AppUser } from '../types/permissions';

const MESSAGES_STORAGE_KEY = 'app_direct_messages_v1';

function formatNowLabel(): string {
  try {
    const time = new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
    return `امروز · ${time}`;
  } catch {
    return 'امروز';
  }
}

const INITIAL_MESSAGES: DirectMessage[] = [
  {
    id: 'dm-seed-1',
    senderId: 'user-finance-1',
    senderName: 'سارا محمدی',
    recipientId: 'user-admin',
    recipientName: 'امیر مرادصالح',
    text: 'سلام آقای مرادصالح، لطفاً پرونده مشتری «رستوران بورسا کباب اوی» را جهت هماهنگی تسویه نقدی بررسی بفرمایید.',
    createdAt: 'امروز · ۱۰:۱۵',
    timestamp: Date.now() - 1000 * 60 * 45,
    readByRecipient: false,
    customerRef: {
      customerId: 'cust-1',
      customerName: 'رستوران بورسا کباب اوی (شعبه ایران مال) / خانم احرابی',
      accountCode: '25286',
    },
  },
];

function loadInitialMessages(): DirectMessage[] {
  try {
    const raw = localStorage.getItem(MESSAGES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as DirectMessage[];
      }
    }
  } catch {
    // Fallback to initial seed messages
  }
  return INITIAL_MESSAGES;
}

export function useMessagesStore() {
  const [messages, setMessages] = useState<DirectMessage[]>(() =>
    loadInitialMessages()
  );

  useEffect(() => {
    try {
      localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  const sendDirectMessage = useCallback(
    (
      sender: AppUser,
      recipient: AppUser,
      text: string,
      customerRef?: DirectMessageCustomerRef
    ) => {
      const clean = text.trim();
      if (!clean) return;
      const now = Date.now();
      const msg: DirectMessage = {
        id: `dm-${now}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: sender.id,
        senderName: sender.fullName,
        recipientId: recipient.id,
        recipientName: recipient.fullName,
        text: clean,
        createdAt: formatNowLabel(),
        timestamp: now,
        readByRecipient: sender.id === recipient.id,
        customerRef,
      };
      setMessages((prev) => [...prev, msg]);
    },
    []
  );

  const sendMentionNotifications = useCallback(
    (
      sender: AppUser,
      recipients: AppUser[],
      text: string,
      customerRef: DirectMessageCustomerRef
    ) => {
      const clean = text.trim();
      if (!clean || recipients.length === 0) return;

      const uniqueRecipients = Array.from(
        new Map(recipients.map((u) => [u.id, u])).values()
      );
      const baseTime = Date.now();
      const label = formatNowLabel();

      const created: DirectMessage[] = uniqueRecipients.map((recipient, idx) => ({
        id: `dm-mention-${baseTime}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: sender.id,
        senderName: sender.fullName,
        recipientId: recipient.id,
        recipientName: recipient.fullName,
        text: clean,
        createdAt: label,
        timestamp: baseTime + idx,
        readByRecipient: recipient.id === sender.id,
        customerRef,
      }));

      setMessages((prev) => [...prev, ...created]);
    },
    []
  );

  const markThreadRead = useCallback(
    (currentUserId: string, peerUserId: string) => {
      setMessages((prev) => {
        let changed = false;
        const next = prev.map((m) => {
          if (
            m.recipientId === currentUserId &&
            m.senderId === peerUserId &&
            !m.readByRecipient
          ) {
            changed = true;
            return { ...m, readByRecipient: true };
          }
          return m;
        });
        return changed ? next : prev;
      });
    },
    []
  );

  const resetMessages = useCallback(() => {
    setMessages(INITIAL_MESSAGES);
    localStorage.removeItem(MESSAGES_STORAGE_KEY);
  }, []);

  return {
    messages,
    sendDirectMessage,
    sendMentionNotifications,
    markThreadRead,
    resetMessages,
  };
}
