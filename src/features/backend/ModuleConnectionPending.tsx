import { ArrowRight, Database, LockKeyhole, PackageCheck, ShieldCheck } from 'lucide-react';

interface ModuleConnectionPendingProps {
  title: string;
  description: string;
  status: string;
  details: string[];
}

export function ModuleConnectionPending({ title, description, status, details }: ModuleConnectionPendingProps) {
  return (
    <section className="module-connection-page">
      <div className="module-connection-heading">
        <span className="module-connection-kicker">MARKETFLOW WORKSPACE</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>

      <div className="module-connection-card">
        <div className="module-connection-icon"><Database size={22} /></div>
        <div className="module-connection-copy">
          <span className="module-connection-status"><i />{status}</span>
          <h2>This workspace is being connected to the live database.</h2>
          <p>To protect your store records, this screen is temporarily read-only. It will not save products, prices or stock in this browser.</p>
        </div>
      </div>

      <div className="module-connection-details">
        <div className="module-connection-details-title">
          <ShieldCheck size={17} />
          <strong>What is already in place</strong>
        </div>
        {details.map((detail) => (
          <div className="module-connection-detail" key={detail}>
            <PackageCheck size={16} />
            <span>{detail}</span>
          </div>
        ))}
      </div>

      <div className="module-connection-footnote">
        <LockKeyhole size={15} />
        <span>No sample business data is being displayed or stored here.</span>
        <ArrowRight size={14} />
      </div>
    </section>
  );
}
