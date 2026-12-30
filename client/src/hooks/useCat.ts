import { useCallback, useEffect, useState } from 'react';

const CAT_API = 'https://api.thecatapi.com/v1/images/search';
const STORAGE_KEY = 'z-studio:cat';

function remembered(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage is blocked
  }
}

function remember(url: string) {
  try {
    sessionStorage.setItem(STORAGE_KEY, url);
  } catch {
    // The next page just gets another cat.
  }
}

// Resolves once the picture is loaded, so that it never appears half drawn.
async function fetchCat(): Promise<string> {
  const [{ url }] = await fetch(CAT_API).then(response => response.json());
  await load(url);
  return url;
}

async function load(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
}

// The cat of this visit, the same one on every page. Null until it is there, and without a connection.
export function useCat() {
  const [cat, setCat] = useState<string | null>(null);

  const show = useCallback((url: string) => {
    remember(url);
    setCat(url);
  }, []);

  useEffect(() => {
    let isGone = false;
    const known = remembered();
    const loading = known ? load(known).then(() => known) : fetchCat();
    loading.then(url => { if (!isGone) show(url); }, () => {});
    return () => { isGone = true; };
  }, [show]);

  const next = () => fetchCat().then(show, () => {});

  return { cat, next };
}
