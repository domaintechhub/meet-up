import React from 'react';
import { Link } from 'react-router-dom';
import { LegalPage } from './legal/LegalPage';

export const ContactPage: React.FC = () => (
  <LegalPage title="Contact + Support" kicker="Help">
    <p>Need help, want to ask a question, report a safety issue, request data access/deletion, or correct your profile? Contact <a href="mailto:thirdplacecoffeeke@gmail.com">thirdplacecoffeeke@gmail.com</a>.</p>
    <h2>What to include</h2>
    <ul>
      <li>Your account email + name + relevant page + what happened. For safety reports use in-app block + report + contact. For data requests include your verified account email.</li>
      <li><strong>Do not send passwords, API keys, OTPs, payment details, or private messages unless explicitly requested through a safe verified channel.</strong></li>
    </ul>
    <h2>Safety + emergencies</h2>
    <p>For imminent danger, contact local emergency services. For community safety concerns see <Link to="/safety">Safety</Link>; abuse + harassment + scams + fake profiles + privacy concerns can be reported. Block in-app where available. Support hours + separate abuse/data-protection contacts are not yet confirmed.</p>
    <h2>Legal + privacy</h2>
    <p><Link to="/privacy">Privacy Policy</Link>, <Link to="/terms">Terms</Link>, data-protection rights + retention questions + data-deletion requests. Draft content requires legal review before launch; no KDPA compliance is claimed.</p>
  </LegalPage>
);
