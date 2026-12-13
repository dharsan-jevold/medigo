import type { Pharmacy } from '../types';
import './prescription-preferences.css';

type Props = {
  shops: Pharmacy[];
  selectedId: string;
  strict: boolean;
  alternatives: boolean;
  onSelect: (id: string) => void;
  onStrict: (value: boolean) => void;
  onAlternatives: (value: boolean) => void;
};

function Choices({ title, labels, value, change }: {
  title: string;
  labels: [string, string];
  value: boolean;
  change: (value: boolean) => void;
}) {
  return <fieldset>
    <legend>{title}</legend>
    <div className="rx-choice-pair">
      {labels.map((label, index) => <label key={label}>
        <input type="radio" name={title} checked={value === Boolean(index)} onChange={() => change(Boolean(index))} />
        {label}
      </label>)}
    </div>
  </fieldset>;
}

export function PrescriptionPreferences({ shops, selectedId, strict, alternatives, onSelect, onStrict, onAlternatives }: Props) {
  const unavailable = selectedId && !shops.some(shop => shop.id === selectedId);
  return <div className="rx-preferences">
    <label>Who should fill your request?
      <select value={selectedId} onChange={event => onSelect(event.target.value)}>
        <option value="">Any pharmacy serving my address</option>
        {unavailable && <option value={selectedId} disabled>Choose another pharmacy</option>}
        {shops.map(shop => <option key={shop.id} value={shop.id}>{shop.name} · {shop.area}</option>)}
      </select>
    </label>
    {unavailable ? <small role="alert">Select a pharmacy serving this address or choose any pharmacy.</small>
      : selectedId ? <Choices title="If this pharmacy is out of stock" labels={['Try other pharmacies', 'Only this pharmacy']} value={strict} change={onStrict} />
      : <small>The first available pharmacy can accept your request. If stock runs out, we’ll check with others.</small>}
    <Choices title="Medicines" labels={['Exact medicines only', 'Review alternatives']} value={alternatives} change={onAlternatives} />
    {alternatives && <small>Proposed alternatives will appear in your quotation before you approve it.</small>}
  </div>;
}
