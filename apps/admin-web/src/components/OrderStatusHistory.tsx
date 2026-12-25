import { useRef } from 'react';
import { formatOrderStatus } from '../services/order-statuses';
import { InlineIcon } from './InlineIcon';
import './order-status-history.css';

export type StatusChange = {
  id: string;
  fromStatus?: string | null;
  toStatus: string;
  createdAt: string;
  note?: string | null;
  actorId?: string | null;
};

export function OrderStatusHistory({ publicId, entries }: { publicId: string; entries: StatusChange[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The detail endpoint returns newest first. Keep that ordering for the Latest update card.
  const timeline = [...entries].reverse();

  return <>
    <button type="button" className="quiet history-trigger" aria-haspopup="dialog"
      onClick={() => {
        dialog.current?.showModal();
        dialog.current?.querySelector('ol')?.scrollTo(0, 0);
      }}>
      <InlineIcon name="clock" size={16} /> Status history
    </button>
    <dialog className="order-history-dialog" ref={dialog} aria-labelledby="history-title">
      <div className="history-heading">
        <div><div id="history-title" role="heading" aria-level={2}>Order status history</div>
          <span>{publicId}</span>
        </div>
        <button className="quiet" type="button" aria-label="Close status history" onClick={() => dialog.current?.close()}>
          <InlineIcon name="close" size={18} />
        </button>
      </div>
      <ol tabIndex={0} aria-label="Order updates, oldest first">
        {timeline.map((event, index) => (
          <li key={event.id}>
            <div className="history-event">
              {formatOrderStatus(event.toStatus)}
              {index === timeline.length - 1 && <span>Latest</span>}
            </div>
            <time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time>
            {event.note && <div className="history-note">{event.note}</div>}
            {event.actorId && <small>Actor ID · {event.actorId}</small>}
          </li>
        ))}
      </ol>
      <div className="history-footer">
        <button type="button" className="primary" onClick={() => dialog.current?.close()}>Done</button>
      </div>
    </dialog>
  </>;
}
