import { Ambulance, ChevronRight, MapPin, Phone, TriangleAlert, X } from 'lucide-react';
import { HELPLINES, HOSPITAL_SEARCH_URL } from '../config';
import type { Warning } from '../hooks/useChat';
import type { Copy } from '../i18n';

export function WarningPanel({ warning, copy, onDismiss }: { warning: Warning; copy: Copy; onDismiss: () => void }) {
  const isMind = warning.guide === 'mental-health';
  const isEmergency = warning.level === 'emergency';
  const title = isMind ? copy.mindTitle : isEmergency ? copy.emergencyTitle : copy.urgentTitle;
  const body = isMind ? copy.mindBody : isEmergency ? copy.emergencyBody : copy.urgentBody;

  return (
    <section className={`warning ${isMind ? 'warning-mind' : `warning-${warning.level}`}`} role="alert">
      <TriangleAlert aria-hidden className="warning-icon" size={24} />
      <div className="warning-text">
        <strong>{title}</strong>
        <p>{body}</p>
      </div>
      <button aria-label={copy.close} className="icon-button" onClick={onDismiss} type="button">
        <X size={18} />
      </button>
      <div className="warning-actions">
        {isMind && (
          <a className="call" href={`tel:${HELPLINES.mentalHealth}`}>
            <Phone aria-hidden size={18} /> {copy.callMind}
          </a>
        )}
        {isEmergency && (
          <a className={isMind ? 'chip' : 'call'} href={`tel:${HELPLINES.emergency}`}>
            <Phone aria-hidden size={18} /> {copy.call112}
          </a>
        )}
        {isEmergency && !isMind && (
          <a className="call" href={`tel:${HELPLINES.ambulance}`}>
            <Ambulance aria-hidden size={18} /> {copy.call108}
          </a>
        )}
        {!isEmergency && !isMind && (
          <a className="call" href={`tel:${HELPLINES.healthAdvice}`}>
            <Phone aria-hidden size={18} /> {copy.callAdvice}
          </a>
        )}
        {!isMind && (
          <a className="chip" href={HOSPITAL_SEARCH_URL} rel="noreferrer" target="_blank">
            <MapPin aria-hidden size={16} /> {copy.nearbyHospital}
          </a>
        )}
        {warning.guide && (
          <a className="chip" href={`#first-aid/${warning.guide}`}>
            {copy.whatToDo} <ChevronRight aria-hidden size={16} />
          </a>
        )}
      </div>
    </section>
  );
}
