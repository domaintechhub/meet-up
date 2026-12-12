import React from 'react';
import { Link } from 'react-router-dom';
import { LegalPage } from './legal/LegalPage';

export const TermsPage: React.FC = () => (
  <LegalPage title="Terms & Conditions" kicker="Service Terms">
    <h2>Service</h2>
    <p>ThirdPlace Kenya is a neighborhood directory + meetup helper. It connects consenting neighbors for public, low-pressure meetups; it is not a guarantee of safe introductions, attendance, accuracy, or meetup success. Minimum age + Kenya registration/consumer requirements are not yet confirmed; final legal review is required.</p>

    <h2>Your responsibilities</h2>
    <ul>
      <li>Provide accurate profile + contact + meetup information; don't impersonate others.</li>
      <li>Meet in <strong>public neighborhood venues</strong>; never invite strangers into homes; share contact details only when comfortable; honor consent + boundaries; cancel/revoke + report issues.</li>
      <li>Treat neighbors with respect; no harassment, discrimination, threats, exploitation, unsafe behavior, spam, scams, illegal activity, or attempts to extract contact data. No `qa-`, `seed-`, `test-`, fake, or misleading profiles.</li>
      <li>You remain responsible for your own safety; see <Link to="/safety">Safety</Link>. You control what contact details you share. No insurance + liability positions are promised; final legal review is required.</li>
    </ul>

    <h2>Content you submit</h2>
    <p>You grant permission to display/share content needed to run the service; don't submit content you don't have rights to; content may be moderated, removed, restricted, or reported. Public profile + meetup fields are visible as marked; private contacts + messages are restricted.</p>

    <h2>Availability + changes</h2>
    <p>Features may change; service may pause/limited; notifications + maps + place suggestions may depend on providers; no uptime guarantee. Liability caps + governing law wording + dispute resolution + termination rights are not yet confirmed; final legal review is required.</p>

    <h2>Legal</h2>
    <p>No secrets in repo. Legal entity registration + contact + disclaimer + indemnity + age + arbitration wording are not yet confirmed; no registration or arbitration claims are made. Final legal review is required. Contact: <a href="mailto:thirdplacecoffeeke@gmail.com">thirdplacecoffeeke@gmail.com</a>.</p>
  </LegalPage>
);
