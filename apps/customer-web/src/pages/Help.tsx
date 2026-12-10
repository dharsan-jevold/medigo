import React from 'react';
import {
  Phone,
  MessageCircle,
  CheckCircle2,
} from '../components/Icons';
import AnimatedContent from '../components/AnimatedContent';

export interface HelpProps {
  supportCategory: string;
  supportMessage: string;
  supportSuccessNotice: boolean;
  busy: boolean;
  onSetCategory: (cat: string) => void;
  onSetMessage: (msg: string) => void;
  onSubmitTicket: (e: React.FormEvent) => void;
}

export const Help: React.FC<HelpProps> = ({
  supportCategory,
  supportMessage,
  supportSuccessNotice,
  busy,
  onSetCategory,
  onSetMessage,
  onSubmitTicket,
}) => {
  return (
    <AnimatedContent
      distance={22}
      duration={0.5}
      stagger={0.08}
      trigger="mount"
      style={{ width: '100%', margin: 0 }}
    >
      <div className="page-header-row">
        <div>
          <h1 className="page-heading">Patient Help & Support Center</h1>
          <p className="page-subheading">
            Have questions about prescription clarity, medicine quotes, or delivery status? Reach our dedicated healthcare team.
          </p>
        </div>
      </div>

      {/* Instant Contact Channels */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginBottom: 24 }}>
        <a
          href="tel:1800633446"
          className="support-contact-card"
          style={{
            textDecoration: 'none',
            backgroundColor: '#f0f6f2',
            border: '1px solid #dbe8df',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <Phone size={24} color="var(--color-primary)" />
          <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>Toll-Free Helpline</strong>
          <span style={{ fontSize: 14, color: 'var(--color-primary)', fontWeight: 600 }}>1800-ZIVIPLUS</span>
          <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Available 6:00 AM – 11:00 PM</span>
        </a>

        <a
          href="https://wa.me/919876543210"
          className="support-contact-card whatsapp-contact-card"
          target="_blank"
          rel="noreferrer"
          style={{
            textDecoration: 'none',
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: 12,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <MessageCircle size={24} color="#166534" />
          <strong style={{ fontSize: 14, color: '#166534' }}>WhatsApp Care Chat</strong>
          <span style={{ fontSize: 14, color: '#16a34a', fontWeight: 600 }}>+91 98765 43210</span>
          <span style={{ fontSize: 12, color: '#15803d' }}>Instant Pharmacist Response</span>
        </a>
      </div>

      {/* Inquiry Ticket Form */}
      <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 22, marginBottom: 24 }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 600 }}>Submit Support Inquiry</h3>

        {supportSuccessNotice && (
          <div className="success-banner" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} />
            <span>Your inquiry was received. A support pharmacist will respond shortly.</span>
          </div>
        )}

        <form onSubmit={onSubmitTicket}>
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="form-input" value={supportCategory} onChange={(e) => onSetCategory(e.target.value)}>
              <option value="Estimate Clarification">Estimate & Price Clarification</option>
              <option value="Prescription Verification">Prescription Verification Help</option>
              <option value="Order Tracking">Delivery & Tracking Status</option>
              <option value="Payment Issue">Payment & Refund Question</option>
              <option value="General Feedback">General Feedback</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Message Details</label>
            <textarea
              className="form-input"
              rows={4}
              required
              placeholder="Please describe your question or order concern in detail…"
              value={supportMessage}
              onChange={(e) => onSetMessage(e.target.value)}
            />
          </div>

          <button type="submit" className="btn-primary" disabled={busy} style={{ width: 'auto', padding: '10px 24px' }}>
            {busy ? 'Sending Inquiry…' : 'Send Message to Support'}
          </button>
        </form>
      </div>

      {/* FAQ Accordion */}
      <div style={{ backgroundColor: 'var(--color-card)', border: '1px solid var(--color-border)', borderRadius: 14, padding: 22 }}>
        <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 600 }}>Frequently Asked Questions</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: 13.5 }}>
          <div>
            <strong>Why does my request show "Under Pharmacy Review"?</strong>
            <p style={{ margin: '3px 0 0', color: 'var(--color-text-secondary)', fontSize: 12.5 }}>
              Licensed pharmacists inspect prescription validity and batch stock before generating an itemized binding estimate.
            </p>
          </div>
          <div>
            <strong>Can I reject or substitute a suggested alternative?</strong>
            <p style={{ margin: '3px 0 0', color: 'var(--color-text-secondary)', fontSize: 12.5 }}>
              Yes! You have full independent control to approve or decline every proposed substitute directly on the Estimate Review screen.
            </p>
          </div>
          <div>
            <strong>When do I pay for my medicines?</strong>
            <p style={{ margin: '3px 0 0', color: 'var(--color-text-secondary)', fontSize: 12.5 }}>
              You only pay after you review and accept the pharmacy estimate. No charges are made when submitting requests.
            </p>
          </div>
        </div>
      </div>
    </AnimatedContent>
  );
};

export default Help;

