import React from 'react';
import { LegalPage } from './legal/LegalPage';

export const PrivacyPage: React.FC = () => (
  <LegalPage title="Privacy Policy" kicker="Kenya Data Protection">
    <h2>What we collect</h2>
    <p>Depending on features you use, ThirdPlace Kenya processes:</p>
    <ul>
      <li><strong>Account + profile:</strong> email address, name, neighborhood/city, avatar image, profile/bio, membership date, notification preferences.</li>
      <li><strong>Connections + meetups:</strong> invites, requests, accepted/declined status, saved/favorite items, follows, blocked neighbors, RSVPs, waitlists, schedule + place for meetups, cancellation + follow-up + reputation/review data.</li>
      <li><strong>Contact details:</strong> private contact fields are kept separate; contact details shared only in relevant situations, e.g. when a meetup request is accepted, and revocable where implemented. Contact details are not shown publicly.</li>
      <li><strong>Messages + safety:</strong> messages in accepted connections, message flags, safety reports, block/report reasons; admin-only audit + moderation records.</li>
      <li><strong>Location (optional):</strong> approximate/neighborhood location, city/area, optional coordinates; browser geolocation only when you choose to use it.</li>
      <li><strong>Technical + operational:</strong> security/authentication records, rate-limit records, logs, notification events, places cache + provider throttling, error/monitoring data. No secrets are intentionally collected in this document.</li>
    </ul>

    <h2>Why we process it</h2>
    <p>To run the directory + meetup service; verify accounts; send transactional emails (verification, recovery, meetup requests, notifications, optional digest); moderate safety; prevent abuse + duplicate requests; operate + secure the service; comply with applicable law. Final legal + data-protection review is required; no KDPA compliance is claimed.</p>

    <h2>Sharing</h2>
    <p>Public directory cards show only intended public fields. Private contacts + messages are restricted. Service providers such as Supabase (database + auth + realtime + edge functions), Vercel (hosting), Resend (email), Supabase + Edge Function providers, and map/place providers (e.g. OpenStreetMap/Nominatim, or Google/Mapbox if configured) process data as needed. No sale of personal data. International processing by providers may apply; see provider terms. The final processor list + transfer safeguards are not yet confirmed; no transfer safeguard is claimed.</p>

    <h2>Retention + your rights</h2>
    <p>We keep data only as long as needed for service + safety + legal requirements; retention workflows remove expired items + old notifications where implemented. If KDPA applies to your information, contact us to request access, correction, deletion, restriction, objection, or withdrawal of consent where applicable. You can edit/delete some profile + connections + content in-app; contact us for assistance or a data-deletion request. Requests are verified before action. No specific statutory response period, exemptions, retention periods, or response time are promised.</p>

    <h2>Cookies + storage</h2>
    <p>Essential session + preference + pending-invite storage; no advertising tracking. Monitoring (if enabled) should not receive secrets.</p>

    <h2>Contact</h2>
    <p>Privacy + data-deletion + safety requests: <a href="mailto:thirdplacecoffeeke@gmail.com">thirdplacecoffeeke@gmail.com</a>. No separate data-protection officer/contact has been confirmed. Final contact + legal review are required.</p>
  </LegalPage>
);
