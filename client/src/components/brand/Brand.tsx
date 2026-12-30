import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCat } from '../../hooks/useCat';
import Logo from '../landing/Logo';
import './brand.css';

// The name of the site next to a card with the logo on one side and a random cat on the other.
// Clicking the card turns it over to the logo while the next cat is on its way.
const Brand = () => {
  const { cat, next } = useCat();
  const [isChanging, setIsChanging] = useState(false);

  const changeCat = async () => {
    if (isChanging) return;
    setIsChanging(true);
    await next();
    setIsChanging(false);
  };

  return (
    <div className="brand">
      <button type="button" className="cat-card" data-cat={(cat && !isChanging) || undefined} aria-label="Show another cat" title="Another cat, please" onClick={changeCat}>
        <span className="cat-card-turn">
          <span className="cat-card-side"><Logo /></span>
          <span className="cat-card-side cat-card-back">{cat && <img src={cat} alt="" />}</span>
        </span>
      </button>
      <Link to="/" aria-label="Z Studio, home page">Z Studio</Link>
    </div>
  );
};

export default Brand;
