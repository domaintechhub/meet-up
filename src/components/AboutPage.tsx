import React from 'react';
import { Link } from 'react-router-dom';
import { LegalPage } from './legal/LegalPage';

export const AboutPage: React.FC = () => (
  <LegalPage title="About ThirdPlace Kenya" kicker="About">
    <p>ThirdPlace Kenya is a warm neighborhood directory for finding neighbors + real public meetups for coffee, chai, walks, Bao, board games, conversation, and simple shared time in Nairobi, Mombasa, Kisumu + Kenyan communities.</p>
    <p>Real neighbors + real meetups; no seeded + sample content in production. Consent, safety, privacy + honest empty states matter. Public contact details are shared only in relevant accepted connections; messages + contacts are restricted.</p>
    <p>We aim to keep features simple + safe; features like reviews, invites, saved places, favorites, waitlists, notifications + admin moderation exist where enabled. See <Link to="/privacy">Privacy</Link>, <Link to="/terms">Terms</Link>, <Link to="/safety">Safety</Link>, <Link to="/contact">Contact</Link>.</p>
    <p>Contact: <a href="mailto:thirdplacecoffeeke@gmail.com">thirdplacecoffeeke@gmail.com</a>. Organization + contact + team + accreditation + content-rights details are not yet published; no accreditation or content rights are claimed. Final legal review is required.</p>
  </LegalPage>
);
