import { useEffect, useState } from 'react';

const CAT_API = 'https://api.thecatapi.com/v1/images/search';

// A different cat every time the editor opens. Without a connection there is simply no cat.
const CatPicture = () => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const request = new AbortController();
    fetch(CAT_API, { signal: request.signal })
      .then(response => response.json())
      .then(cats => setUrl(cats[0].url))
      .catch(() => {});
    return () => request.abort();
  }, []);

  if (!url) return null;
  return (
    <img src={url} alt="A random cat" onError={() => setUrl(null)} className="size-8 rounded-full object-cover max-sm:hidden" />
  );
};

export default CatPicture;
