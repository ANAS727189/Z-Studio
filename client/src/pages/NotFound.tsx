import { Link } from 'react-router-dom';
import { FuzzyText } from '../components/page';
import Logo from '../components/landing/Logo';

const LINK = 'rounded-sm text-azure underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-azure';

const NotFound = () => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-6 text-center">
    <Logo className="h-14" />
    <h1 aria-label="404 Not Found">
      <FuzzyText baseIntensity={0.2} hoverIntensity={1.06} enableHover fontSize="clamp(2rem, 12vw, 5rem)">404 Not Found</FuzzyText>
    </h1>
    <p className="text-soft">There is no page at this address.</p>
    <p className="flex gap-6">
      <Link to="/" className={LINK}>Home page</Link>
      <Link to="/docs" className={LINK}>Docs</Link>
    </p>
  </div>
);

export default NotFound;
