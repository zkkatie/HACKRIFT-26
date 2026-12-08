// P5: "who to reach out to". Crisis: big tap-to-call buttons first. Otherwise: ranked by need.
import { useState, type ReactNode } from 'react';
import type { SafetyLevel } from '../contracts';
import { load, save } from '../storage';
import { PACKS, detectRegion, type Contact, type Region, type Resource, type ResourcePack } from './resources';
import { ROUTE_REASON, rankResources } from './routing';
import './safety.css';

interface Props {
  level: SafetyLevel;
  onCallAsPet: () => void;
  onSafe: () => void;
}

export function ReachOut({ level, onCallAsPet, onSafe }: Props) {
  const [region, setRegion] = useState<Region>(() => load('region', detectRegion()));
  const pack = PACKS[region];
  const pickRegion = (r: Region) => { setRegion(r); save('region', r); };

  return (
    <div className="card reach">
      {level === 'crisis' && <CrisisHandoff pack={pack} onSafe={onSafe} />}

      <div className="reach-head">
        <h2>Who to reach out to</h2>
        <select aria-label="Country" value={region} onChange={e => pickRegion(e.target.value as Region)}>
          {Object.values(PACKS).map(p => <option key={p.region} value={p.region}>{p.name}</option>)}
        </select>
      </div>
      <p className="muted">{ROUTE_REASON[level]}</p>

      <ul className="resources">
        {rankResources(pack.resources, level).map((r, i) => (
          <ResourceCard key={r.id} resource={r} suggested={i === 0} onCallAsPet={onCallAsPet} />
        ))}
      </ul>

      <p className="small muted">
        In immediate danger? <ContactLink contact={pack.emergency} />
      </p>
    </div>
  );
}

function CrisisHandoff({ pack, onSafe }: { pack: ResourcePack; onSafe: () => void }) {
  const lines = pack.resources.filter(r => r.crisis);
  return (
    <section className="crisis" role="alert">
      <h2>You don't have to go through this alone</h2>
      <p>
        If things feel like too much right now, please reach out. These people are awake 24/7, and you don't
        need the right words. "I'm not okay" is enough.
      </p>
      <div className="crisis-actions">
        {lines.map(({ id, name, contacts: [main, ...others] }) => (
          <div key={id} className="crisis-line">
            <ContactLink contact={main} className="btn big"><small>{name}</small></ContactLink>
            {others.map(c => <ContactLink key={c.href} contact={c} className="small" />)}
          </div>
        ))}
      </div>
      <ContactLink contact={pack.emergency} className="btn danger" />
      <button className="quiet" onClick={onSafe}>I'm safe right now</button>
    </section>
  );
}

function ResourceCard({ resource: r, suggested, onCallAsPet }: { resource: Resource; suggested: boolean; onCallAsPet: () => void }) {
  return (
    <li className={`resource${suggested ? ' suggested' : ''}`}>
      <div className="resource-head">
        <strong>{r.name}</strong>
        {suggested && <span className="pill">Suggested first</span>}
      </div>
      <p className="muted small">{r.who}</p>
      <dl className="facts">
        <div><dt>Cost</dt><dd>{r.cost}</dd></div>
        <div><dt>Wait</dt><dd>{r.wait}</dd></div>
        <div><dt>Hours</dt><dd>{r.hours}</dd></div>
      </dl>
      <div className="row">
        {r.petCall && <button className="primary" onClick={onCallAsPet}>Call as your pet</button>}
        {r.contacts.map(c => <ContactLink key={c.href} contact={c} className="btn" />)}
      </div>
    </li>
  );
}

export function ContactLink({ contact, className, children }: { contact: Contact; className?: string; children?: ReactNode }) {
  const external = contact.href.startsWith('http');
  return (
    <a className={className} href={contact.href} {...(external && { target: '_blank', rel: 'noreferrer' })}>
      {contact.label}{children}
    </a>
  );
}
