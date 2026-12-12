import React from 'react';
import { Link } from 'react-router-dom';
import { LegalPage } from './legal/LegalPage';

export const SafetyPage: React.FC = () => (
  <LegalPage title="Safety Policy" kicker="Community Safety">
    <h2>Meet safely</h2>
    <ul>
      <li><strong>Public places only:</strong> choose well-lit, public neighborhood venues; don't invite strangers home; don't meet in isolated areas; bring a friend when unsure.</li>
      <li><strong>Consent + boundaries:</strong> confirm you're both comfortable; it's OK to say no, change plans, cancel, revoke contact, block or report; don't pressure for contact details, photos, or private info.</li>
      <li><strong>Verify comfort, not documents:</strong> you don't need to share ID, passwords, payments, financial details, or location secrets. Never share OTPs + passwords + keys.</li>
      <li><strong>Contact sharing:</strong> contact details shared only for relevant accepted connections; revoke if shared + remove where implemented; don't collect contacts for others.</li>
      <li><strong>Trust your judgment:</strong> leave if you feel unsafe; contact local emergency services for imminent danger. If someone's life may be at risk, say so plainly + point to emergency help.</li>
    </ul>

    <h2>Report + block</h2>
    <p>Use in-app block + safety report tools where available; report harassment, unsafe behavior, scams, fake profiles, contact harvesting, illegal activity, or content concerns. Reports may be reviewed by admins; append-only audit + restricted access; you can ask for help at <a href="mailto:thirdplacecoffeeke@gmail.com">thirdplacecoffeeke@gmail.com</a>. Blocks + revokes restrict access in implemented flows. No retaliation.</p>

    <h2>Real meetups</h2>
    <p>Confirm place + time; respect local rules; treat venue staff + neighbors + other guests respectfully; no discriminatory behavior. Reviews + reputation must reflect real experience; no fake or retaliatory content.</p>

    <h2>No guarantees</h2>
    <p>We try to reduce abuse but can't verify every person or guarantee safety. See <Link to="/terms">Terms</Link> + <Link to="/privacy">Privacy</Link>. No KDPA + safety + separate emergency contact + age requirements are claimed; final legal review + confirmed emergency + safety contacts are required. For imminent danger, use local emergency services.</p>
  </LegalPage>
);
