import React, { useState, useMemo } from 'react';
import type { CustomerNotification } from '../types';
import {
  Bell,
  Check,
  CheckCircle2,
  Clock,
  ChevronRight,
  ClipboardList,
  FileText,
  Truck,
  AlertTriangle,
} from '../components/Icons';
import AnimatedContent from '../components/AnimatedContent';

export interface NotificationsProps {
  notifications: CustomerNotification[];
  onMarkAllRead: () => void;
  onSelectNotification: (notif: CustomerNotification) => void;
}

export const Notifications: React.FC<NotificationsProps> = ({
  notifications,
  onMarkAllRead,
  onSelectNotification,
}) => {
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'UNREAD' | 'ESTIMATES' | 'DELIVERIES'>('ALL');

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.readAt).length;
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    return notifications.filter((notif) => {
      if (activeFilter === 'UNREAD') return !notif.readAt;
      if (activeFilter === 'ESTIMATES') {
        const text = `${notif.title} ${notif.message} ${notif.type || ''}`.toLowerCase();
        return text.includes('estimate') || text.includes('quote') || text.includes('quotation') || text.includes('approval');
      }
      if (activeFilter === 'DELIVERIES') {
        const text = `${notif.title} ${notif.message} ${notif.type || ''}`.toLowerCase();
        return text.includes('delivery') || text.includes('dispatch') || text.includes('rider') || text.includes('transit') || text.includes('tracking') || text.includes('preparing');
      }
      return true;
    });
  }, [notifications, activeFilter]);

  const formatTimestamp = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const isToday =
        date.getDate() === now.getDate() &&
        date.getMonth() === now.getMonth() &&
        date.getFullYear() === now.getFullYear();

      const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (isToday) return `Today, ${time}`;

      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const isYesterday =
        date.getDate() === yesterday.getDate() &&
        date.getMonth() === yesterday.getMonth() &&
        date.getFullYear() === yesterday.getFullYear();

      if (isYesterday) return `Yesterday, ${time}`;

      return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
    } catch {
      return '';
    }
  };

  const getNotificationVisuals = (notif: CustomerNotification) => {
    const type = (notif.type || '').toUpperCase();
    const text = `${notif.title} ${notif.message} ${notif.type || ''}`.toLowerCase();

    if (type === 'ORDER_PAYMENT_FAILED' || type === 'ORDER_PAYMENT_PENDING' || type === 'ORDER_CUSTOMER_APPROVED' || type === 'ORDER_APPROVED') {
      return {
        icon: <AlertTriangle size={20} />,
        iconClass: type === 'ORDER_PAYMENT_FAILED' ? 'icon-red' : 'icon-amber',
        tag: 'Payment',
        actionLabel: type === 'ORDER_PAYMENT_FAILED' ? 'Retry Payment' : 'Proceed to Payment',
      };
    }

    if (type === 'QUOTATION_RECEIVED' || text.includes('estimate') || text.includes('quote') || text.includes('quotation')) {
      return {
        icon: <FileText size={20} />,
        iconClass: 'icon-amber',
        tag: 'Estimate',
        actionLabel: 'Review Estimate',
      };
    }

    if (text.includes('delivery') || text.includes('dispatch') || text.includes('rider') || text.includes('transit') || text.includes('tracking') || type === 'ORDER_PAYMENT_SUCCESSFUL' || type === 'ORDER_PREPARING') {
      return {
        icon: <Truck size={20} />,
        iconClass: 'icon-blue',
        tag: 'Delivery',
        actionLabel: 'Track Delivery',
      };
    }

    if (text.includes('clarification') || text.includes('signature') || text.includes('doctor')) {
      return {
        icon: <AlertTriangle size={20} />,
        iconClass: 'icon-red',
        tag: 'Prescription',
        actionLabel: 'Review Notice',
      };
    }

    if (text.includes('request') || text.includes('submitted')) {
      return {
        icon: <ClipboardList size={20} />,
        iconClass: 'icon-green',
        tag: 'Request',
        actionLabel: 'View Request',
      };
    }

    return {
      icon: <Bell size={20} />,
      iconClass: 'icon-green',
      tag: 'Update',
      actionLabel: 'View Details',
    };
  };

  const extractOrderCode = (text: string) => {
    const match = text.match(/\b(MG-[A-Z0-9]{6,}|[A-Z]{2,4}-\d{4}-[A-Z0-9]+)\b/);
    return match ? match[1] : null;
  };

  return (
    <div className="notifications-container">
      {/* Header Row */}
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Notification Center</h1>
          <p className="page-subheading">
            Updates on your medicine quote requests, pharmacist reviews, prescription notices, and driver dispatches.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            className="btn-outline"
            style={{ width: 'auto', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={onMarkAllRead}
          >
            <Check size={13} />
            <span>Mark All Read</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      {notifications.length > 0 && (
        <div className="notifications-tabs">
          <button
            type="button"
            className={`notification-tab-btn ${activeFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setActiveFilter('ALL')}
          >
            <span>All Updates</span>
            <span className="notification-tab-badge">{notifications.length}</span>
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              className={`notification-tab-btn ${activeFilter === 'UNREAD' ? 'active' : ''}`}
              onClick={() => setActiveFilter('UNREAD')}
            >
              <span>Unread</span>
              <span className="notification-tab-badge">{unreadCount}</span>
            </button>
          )}

          <button
            type="button"
            className={`notification-tab-btn ${activeFilter === 'ESTIMATES' ? 'active' : ''}`}
            onClick={() => setActiveFilter('ESTIMATES')}
          >
            <span>Estimates &amp; Quotes</span>
          </button>

          <button
            type="button"
            className={`notification-tab-btn ${activeFilter === 'DELIVERIES' ? 'active' : ''}`}
            onClick={() => setActiveFilter('DELIVERIES')}
          >
            <span>Deliveries</span>
          </button>
        </div>
      )}

      {/* List or Empty State */}
      {notifications.length === 0 ? (
        <div className="notification-empty-state">
          <div className="empty-state-icon">
            <Bell size={28} />
          </div>
          <h3 className="empty-state-title">No Notifications Yet</h3>
          <p className="empty-state-desc" style={{ margin: '0 auto' }}>
            You will receive instant alerts here as your fulfilling pharmacy reviews prescriptions, prepares price estimates, and assigns express delivery partners.
          </p>
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="notification-empty-state">
          <div className="empty-state-icon">
            <CheckCircle2 size={28} />
          </div>
          <h3 className="empty-state-title">All Caught Up!</h3>
          <p className="empty-state-desc" style={{ margin: '0 auto' }}>
            No notifications in this filter category.
          </p>
        </div>
      ) : (
        <div className="notification-list">
          {filteredNotifications.map((notif) => {
            const { icon, iconClass, tag, actionLabel } = getNotificationVisuals(notif);
            const isUnread = !notif.readAt;
            const orderCode = extractOrderCode(`${notif.message} ${notif.title}`);

            return (
              <AnimatedContent
                key={`${activeFilter}-${notif.id}`}
                distance={16}
                duration={0.45}
                ease="power2.out"
                threshold={0.02}
                trigger="scroll"
                once
              >
                <div
                  className={`notification-card ${isUnread ? 'unread' : ''}`}
                  onClick={() => onSelectNotification(notif)}
                  role="button"
                  tabIndex={0}
                >
                {/* Visual Icon Box */}
                <div className={`notification-icon-box ${iconClass}`}>
                  {icon}
                </div>

                {/* Content Body */}
                <div className="notification-content">
                  <div className="notification-header-row">
                    <div className="notification-title-wrap">
                      <span className="notification-tag">{tag}</span>
                      {isUnread && (
                        <span className="notification-new-badge">
                          <span className="notification-new-dot" />
                          New
                        </span>
                      )}
                      <h3 className="notification-card-title">{notif.title}</h3>
                    </div>
                    <div className="notification-time">
                      <Clock size={12} />
                      <span>{formatTimestamp(notif.createdAt)}</span>
                    </div>
                  </div>

                  <p className="notification-message">
                    {notif.message}
                  </p>

                  <div className="notification-footer-meta">
                    {orderCode ? (
                      <span className="notification-ref-badge">Ref: {orderCode}</span>
                    ) : (
                      <span />
                    )}
                    <span className="notification-action-hint">
                      <span>{actionLabel}</span>
                      <ChevronRight size={13} />
                    </span>
                  </div>
                </div>
                </div>
              </AnimatedContent>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Notifications;
