export default function AdminMastersPage({ navigate }: { navigate: (page: string) => void }) {
  const masters = [
    { title: 'Customers', description: 'Browse and manage customer records.', action: 'Open customers', page: 'Customers' },
    { title: 'Pharmacies', description: 'Manage pharmacy access and pharmacy records.', action: 'Open pharmacies', page: 'Pharmacies' },
    { title: 'Delivery partners', description: 'Manage delivery partner access and records.', action: 'Open delivery partners', page: 'Delivery partners' },
    { title: 'Service Areas', description: 'Define city, locality, and PIN coverage for the care network.', action: 'Manage service areas', page: 'Service Areas' },
  ];
  return <section className="workspace">
    <div className="admin-partner-operation-cards admin-master-cards">
      {masters.map((master) => <button key={master.page} type="button" className="admin-partner-operation-card" onClick={() => navigate(master.page)}>
        <span className="admin-partner-operation-copy"><strong>{master.title}</strong><small>{master.description}</small></span>
        <span className="admin-partner-operation-action">{master.action} <span aria-hidden="true">→</span></span>
      </button>)}
    </div>
  </section>;
}
