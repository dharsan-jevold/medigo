import type { Pharmacy } from '../types';
import './prescription-preferences.css';

type Props = {
  shops: Pharmacy[];
  selectedId: string;
  selectedName?: string;
  strict: boolean;
  alternatives: boolean;
  onSelect: (id: string) => void;
  onStrict: (value: boolean) => void;
  onAlternatives: (value: boolean) => void;
  onChangePharmacy?: () => void;
  showSummaryHeader?: boolean;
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

export function PrescriptionPreferences({
  shops,
  selectedId,
  selectedName,
  strict,
  alternatives,
  onStrict,
  onAlternatives,
  onChangePharmacy,
  showSummaryHeader = false,
}: Props) {
  const matchedShop = shops.find(shop => shop.id === selectedId);
  const unavailable = Boolean(selectedId && !matchedShop);
  const displayName = matchedShop?.name || selectedName;

  return <div className="rx-preferences">
    {showSummaryHeader && (
      <div className="rx-summary-row">
        <div>
          <span className="rx-summary-kicker">Fulfillment Pharmacy</span>
          <strong>{displayName || 'Any available partner pharmacy'}</strong>
        </div>
        {onChangePharmacy && (
          <button type="button" className="rx-change-btn" onClick={onChangePharmacy}>
            Change Pharmacy
          </button>
        )}
      </div>
    )}
    {unavailable ? (
      <small role="alert">
        {displayName ? `${displayName} does not serve your current delivery PIN.` : 'Selected pharmacy does not serve your current delivery PIN.'}{' '}
        {onChangePharmacy ? 'Please choose a pharmacy for this PIN or switch to any available pharmacy.' : ''}
      </small>
    ) : selectedId ? (
      <Choices
        title="If this pharmacy is out of stock"
        labels={['Try other pharmacies', 'Only this pharmacy']}
        value={strict}
        change={onStrict}
      />
    ) : (
      <small>Any available partner pharmacy serving your PIN will review your prescription first.</small>
    )}
    <Choices title="Medicines" labels={['Exact medicines only', 'Review alternatives']} value={alternatives} change={onAlternatives} />
    {alternatives && <small>Substitutions require pharmacist review and your approval before payment.</small>}
  </div>;
}
